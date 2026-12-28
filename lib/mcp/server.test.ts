import { describe, it, expect, vi } from 'vitest';
import { handleMcp, type McpDeps } from './server';

const job = {
  id: 'abc-123',
  title: 'Data Analyst',
  location: 'Remote',
  workplace: 'remote',
  hiringScope: 'worldwide' as const,
  hiringLabel: 'Worldwide',
  postedAt: '2026-12-20T10:00:00Z',
  // Extra fields a careless dependency might return must never come out.
  company: 'SecretCorp',
  applyUrl: 'https://secretcorp.example/apply',
  applyEmail: 'jobs@secretcorp.example',
};

const stats = {
  open_jobs: 1000,
  remote: { total: 400, checked: 200, worldwide: 50, open_to_africa: 60, open_to_nigeria: 55 },
  relocation: { relocation: 10, visa: 8, either: 15 },
};

function deps(over: Partial<McpDeps> = {}): McpDeps {
  return {
    searchJobs: vi.fn(async () => ({ total: 7, jobs: [job], countryFilterAvailable: true })),
    getHiringIndex: vi.fn(async () => ({ month: '2026-12-01', stats, updatedAt: '2026-12-27T00:00:00Z' })),
    ...over,
  };
}

const rpc = (method: string, params?: unknown, id: unknown = 1) => ({ jsonrpc: '2.0', id, method, params });
const call = (name: string, args?: unknown) => rpc('tools/call', { name, arguments: args });
const run = async (body: unknown, d = deps()): Promise<{ status: number; json?: any }> => handleMcp(body, d);

describe('protocol', () => {
  it.each(['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'])('accepts protocol version %s', async (v) => {
    const res = await run(rpc('initialize', { protocolVersion: v }));
    expect(res.status).toBe(200);
    expect(res.json.result.protocolVersion).toBe(v);
  });

  it('falls back to 2025-06-18 for a version it does not know', async () => {
    const res = await run(rpc('initialize', { protocolVersion: '1999-01-01' }));
    expect(res.json.result).toMatchObject({
      protocolVersion: '2025-06-18',
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: 'rivetalent', title: 'RiveTalent AI jobs', version: '1.0.0' },
    });
    expect(res.json.result.instructions).toEqual(expect.any(String));
  });

  it('answers a notification with 202 and no body', async () => {
    const res = await run({ jsonrpc: '2.0', method: 'notifications/initialized' });
    expect(res).toEqual({ status: 202 });
  });

  it('answers ping', async () => {
    const res = await run(rpc('ping', undefined, 'p'));
    expect(res.json).toEqual({ jsonrpc: '2.0', id: 'p', result: {} });
  });

  it('reports an unknown method', async () => {
    const res = await run(rpc('resources/list'));
    expect(res.json.error.code).toBe(-32601);
  });

  it('parses a text body and reports bad JSON', async () => {
    expect((await run(JSON.stringify(rpc('ping')))).json.result).toEqual({});
    const res = await run('{nope');
    expect(res.status).toBe(400);
    expect(res.json).toMatchObject({ id: null, error: { code: -32700 } });
  });

  it.each([null, 5, [], {}, { jsonrpc: '1.0', id: 1, method: 'ping' }, { jsonrpc: '2.0', id: {}, method: 'ping' }])(
    'rejects the invalid request %j', async (body) => {
      const res = await run(body);
      expect(res.status).toBe(400);
      expect(res.json.error.code).toBe(-32600);
    });

  it('answers each request of a batch and skips notifications', async () => {
    const res = await run([rpc('ping', undefined, 1), { jsonrpc: '2.0', method: 'notifications/initialized' }, rpc('nope', undefined, 2)]);
    expect(res.status).toBe(200);
    expect(res.json).toHaveLength(2);
    expect(res.json[0]).toEqual({ jsonrpc: '2.0', id: 1, result: {} });
    expect(res.json[1].error.code).toBe(-32601);
  });

  it('answers a batch of only notifications with 202', async () => {
    expect(await run([{ jsonrpc: '2.0', method: 'notifications/initialized' }])).toEqual({ status: 202 });
  });

  it('refuses a very long batch without running it', async () => {
    const d = deps();
    const res = await run(Array.from({ length: 4 }, (_, i) => rpc('tools/call', { name: 'search_jobs' }, i)), d);
    expect(res.json.error.code).toBe(-32600);
    expect(d.searchJobs).not.toHaveBeenCalled();
  });
});

describe('tools/list', () => {
  it('lists both read-only tools with object schemas', async () => {
    const { tools } = (await run(rpc('tools/list'))).json.result;
    expect(tools.map((t: { name: string }) => t.name)).toEqual(['search_jobs', 'get_hiring_index']);
    for (const tool of tools) {
      expect(tool.description).toEqual(expect.any(String));
      expect(tool.annotations).toEqual({ readOnlyHint: true, openWorldHint: false });
      for (const schema of [tool.inputSchema, tool.outputSchema]) {
        expect(schema.type).toBe('object');
        expect(schema.properties).toEqual(expect.any(Object));
        for (const key of schema.required ?? []) expect(schema.properties).toHaveProperty(key);
      }
    }
    expect(tools[0].inputSchema.additionalProperties).toBe(false);
    expect(tools[0].inputSchema.properties.open_to_country.enum).toContain('nigeria');
    expect(tools[0].inputSchema.properties.category.enum).toContain('engineering');
    expect(tools[0].inputSchema.properties.category.enum).not.toContain('all');
  });
});

