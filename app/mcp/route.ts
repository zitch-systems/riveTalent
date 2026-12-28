// app/mcp/route.ts — the MCP connector endpoint, https://www.rivetalent.com/mcp.
// Public and read-only: no sign-in, no cookies, no credentials.
import { getHiringIndex, searchJobs } from '@/lib/mcp/jobs';
import { handleMcp } from '@/lib/mcp/server';
import { getIP } from '@/lib/rate-limit';
import { sharedRateLimit } from '@/lib/rate-limit-shared';

export const maxDuration = 30;

const MAX_BODY_BYTES = 64 * 1024;
const CORS = { 'Access-Control-Allow-Origin': '*' };

function reply(status: number, json?: unknown, headers: Record<string, string> = {}): Response {
  const all = { ...CORS, 'Cache-Control': 'no-store', ...headers };
  return json === undefined ? new Response(null, { status, headers: all }) : Response.json(json, { status, headers: all });
}

const refusal = (message: string) => ({ jsonrpc: '2.0', id: null, error: { code: -32000, message } });

export async function POST(request: Request): Promise<Response> {
  const limit = await sharedRateLimit(`mcp:${getIP(request)}`, 60, 60_000);
  if (!limit.success) {
    const wait = Math.max(1, Math.ceil((limit.resetAt - Date.now()) / 1000));
    return reply(429, refusal('Too many requests. Try again in a minute.'), { 'Retry-After': String(wait) });
  }

  const tooLarge = () => reply(413, refusal('Request body is larger than 64 KB.'));
  if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES) return tooLarge();
  const body = await request.text();
  if (Buffer.byteLength(body) > MAX_BODY_BYTES) return tooLarge();

  const { status, json } = await handleMcp(body, { searchJobs, getHiringIndex });
  return reply(status, json);
}

// No server-sent event stream is offered.
export function GET(): Response {
  return reply(405, undefined, { Allow: 'POST, OPTIONS' });
}

export function OPTIONS(): Response {
  return reply(204, undefined, {
    Allow: 'POST, OPTIONS',
    'Access-Control-Allow-Methods': 'POST',
    'Access-Control-Allow-Headers': 'content-type, mcp-protocol-version, mcp-session-id, accept',
    'Access-Control-Max-Age': '86400',
  });
}
