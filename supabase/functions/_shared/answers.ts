import type { SupabaseContext } from 'npm:@supabase/server@1.10.0';

export type Memory = { id: string; file: string; type: string; bytes: number; small_bytes: number; upload_id: string | null; uploaded_at: string | null; fingerprint: string };

/** The app decides by `error` what to tell the user. */
export const refuse = (error: string, status: number) => Response.json({ error }, { status });

/** Unexpected mistakes go to the log at Supabase, without anything about the memory. */
export const guard = (work: (request: Request, context: SupabaseContext) => Promise<Response>) => async (request: Request, context: SupabaseContext) => {
  try {
    return await work(request, context);
  } catch (error) {
    console.error(error instanceof Error ? error.message : (error as { code?: string })?.code ?? 'unknown');
    return refuse('failed', 500);
  }
};

export const isId = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value);
