import { withSupabase } from 'npm:@supabase/server@1.10.0';
import { guard, isId, refuse, type Memory } from '../_shared/answers.ts';
import { arrivedParts, linkToSend, original, PART, partsOf, sizeOf, small, startParts } from '../_shared/storage.ts';

/** What a phone may say about a memory. The database checks the values. */
const FIELDS = ['id', 'fingerprint', 'video', 'taken_at', 'kept_at', 'width', 'height', 'seconds', 'lat', 'lng', 'town_id', 'town', 'my_lat', 'my_lng', 'my_town_id', 'my_town', 'my_trip', 'no_trip', 'type', 'bytes', 'small_bytes'];

type Mistake = { code?: string; message: string };
/** What the app can explain to the user. */
const REASONS = { memories_full: 'full', memories_big: 'big', memories_long: 'long', memories_place: 'noPlace', my_trip_fkey: 'trip' };
function explain(mistake: Mistake) {
  const reason = Object.entries(REASONS).find(([name]) => mistake.message.includes(name))?.[1];
  if (reason) return refuse(reason, 409);
  // 22 and 23: a value is missing or wrong.
  if (/^(22|23|PGRST1)/.test(mistake.code ?? '')) return refuse('invalid', 400);
  throw mistake;
}

/**
 * Reserves a place for a memory, and gives links to send its files straight to Cloudflare. A phone calls it again to
 * continue: then it gets links only for what is missing.
 */
export default {
  fetch: withSupabase({ auth: 'user' }, guard(async (request, { supabaseAdmin, userClaims }) => {
    if (request.method !== 'POST') return refuse('method', 405);
    const sent = await request.json().catch(() => null);
    if (!isId(sent?.id) || !/^[0-9a-f]{64}$/.test(sent.fingerprint)) return refuse('invalid', 400);
    const user_id = userClaims!.id;
    const memories = () => supabaseAdmin.from('memories');
    const said = Object.fromEntries(FIELDS.filter(name => name in sent).map(name => [name, sent[name]]));

    // It can be there already: this phone continues, or the same file was kept on another phone.
    const find = async () => {
      const { data, error } = await memories().select().eq('user_id', user_id).or(`id.eq.${sent.id},fingerprint.eq.${sent.fingerprint}`);
      if (error) throw error;
      return (data as Memory[]).find(({ fingerprint }) => fingerprint === sent.fingerprint) ?? (data as Memory[])[0];
    };
    let before = await find();
    let memory: Memory;
    if (!before) {
      const { data, error } = await memories().insert({ ...said, user_id }).select().single();
      // Another phone was a moment faster.
      if (error?.code === '23505') before = await find();
      if (error && !before) return explain(error);
      memory = data as Memory;
    }
    if (before) {
      if (before.uploaded_at) return Response.json({ id: before.id, uploaded: true });
      // Another phone can have made a video smaller in another way. Then its parts do not fit together with the old ones.
      const same = before.bytes === sent.bytes && before.type === sent.type;
      const { data, error } = await memories()
        .update({ reserved_at: new Date().toISOString(), fingerprint: sent.fingerprint, type: sent.type, bytes: sent.bytes, small_bytes: sent.small_bytes, upload_id: same ? before.upload_id : null })
        .eq('id', before.id)
        .select()
        .maybeSingle();
      if (error) return explain(error);
      if (!data) return refuse('gone', 404);
      memory = data as Memory;
    }

    const { id, file, type, bytes, small_bytes } = memory!;
    const isThere = async (key: string, size: number) => !!before && (await sizeOf(key)) === size;
    const [preview, whole] = await Promise.all([isThere(small(file), small_bytes), isThere(original(file), bytes)]);
    const answer = { id, uploaded: false, part_size: PART, small: preview ? null : { url: await linkToSend(small(file), small_bytes, { type: 'image/jpeg' }), type: 'image/jpeg' } };
    if (whole) return Response.json({ ...answer, original: null });
    if (bytes <= PART) return Response.json({ ...answer, original: { url: await linkToSend(original(file), bytes, { type }), type } });

    let upload = memory!.upload_id;
    let arrived = upload ? await arrivedParts(original(file), upload) : null;
    if (!upload || !arrived) {
      upload = await startParts(original(file), type);
      arrived = [];
      const { error } = await memories().update({ upload_id: upload }).eq('id', id);
      if (error) throw error;
    }
    const missing = partsOf(bytes).filter(part => !arrived.some(({ number, bytes: size }) => number === part.number && size === part.bytes));
    const parts = await Promise.all(missing.map(async part => ({ ...part, url: await linkToSend(original(file), part.bytes, { query: { partNumber: String(part.number), uploadId: upload! } }) })));
    return Response.json({ ...answer, original: { parts, type } });
  })),
};
