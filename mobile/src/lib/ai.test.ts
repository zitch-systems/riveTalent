jest.mock('./supabase', () => ({ supabase: { functions: { invoke: jest.fn() } } }));

import { prepInterview, reviewCv, writeCoverLetter } from './ai';
import { supabase } from './supabase';

const invoke = supabase.functions.invoke as jest.Mock;

// What functions-js hands back for a non-2xx answer.
const httpError = (status: number, json: () => Promise<unknown>) => ({
  data: null,
  error: { message: 'Edge Function returned a non-2xx status code', context: { status, json } },
});

const calls: [string, () => Promise<unknown>][] = [
  ['CV review', () => reviewCv('cv', 'role')],
  ['interview prep', () => prepInterview('role', 'Mid')],
  ['cover letter', () => writeCoverLetter('role', 'cv')],
];

describe.each(calls)('%s errors', (_label, call) => {
  beforeEach(() => invoke.mockReset());

  it('shows the message the function sent', async () => {
    invoke.mockResolvedValueOnce(httpError(400, async () => ({ error: 'CV text too long. Keep it under 12,000 characters.' })));
    await expect(call()).rejects.toThrow('CV text too long. Keep it under 12,000 characters.');
  });

  it('does not blame the connection when the answer has no message', async () => {
    invoke.mockResolvedValueOnce(
      httpError(504, async () => {
        throw new Error('Unexpected token <');
      }),
    );
    await expect(call()).rejects.toThrow('The AI service could not finish your request. Please try again.');
  });

  it('asks the user to check the connection when nothing answered', async () => {
    invoke.mockResolvedValueOnce({
      data: null,
      error: { message: 'Failed to send a request to the Edge Function', context: new Error('Network request failed') },
    });
    await expect(call()).rejects.toThrow('Could not reach the AI service. Check your connection.');
  });
});