describe('search_jobs', () => {
  it('ignores where you live for relocation jobs, as the website does, so the count matches the link', async () => {
    const d = deps();
    const res = await run(call('search_jobs', { open_to_country: 'nigeria', workplace: 'relocation' }), d);
    expect(vi.mocked(d.searchJobs).mock.calls[0][0].openTo).toBeNull();
    expect(res.json.result.structuredContent.url).not.toContain('from=');
  });

  it('passes the filters through and links the same search', async () => {
    const d = deps();
    const res = await run(call('search_jobs', {
      query: '  data analyst ', open_to_country: 'nigeria', workplace: 'hybrid', category: 'data', level: 'mid', limit: 3,
    }), d);
    expect(d.searchJobs).toHaveBeenCalledWith({
      query: 'data analyst', openTo: 'nigeria', workplace: 'hybrid', category: 'data', level: 'mid', limit: 3,
    });
    const out = res.json.result.structuredContent;
    expect(out.url).toBe('https://www.rivetalent.com/jobs?q=data+analyst&from=nigeria&workplace=hybrid&category=data&level=mid');
    expect(out.total).toBe(7);
    expect(out.jobs).toEqual([{
      title: 'Data Analyst', location: 'Remote', workplace: 'remote', hires: 'Hires worldwide',
      posted: '2026-12-20', url: 'https://www.rivetalent.com/jobs/abc-123',
    }]);
    expect(res.json.result.content[0].text).toContain('https://www.rivetalent.com/jobs/abc-123');
    expect(res.json.result.isError).toBeFalsy();
  });

  it('uses remote and five results by default', async () => {
    const d = deps();
    await run(call('search_jobs'), d);
    expect(d.searchJobs).toHaveBeenCalledWith({
      query: '', openTo: null, workplace: 'remote', category: null, level: null, limit: 5,
    });
  });

  it('links all jobs when any workplace is asked for', async () => {
    const res = await run(call('search_jobs', { workplace: 'any' }));
    expect(res.json.result.structuredContent.url).toBe('https://www.rivetalent.com/jobs?workplace=all');
  });

  it('never gives the employer, apply link or email', async () => {
    const res = await run(call('search_jobs', {}));
    expect(JSON.stringify(res.json)).not.toMatch(/secretcorp/i);
  });

  it('says when the country filter is not available yet', async () => {
    const d = deps({ searchJobs: vi.fn(async () => ({ total: 0, jobs: [], countryFilterAvailable: false })) });
    const res = await run(call('search_jobs', { open_to_country: 'ghana' }), d);
    expect(res.json.result.content[0].text).toContain('country filter is not available yet');
  });

  it.each([
    { query: 'x'.repeat(101) }, { query: 4 }, { open_to_country: 'atlantis' }, { workplace: 'moon' },
    { category: 'all' }, { level: 'intern' }, { limit: 0 }, { limit: 11 }, { limit: 2.5 }, { company: 'x' }, 'text', [],
  ])('rejects the arguments %j', async (args) => {
    const d = deps();
    const res = await run(call('search_jobs', args), d);
    expect(res.json.error.code).toBe(-32602);
    expect(d.searchJobs).not.toHaveBeenCalled();
  });

  it('turns a failed search into a tool error without details', async () => {
    const d = deps({ searchJobs: vi.fn(async () => { throw new Error('db password'); }) });
    const res = await run(call('search_jobs', {}), d);
    expect(res.json.result.isError).toBe(true);
    expect(res.json.result.content[0].text).not.toContain('password');
  });

  it('rejects an unknown tool', async () => {
    expect((await run(call('delete_jobs', {}))).json.error.code).toBe(-32602);
  });
});

describe('get_hiring_index', () => {
  it('gives the monthly numbers with shares of all remote jobs', async () => {
    const out = (await run(call('get_hiring_index'))).json.result;
    expect(out.structuredContent).toEqual({
      available: true, month: '2026-12', open_jobs: 1000, remote_jobs: 400, remote_jobs_checked: 200,
      share_worldwide_percent: 12.5, share_open_to_africa_percent: 15, share_open_to_nigeria_percent: 13.8,
      relocation_or_visa_jobs: 15, url: 'https://www.rivetalent.com/insights/hiring-index',
    });
    expect(out.content[0].text).toContain('December 2026');
  });

  it('says plainly when there are no numbers yet', async () => {
    const res = await run(call('get_hiring_index', {}), deps({ getHiringIndex: vi.fn(async () => null) }));
    expect(res.json.result.isError).toBe(false);
    expect(res.json.result.structuredContent).toEqual({ available: false, url: 'https://www.rivetalent.com/insights/hiring-index' });
    expect(res.json.result.content[0].text).toContain('no hiring numbers yet');
  });

  it('gives no shares before any job is checked', async () => {
    const unchecked = { ...stats, remote: { ...stats.remote, checked: 0 } };
    const d = deps({ getHiringIndex: vi.fn(async () => ({ month: '2026-12-01', stats: unchecked, updatedAt: null })) });
    const out = (await run(call('get_hiring_index'), d)).json.result.structuredContent;
    expect(out.share_open_to_africa_percent).toBeNull();
  });

  it('takes no arguments', async () => {
    expect((await run(call('get_hiring_index', { month: 'x' }))).json.error.code).toBe(-32602);
  });
});
