import { withSupabase } from 'npm:@supabase/server@1.10.0';
import { guard, isId, refuse, type Memory } from '../_shared/answers.ts';
import { linkToOpen, original, small } from '../_shared/storage.ts';

/** More than anyone can keep. */
const MOST = 600;

/**
 * Gives links to see the files of memories: `small` for the globe and lists, `original` for one that is opened. An id
 * without a link in the answer was removed, or its files have not arrived yet.
 */
export default {
  fetch: withSupabase({ auth: 'user' }, guard(async (request, { supabase }) => {
    if (request.method !== 'POST') return refuse('method', 405);
    const { ids, size } = (await request.json().catch(() => null)) ?? {};
    if (!Array.isArray(ids) || ids.length > MOST || !ids.every(isId) || (size !== 'small' && size !== 'original')) return refuse('invalid', 400);
    // With the login of the user, so the database itself gives only their own.
    const { data, error } = await supabase.from('memories').select('id, file').not('uploaded_at', 'is', null);
    if (error) throw error;
    const wanted = new Set(ids);
    const mine = (data as Pick<Memory, 'id' | 'file'>[]).filter(({ id }) => wanted.has(id));
    const links = await Promise.all(mine.map(async ({ id, file }) => [id, await linkToOpen(size === 'small' ? small(file) : original(file))]));
    return Response.json({ links: Object.fromEntries(links) });
  })),
};
