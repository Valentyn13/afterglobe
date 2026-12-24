import { withSupabase } from 'npm:@supabase/server@1.10.0';
import { guard, refuse } from '../_shared/answers.ts';
import { removeFiles } from '../_shared/storage.ts';

/** In one go. The next hour does the rest. */
const MOST = 200;
const AT_ONCE = 10;

/** Deletes the files of memories that were removed. Only our own database calls it: after something was removed, and every hour. */
export default {
  fetch: withSupabase({ auth: 'none' }, guard(async (request, { supabaseAdmin }) => {
    const { data: isOurs, error } = await supabaseAdmin.rpc('is_own_call', { token: request.headers.get('x-own-call') ?? '' });
    if (error) throw error;
    if (!isOurs) return refuse('not found', 404);
    const { data, error: mistake } = await supabaseAdmin.rpc('files_to_delete', { most: MOST });
    if (mistake) throw mistake;
    const files = data as string[];
    let deleted = 0;
    for (let i = 0; i < files.length; i += AT_ONCE) {
      const some = files.slice(i, i + AT_ONCE);
      const results = await Promise.allSettled(some.map(removeFiles));
      const done = some.filter((_, n) => results[n].status === 'fulfilled');
      // The others stay on the list.
      if (done.length < some.length) console.error(`${some.length - done.length} memories could not be deleted at Cloudflare`);
      const { error: failed } = await supabaseAdmin.rpc('files_deleted', { files: done });
      if (failed) throw failed;
      deleted += done.length;
    }
    return Response.json({ deleted });
  })),
};
