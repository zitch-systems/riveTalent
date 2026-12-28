import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchATSDescription, fetchATSJobs } from './ats-engine';

afterEach(() => vi.unstubAllGlobals());

describe('Ashby public board import', () => {
  it('requests the complete encoded board and preserves remote hiring-location text', async () => {
    const upstream = vi.fn(async () => Response.json({
      name: 'Scale Army Careers',
      jobs: [
        {
          id: 'one', title: 'Product Manager', isListed: true, isRemote: true,
          location: 'Nigeria, South Africa', jobUrl: 'https://jobs.ashbyhq.com/scale%20army%20careers/one',
        },
        { id: 'hidden', title: 'Unlisted role', isListed: false, isRemote: true },
      ],
    }));
    vi.stubGlobal('fetch', upstream);

    const result = await fetchATSJobs('ashby', 'scale%20army%20careers', '');

    expect(upstream).toHaveBeenCalledWith(
      'https://api.ashbyhq.com/posting-api/job-board/scale%20army%20careers?includeCompensation=true',
      expect.any(Object),
    );
    expect(result.error).toBeUndefined();
    expect(result.total).toBe(1);
    expect(result.jobs[0]).toMatchObject({
      title: 'Product Manager', remote: true, location: 'Nigeria, South Africa',
      sourceUrl: 'https://api.ashbyhq.com/posting-api/job-board/scale%20army%20careers?includeCompensation=true',
    });
  });
});

describe('ATS listing metadata', () => {
  it.each(['greenhouse', 'lever'] as const)('rejects unsafe %s board names before any network call', async (platform) => {
    const upstream = vi.fn();
    vi.stubGlobal('fetch', upstream);
    for (const slug of ['../private', 'https://127.0.0.1', 'board?redirect=internal', 'board#fragment', '%2f%2f127.0.0.1', 'board\\private', '']) {
      const result = await fetchATSJobs(platform, slug, '');
      expect(result.error).toMatch(/Invalid .* board name/);
    }
    expect(upstream).not.toHaveBeenCalled();
  });

  it('reads Greenhouse board name and any included pay without per-job requests', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('/jobs?content=true')) return Response.json({ jobs: [
        { id: 42, title: 'Engineer', content: '<p>Build things</p>', location: { name: 'Remote' },
          pay_input_ranges: [{ title: 'Annual Base Salary', currency_type: 'EUR', min_cents: 10000000, max_cents: 13000000 }] },
      ] });
      if (url.endsWith('/boards/example')) return Response.json({ name: 'Example Incorporated' });
      throw new Error(url);
    });
    vi.stubGlobal('fetch', fetchMock);
    const result = await fetchATSJobs('greenhouse', 'example', '');
    expect(result.complete).toBe(true);
    expect(result.jobs[0]).toMatchObject({ company: 'Example Incorporated', salaryMin: 100000,
      salaryMax: 130000, currency: 'EUR', workplaceType: 'remote' });
    expect(result.jobs[0].logo).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ redirect: 'error' }));
  });

  it('keeps Lever list, closing text and nonannual salary evidence', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json([{ id: 'one', text: 'Engineer',
      description: '<p>Opening</p>', lists: [{ text: 'Relocation', content: '<li>Visa support</li>' }],
      additional: '<p>Closing</p>', workplaceType: 'hybrid',
      salaryRange: { min: 50, max: 70, currency: 'USD', interval: 'per-hour-wage' },
      salaryDescriptionPlain: '$50 to $70 hourly' }])));
    const result = await fetchATSJobs('lever', 'example', '');
    expect(result.jobs[0]).toMatchObject({ workplaceType: 'hybrid', salaryText: '$50 to $70 hourly' });
    expect(result.jobs[0].salaryMin).toBeUndefined();
    expect(result.jobs[0].description).toContain('Visa support');
    expect(result.jobs[0].description).toContain('Closing');
  });
});

describe('descriptions', () => {
  const greenhouse = async (content: string) => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ jobs: [{ id: 1, title: 'Engineer', content, location: { name: 'Remote' } }] })));
    return (await fetchATSJobs('greenhouse', 'example', '')).jobs[0].description!;
  };

  it('keeps the whole text of a job whose HTML arrives escaped', async () => {
    const paragraph = 'You will build and run the services our customers rely on every day.';
    const escaped = Array.from({ length: 40 }, () => `&lt;p class=&quot;body&quot;&gt;${paragraph}&lt;/p&gt;`).join('');
    const description = await greenhouse(`&lt;h2&gt;What you will do&lt;/h2&gt;${escaped}&lt;ul&gt;&lt;li&gt;Last item&lt;/li&gt;&lt;/ul&gt;`);
    expect(description).toMatch(/^What you will do:\n/);
    expect(description.split(paragraph)).toHaveLength(41);
    expect(description).toMatch(/\n- Last item$/);
    expect(description).not.toMatch(/[<>]|&\w+;/);
  });

  it('cuts a very long text between words', async () => {
    const description = await greenhouse(`<p>${'responsibility '.repeat(1000)}</p>`);
    expect(description.length).toBeLessThanOrEqual(6001);
    expect(description).toMatch(/ responsibility…$/);
  });
});

