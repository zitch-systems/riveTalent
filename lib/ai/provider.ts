// lib/ai/provider.ts
// Reads the currently-enabled AI provider config from public.ai_provider_configs
// (managed by admins on /admin/ai-discovery) and gives the app a single
// complete() function that hides the provider-specific HTTP shape.
//
// Supports OpenAI-compatible APIs (openai, groq, together, mistral, kimi,
// cohere) and Anthropic Claude. Picks the first enabled config; if more than
// one is enabled, Claude wins, otherwise OpenAI, otherwise first found.
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { decryptSecret } from '@/lib/crypto/secret';
import { logError, logInfo } from '@/lib/log';
import { DEFAULT_AI_MODELS } from './models';

export interface AiConfig {
  providerId: string;
  apiKey: string;
  model: string;
}

// Preference order if multiple providers are enabled.
const PREFERENCE = ['claude', 'openai', 'gemini', 'groq', 'mistral', 'together', 'kimi', 'cohere'];

export async function loadActiveAiConfig(): Promise<AiConfig | null> {
  try {
    const supabase = createAdminSupabaseClient();
    const { data, error } = await supabase
      .from('ai_provider_configs')
      .select('provider_id, api_key, model, enabled')
      .eq('enabled', true);
    if (error || !data?.length) return null;

    // Decrypt stored secrets here — rows written before the encryption
    // wrap-up land back as plaintext (decryptSecret is a no-op without
    // the `enc:v1:` prefix), so this transparently bridges legacy and
    // encrypted rows. A row whose ciphertext we can't unwrap (key
    // rotated or missing) is dropped from the candidate set so we never
    // ship ciphertext to a provider API.
    const decrypted: { provider_id: string; api_key: string; model: string }[] = [];
    for (const r of data as any[]) {
      if (!r.api_key) continue;
      try {
        const plain = decryptSecret(r.api_key);
        if (plain) decrypted.push({ provider_id: r.provider_id, api_key: plain, model: r.model });
      } catch (err: any) {
        logError({ event: 'ai.provider.decrypt_failed', provider_id: r.provider_id, error: err?.message ?? String(err) });
      }
    }
    if (!decrypted.length) return null;

    decrypted.sort(
      (a, b) => PREFERENCE.indexOf(a.provider_id) - PREFERENCE.indexOf(b.provider_id)
    );
    const top = decrypted[0];
    return {
      providerId: top.provider_id,
      apiKey:     top.api_key,
      model:      top.model || DEFAULT_AI_MODELS[top.provider_id] || 'gpt-4o-mini',
    };
  } catch {
    return null;
  }
}

/** A PDF or picture that goes with the prompt. */
export interface AiFile { mime: string; base64: string }

interface Request {
  system: string;
  prompt: string;
  maxTokens: number;
  files: AiFile[];
  timeoutMs: number;
  /** JSON Schema the answer must follow. Only Claude takes it. */
  shape?: object;
  /** Names the feature in the usage log. */
  tool?: string;
}

/** The provider answered, but not with something we can use. */
export class AiError extends Error {
  constructor(message: string, readonly status?: number) { super(message); }
}

// Returns plain text completion. Throws on transport/HTTP errors so the caller
// can render a clear "AI temporarily unavailable" message.
export async function complete(opts: Pick<Request, 'system' | 'prompt'> & Partial<Request> & {
  config?: AiConfig | null;
}): Promise<string> {
  const cfg = opts.config ?? (await loadActiveAiConfig());
  if (!cfg) throw new Error('No AI provider configured. Ask an admin to enable one on /admin/ai-discovery.');

  const request = { maxTokens: 800, files: [], timeoutMs: 45_000, ...opts };
  if (cfg.providerId === 'claude') return callAnthropic(cfg, request);
  if (cfg.providerId === 'gemini') return callGemini(cfg, request);
  return callOpenAiCompatible(cfg, request);
}

// Claude Haiku 4.5, Sonnet 4.5 and everything older refuse the effort setting.
const takesEffort = (model: string) => !/claude-(?:3|haiku-4|sonnet-4-(?:5|0|2)|opus-4-[0-4]|(?:opus|sonnet)-4$)/.test(model);

