import { withSupabase } from 'npm:@supabase/server@1.10.0';

/** Deletes the account of the person who asks. Whose account it is comes only from their login, never from the request. */
export default {
  fetch: withSupabase({ auth: 'user' }, async (request, { supabaseAdmin, userClaims }) => {
    if (request.method !== 'POST') return Response.json({ error: 'method' }, { status: 405 });
    const { error } = await supabaseAdmin.auth.admin.deleteUser(userClaims!.id);
    // It was deleted before, but the phone did not get the answer and asks again.
    if (error && error.code !== 'user_not_found') {
      console.error('The account could not be deleted', error.code, error.status);
      return Response.json({ error: 'failed' }, { status: 500 });
    }
    return Response.json({ deleted: true });
  }),
};