describe('SmartRecruiters', () => {
  const posting = (id: number) => ({ id: String(id), name: `Role ${id}`, company: { name: 'Acme' },
    location: { city: 'Lagos', country: 'ng' }, ref: `https://api.smartrecruiters.com/v1/companies/Acme/postings/${id}` });
  const board = (total: number, failAt?: number) => vi.fn(async (url: string) => {
    const offset = Number(new URL(url).searchParams.get('offset') ?? 0);
    if (offset === failAt) return new Response('', { status: 503 });
    return Response.json({ totalFound: total, content: Array.from({ length: Math.min(100, total - offset) }, (_, i) => posting(offset + i)) });
  });

  it('imports the newest page and lists every open posting', async () => {
    vi.stubGlobal('fetch', board(730));
    const result = await fetchATSJobs('smartrecruiters', 'Acme', '');
    expect(result.jobs).toHaveLength(100);
    expect(new Set(result.openUrls).size).toBe(730);
    expect(result.complete).toBe(true);
    expect(result.jobs[0].sourceUrl).toBe('https://api.smartrecruiters.com/v1/companies/Acme/postings?limit=100');
  });

  it('never calls a board complete when a page is missing or the board is too big to read', async () => {
    vi.stubGlobal('fetch', board(730, 500));
    expect(await fetchATSJobs('smartrecruiters', 'Acme', '')).toMatchObject({ complete: false, total: 100 });
    vi.stubGlobal('fetch', board(5_200));
    expect((await fetchATSJobs('smartrecruiters', 'Acme', '')).complete).toBe(false);
  });

  it('reads the text of one posting without the section about the employer', async () => {
    const upstream = vi.fn(async () => Response.json({ jobAd: { sections: {
      companyDescription: { title: 'Company Description', text: '<p>Acme makes things.</p>' },
      jobDescription: { title: 'Job Description', text: '<p>Run the shop.</p>' },
      qualifications: { title: 'Qualifications', text: '<ul><li>Two years</li></ul>' },
    } } }));
    vi.stubGlobal('fetch', upstream);
    const text = await fetchATSDescription('smartrecruiters', 'Acme', posting(7).ref);
    expect(upstream).toHaveBeenCalledWith(posting(7).ref, expect.any(Object));
    expect(text).toBe('Job Description:\n\nRun the shop.\n\nQualifications:\n\n- Two years');
  });
});

describe('Workable', () => {
  const board = (total: number | undefined, listed: number, answer: 'pages' | 'same page' | 'fails' = 'pages') => vi.fn(async (_url: string, init: RequestInit) => {
    const { token } = JSON.parse(String(init.body));
    if (token && answer === 'fails') return new Response('', { status: 429 });
    const from = answer === 'same page' ? 0 : Number(token ?? 0);
    const results = Array.from({ length: Math.min(10, listed - from) }, (_, i) => ({ shortcode: `J${from + i}`, title: `Role ${from + i}` }));
    return Response.json({ total, results, nextPage: from + 10 < listed ? String(from + 10) : undefined });
  });

  it('reads every page of a board', async () => {
    const upstream = board(34, 34);
    vi.stubGlobal('fetch', upstream);
    const result = await fetchATSJobs('workable', 'acme', '');
    expect(result).toMatchObject({ total: 34, complete: true });
    expect(new Set(result.jobs.map(job => job.applyUrl)).size).toBe(34);
    expect(upstream).toHaveBeenCalledTimes(4);
  });

  it.each([
    ['a page fails', board(34, 34, 'fails'), 10],
    ['every page is the first one', board(34, 34, 'same page'), 10],
    ['the board does not say how many jobs it has', board(undefined, 4), 4],
    ['the board is too big to read', board(500, 500), 200],
  ])('is not complete when %s', async (_why, upstream, total) => {
    vi.stubGlobal('fetch', upstream);
    expect(await fetchATSJobs('workable', 'acme', '')).toMatchObject({ total, complete: false });
  });
});

describe('boards with an unexpected answer', () => {
  // An empty complete board retires every job it had, so a changed or broken
  // answer has to be an error.
  it.each(['recruitee', 'breezy', 'bamboohr', 'personio', 'smartrecruiters', 'workable'] as const)('%s reports an error', async platform => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ message: 'moved' })));
    const result = await fetchATSJobs(platform, 'example', '');
    expect(result.error).toMatch(/returned no/);
    expect(result.complete).toBeUndefined();
  });
});

it.each(['smartrecruiters', 'workable'] as const)('%s never fetches an address changed by the board name', async platform => {
  const upstream = vi.fn();
  vi.stubGlobal('fetch', upstream);
  for (const name of ['..', '../../admin', 'acme/jobs?x=', 'acme#', '@evil.example']) {
    expect((await fetchATSJobs(platform, name, '')).error).toBe('Invalid board name');
    await expect(fetchATSDescription(platform, name, 'https://x.example/postings/1')).rejects.toThrow('Invalid board name');
  }
  expect(upstream).not.toHaveBeenCalled();
});

it('gives a Workday job a real date and the full address of its page', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ jobPostings: [
    { title: 'Analyst', externalPath: '/job/Lagos/Analyst_R1', postedOn: 'Posted 5 Days Ago', locationsText: 'Lagos' },
  ] })));
  const { jobs: [job] } = await fetchATSJobs('workday', 'acme|wd5|External', '');
  expect(job.applyUrl).toBe('https://acme.wd5.myworkdayjobs.com/External/job/Lagos/Analyst_R1');
  expect(Math.round((Date.now() - Date.parse(job.posted!)) / 86_400_000)).toBe(5);
});