async function callAnthropic(cfg: AiConfig, { system, prompt, maxTokens, files, timeoutMs, shape, tool }: Request): Promise<string> {
  const started = Date.now();
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key':         cfg.apiKey,
      'anthropic-version': '2023-06-01',
      'content-type':      'application/json',
    },
    body: JSON.stringify({
      model: cfg.model,
      max_tokens: maxTokens,
      system,
      messages: [{
        role: 'user',
        content: files.length === 0 ? prompt : [
          ...files.map(file => ({
            type: file.mime === 'application/pdf' ? 'document' : 'image',
            source: { type: 'base64', media_type: file.mime, data: file.base64 },
          })),
          { type: 'text', text: prompt },
        ],
      }],
      ...((shape || takesEffort(cfg.model)) && {
        output_config: {
          ...(shape && { format: { type: 'json_schema', schema: shape } }),
          ...(takesEffort(cfg.model) && { effort: 'low' }),
        },
      }),
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!r.ok) throw aiError('Anthropic', r, await r.text());
  const message = await r.json();
  if (tool) {
    logInfo({
      event: 'ai.usage', tool, model: cfg.model, ms: Date.now() - started, stop: message.stop_reason,
      input_tokens: message.usage?.input_tokens, output_tokens: message.usage?.output_tokens,
    });
  }
  // Cut off, declined or never matched the shape: there may be text, but not an answer.
  if (shape && message.stop_reason !== 'end_turn') throw new AiError(`Claude stopped early: ${message.stop_reason}`);
  return claudeText(message);
}

/** The written answer. Newer Claude models put their thinking in blocks before it. */
export function claudeText(message: any): string {
  return (message?.content ?? []).filter((block: any) => block.type === 'text').map((block: any) => block.text).join('');
}

async function callGemini(cfg: AiConfig, { system, prompt, maxTokens, files, timeoutMs }: Request): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [...files.map(f => ({ inlineData: { mimeType: f.mime, data: f.base64 } })), { text: prompt }] }],
      generationConfig: { maxOutputTokens: maxTokens },
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!r.ok) throw aiError('Gemini', r, await r.text());
  const j = await r.json();
  return j.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
}

// OpenAI / Groq / Together / Mistral / Kimi / Cohere all speak the
// OpenAI Chat Completions schema (or are close enough that this works).
async function callOpenAiCompatible(cfg: AiConfig, { system, prompt, maxTokens, files, timeoutMs }: Request): Promise<string> {
  const base: Record<string, string> = {
    openai:   'https://api.openai.com/v1',
    groq:     'https://api.groq.com/openai/v1',
    together: 'https://api.together.xyz/v1',
    mistral:  'https://api.mistral.ai/v1',
    kimi:     'https://api.moonshot.cn/v1',
    cohere:   'https://api.cohere.ai/compatibility/v1',
  };
  const endpoint = `${base[cfg.providerId] ?? base.openai}/chat/completions`;

  const r = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${cfg.apiKey}`,
      'Content-Type':  'application/json',
    },
    body: JSON.stringify({
      model: cfg.model,
      messages: [
        { role: 'system', content: system },
        { role: 'user',   content: files.length === 0 ? prompt : [
          ...files.map(f => ({ type: 'image_url', image_url: { url: `data:${f.mime};base64,${f.base64}` } })),
          { type: 'text', text: prompt },
        ] },
      ],
      max_tokens: maxTokens,
      temperature: 0.4,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!r.ok) throw aiError(cfg.providerId, r, await r.text());
  const j = await r.json();
  return j.choices?.[0]?.message?.content ?? '';
}

// Builds a safe-to-bubble-up error. The raw body is logged server-side only;
// the message we surface mentions just status + provider so we never echo back
// an API key, partial prompt, or other sensitive content the provider may
// include in its own error responses.
function aiError(provider: string, r: Response, body: string): AiError {
  logError({ event: 'ai.provider.http_error', provider, status: r.status, status_text: r.statusText, body_excerpt: body.slice(0, 1500) });
  return new AiError(`${provider} API returned ${r.status}. Try again or contact support.`, r.status);
}
