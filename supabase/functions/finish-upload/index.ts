import { withSupabase } from 'npm:@supabase/server@1.10.0';
import { guard, isId, refuse, type Memory } from '../_shared/answers.ts';
import { arrivedParts, joinParts, original, partsOf, removeFiles, sizeOf, small } from '../_shared/storage.ts';

/** Says that a memory is safe, but only when both files are complete at Cloudflare. */
export default {
  fetch: withSupabase({ auth: 'user' }, guard(async (request, { supabaseAdmin, userClaims }) => {
    if (request.method !== 'POST') return refuse('method', 405);
    const { id } = await request.json().catch(() => ({}));
    if (!isId(id)) return refuse('invalid', 400);
    const mine = { id, user_id: userClaims!.id };
    const { data, error } = await supabaseAdmin.from('memories').select().match(mine).maybeSingle();
    if (error) throw error;
    // It was removed, maybe on another phone.
    if (!data) return refuse('gone', 404);
    const { file, bytes, small_bytes, upload_id, uploaded_at } = data as Memory;
    if (uploaded_at) return Response.json({ uploaded: true });

    if (upload_id) {
      const arrived = await arrivedParts(original(file), upload_id);
      const parts = partsOf(bytes).map(part => arrived?.find(({ number, bytes: size }) => number === part.number && size === part.bytes));
      // Without a list, the parts can already be joined: the phone did not get our last answer.
      if (arrived) {
        if (parts.some(part => !part)) return refuse('missing', 409);
        await joinParts(original(file), upload_id, parts as { number: number; tag: string }[]);
      }
    }
    const sizes = await Promise.all([sizeOf(original(file)), sizeOf(small(file))]);
    if (sizes[0] !== bytes || sizes[1] !== small_bytes) return refuse('missing', 409);

    const { data: saved, error: mistake } = await supabaseAdmin.from('memories').update({ uploaded_at: new Date().toISOString(), upload_id: null }).match({ ...mine, bytes, small_bytes }).select('id');
    if (mistake) throw mistake;
    if (saved.length) return Response.json({ uploaded: true });
    // It was removed at this moment, so its files must not stay.
    await removeFiles(file);
    return refuse('gone', 404);
  })),
};
