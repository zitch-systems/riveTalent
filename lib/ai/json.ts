// lib/ai/json.ts — an answer from the active AI provider as checked data.
//
// The zod schema is the one place that says what a tool expects. Claude gets
// it as a JSON Schema it must follow; other providers read it in the prompt.
// Either way the answer is parsed and checked here, and asked for once more
// when it is unusable or the service was busy.
import { z } from 'zod';
import { AiError, complete, loadActiveAiConfig, type AiConfig, type AiFile } from './provider';
import { logWarn } from '@/lib/log';

// Limits on length and size belong to our own check: Claude refuses a schema
// that has them.
const NOT_FOR_CLAUDE = new Set(['$schema', 'minLength', 'maxLength', 'minItems', 'maxItems', 'minimum', 'maximum',
  'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf', 'pattern', 'default']);

export function claudeShape(schema: z.ZodType): object {
  const clean = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(clean);
    if (typeof node !== 'object' || node === null) return node;
    const kept = Object.fromEntries(Object.entries(node).filter(([key]) => !NOT_FOR_CLAUDE.has(key)).map(([key, value]) => [key, clean(value)]));
    return kept.type === 'object'
      ? { ...kept, additionalProperties: false, required: Object.keys(kept.properties as object) }
      : kept;
  };
  return clean(z.toJSONSchema(schema, { io: 'input' })) as object;
}

export function parseJson(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end < start) return null;
  try { return JSON.parse(text.slice(start, end + 1)); } catch { return null; }
}

// A refused key, a missing model or an empty balance fails the same way twice.
const hopeless = (err: unknown) => err instanceof AiError && err.status !== undefined && [401, 402, 403, 404, 413].includes(err.status);

export async function completeJson<S extends z.ZodType>(opts: {
  tool: string;
  system: string;
  prompt: string;
  schema: S;
  files?: AiFile[];
  maxTokens?: number;
  timeoutMs?: number;
  config?: AiConfig | null;
  retryWaitMs?: number;
}): Promise<z.infer<S>> {
  const config = opts.config ?? await loadActiveAiConfig();
  if (!config) throw new AiError('No AI provider configured. Ask an admin to enable one on /admin/ai-discovery.');
  const shape = claudeShape(opts.schema);
  let inWords = config.providerId !== 'claude';

  for (let attempt = 1; ; attempt += 1) {
    try {
      const text = await complete({
        tool: opts.tool, prompt: opts.prompt, files: opts.files ?? [], config,
        maxTokens: opts.maxTokens ?? 8_000, timeoutMs: opts.timeoutMs ?? 60_000,
        ...(inWords
          ? { system: `${opts.system}\n\nAnswer with one JSON object and nothing else. It must match this JSON Schema:\n${JSON.stringify(shape)}` }
          : { system: opts.system, shape }),
      });
      const checked = opts.schema.safeParse(parseJson(text));
      if (checked.success) return checked.data;
      throw new AiError(`Unusable answer at ${checked.error.issues[0]?.path.join('.') || 'the start'}`);
    } catch (err: any) {
      logWarn({ event: 'ai.json.attempt_failed', tool: opts.tool, attempt, error: err?.message ?? String(err) });
      if (attempt === 2 || hopeless(err)) throw err;
      // An older Claude model answers 400 to a schema it doesn't know.
      if (err instanceof AiError && err.status === 400) inWords = true;
      else await new Promise(resolve => setTimeout(resolve, opts.retryWaitMs ?? 1_500));
    }
  }
}
