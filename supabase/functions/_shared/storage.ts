import { AwsClient, AwsV4Signer } from 'npm:aws4fetch@1.0.20';

const env = (name: string) => {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`${name} is missing`);
  return value;
};
const keys = { accessKeyId: env('R2_ACCESS_KEY_ID'), secretAccessKey: env('R2_SECRET_ACCESS_KEY'), service: 's3', region: 'auto' };
const aws = new AwsClient({ ...keys, retries: 3 });
// The storage is in the EU, and only this address reaches it.
const STORAGE = `https://${env('R2_ACCOUNT_ID')}.eu.r2.cloudflarestorage.com/afterglobe/`;

/** Larger files go in pieces, so an interrupted upload continues with the missing ones. */
export const PART = 10 * 1024 * 1024;
/** How long a phone can use a link, in seconds. After that it asks for new ones. */
const LINK = 24 * 60 * 60;

export const original = (file: string) => `${file}/original`;
export const small = (file: string) => `${file}/small`;

const send = (method: string, key: string, query = '', init: { headers?: Record<string, string>; body?: string } = {}) => aws.fetch(`${STORAGE}${key}${query}`, { method, ...init });

async function ok(answer: Response) {
  const text = await answer.text();
  // Some answers have an error inside, although the status is 200.
  const code = text.match(/<Error>[\s\S]*?<Code>(\w+)/)?.[1];
  if (!answer.ok || code) throw Object.assign(new Error(`Cloudflare answered ${answer.status} ${code ?? ''}`), { code });
  return text;
}

/** A link to send exactly this many bytes. Cloudflare refuses more or less. */
export async function linkToSend(key: string, bytes: number, { type, query = {} }: { type?: string; query?: Record<string, string> } = {}) {
  const url = `${STORAGE}${key}?${new URLSearchParams({ ...query, 'X-Amz-Expires': String(LINK) })}`;
  const headers: Record<string, string> = { 'content-length': String(bytes), ...(type && { 'content-type': type }) };
  return (await new AwsV4Signer({ ...keys, url, method: 'PUT', headers, signQuery: true, allHeaders: true }).sign()).url.toString();
}

/** A link to see a file. Anyone who has it can open the file, so it works for an hour only. */
export async function linkToOpen(key: string) {
  const url = `${STORAGE}${key}?X-Amz-Expires=${60 * 60}`;
  return (await new AwsV4Signer({ ...keys, url, signQuery: true }).sign()).url.toString();
}

/** How many bytes have arrived, or null when there is no such file. */
export async function sizeOf(key: string) {
  const answer = await send('HEAD', key);
  if (answer.status === 404) return null;
  if (!answer.ok) throw new Error(`Cloudflare answered ${answer.status}`);
  return Number(answer.headers.get('content-length'));
}

export async function startParts(key: string, type: string) {
  const id = (await ok(await send('POST', key, '?uploads', { headers: { 'content-type': type } }))).match(/<UploadId>([^<]+)/)?.[1];
  if (!id) throw new Error('Cloudflare gave no upload id');
  return id;
}

export type Part = { number: number; bytes: number };

export const partsOf = (bytes: number): Part[] => Array.from({ length: Math.ceil(bytes / PART) }, (_, i) => ({ number: i + 1, bytes: Math.min(PART, bytes - i * PART) }));

/** The parts that have arrived. Null when Cloudflare does not know this upload: it is finished, or older than 7 days. */
export async function arrivedParts(key: string, upload: string) {
  try {
    const text = await ok(await send('GET', key, `?uploadId=${encodeURIComponent(upload)}`));
    return [...text.matchAll(/<Part>([\s\S]*?)<\/Part>/g)].map(([, part]) => ({
      number: Number(part.match(/<PartNumber>(\d+)/)![1]),
      bytes: Number(part.match(/<Size>(\d+)/)![1]),
      tag: part.match(/<ETag>([^<]+)/)![1],
    }));
  } catch (error) {
    if ((error as { code?: string }).code === 'NoSuchUpload') return null;
    throw error;
  }
}

export async function joinParts(key: string, upload: string, parts: { number: number; tag: string }[]) {
  const list = parts.map(({ number, tag }) => `<Part><PartNumber>${number}</PartNumber><ETag>${tag}</ETag></Part>`).join('');
  await ok(await send('POST', key, `?uploadId=${encodeURIComponent(upload)}`, { body: `<CompleteMultipartUpload>${list}</CompleteMultipartUpload>` }));
}

/** Deletes both files. It is fine when they are not there. */
export const removeFiles = (file: string) => Promise.all([original(file), small(file)].map(async key => ok(await send('DELETE', key))));
