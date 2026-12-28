import { applyAndOpen, openEmployerPage, type ApplySteps } from './apply-flow';

const link = { type: 'url', value: 'https://acme.test/apply' } as const;

function steps(over: Partial<ApplySteps> = {}) {
  const calls: string[] = [];
  const all: ApplySteps = {
    known: null,
    fetchChannel: jest.fn(async () => {
      calls.push('fetch');
      return { applyUrl: link.value };
    }),
    open: jest.fn(async () => {
      calls.push('open');
      return true;
    }),
    record: jest.fn(async () => {
      calls.push('record');
      return true;
    }),
    ...over,
  };
  return { all, calls };
}

describe('applyAndOpen', () => {
  it('records before asking for the link, then opens it', async () => {
    const { all, calls } = steps();
    await expect(applyAndOpen(all)).resolves.toBe('opened');
    expect(calls).toEqual(['record', 'fetch', 'open']);
    expect(all.open).toHaveBeenCalledWith(link);
  });

  it('records before opening a link already in hand', async () => {
    const { all, calls } = steps({ known: link });
    await expect(applyAndOpen(all)).resolves.toBe('opened');
    expect(calls).toEqual(['record', 'open']);
  });

  it('reports a saved application whose link did not come back', async () => {
    const { all } = steps({ fetchChannel: async () => null });
    await expect(applyAndOpen(all)).resolves.toBe('not-opened');
    expect(all.record).toHaveBeenCalledTimes(1);
    expect(all.open).not.toHaveBeenCalled();
  });

  it('reports a saved application whose page would not open', async () => {
    await expect(applyAndOpen(steps({ open: async () => false }).all)).resolves.toBe('not-opened');
    await expect(applyAndOpen(steps({ known: link, open: async () => false }).all)).resolves.toBe('not-opened');
  });

  it.each([null, link])('opens nothing when the application was not saved', async (known) => {
    const { all } = steps({ known, record: async () => false });
    await expect(applyAndOpen(all)).resolves.toBe('not-saved');
    expect(all.fetchChannel).not.toHaveBeenCalled();
    expect(all.open).not.toHaveBeenCalled();
  });
});

describe('openEmployerPage', () => {
  it('opens the page without recording a second application', async () => {
    const { all } = steps();
    await expect(openEmployerPage(all)).resolves.toBe(true);
    expect(all.record).not.toHaveBeenCalled();
  });
});
