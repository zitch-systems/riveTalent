// The model each provider runs when an admin hasn't typed one. CV Review,
// Interview Prep, AI Discovery and its settings screen all read this list, so
// the screen names the model that really runs. Providers retire models: when a
// tool starts failing for everyone, check the name here first.
export const DEFAULT_AI_MODELS: Record<string, string> = {
  claude:   'claude-sonnet-5-6',
  openai:   'gpt-4o-mini',
  gemini:   'gemini-3.8-flash',
  groq:     'openai/gpt-oss-120b',
  kimi:     'moonshot-v1-32k',
  mistral:  'mistral-large-latest',
  cohere:   'command-a-03-2025',
  together: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
};

// Bulk background checks read thousands of short job ads, so they use the
// small model when the admin's provider is Claude (see lib/jobs/hiring-check.ts).
export const BULK_AI_MODELS: Record<string, string> = {
  claude: 'claude-haiku-5-5',
};
