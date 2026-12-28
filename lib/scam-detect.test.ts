import { describe, it, expect } from 'vitest';
import { detectScam } from './scam-detect';

describe('detectScam', () => {
  it('returns null for a clean job', () => {
    expect(detectScam({
      title: 'Senior Backend Engineer',
      description: 'Build distributed systems with Go and Kubernetes. Competitive salary, fully remote.',
      apply_url: 'https://greenhouse.io/example/jobs/123',
      apply_email: 'careers@example-corp.com',
    })).toBeNull();
  });

  describe('off-platform apply instructions', () => {
    it('flags Telegram contact instructions', () => {
      const r = detectScam({
        title: 'Data Entry',
        description: 'Apply via Telegram: t.me/easymoney99 — earn from home!',
      });
      expect(r?.flagged).toBe(true);
      expect(r?.flagged_reason).toMatch(/^apply_off_platform:/);
    });

    it('flags WhatsApp contact instructions', () => {
      const r = detectScam({
        title: 'Marketing Assistant',
        description: 'Send your CV via WhatsApp +1 (555) 123-4567 for fast response.',
      });
      expect(r?.flagged).toBe(true);
      expect(r?.flagged_reason).toMatch(/^apply_off_platform:/);
    });

    it('flags CashApp / crypto-wallet payment hints', () => {
      const r = detectScam({
        title: 'Mystery Shopper',
        description: 'We will Cash App you $500 upfront for the first assignment.',
      });
      expect(r?.flagged).toBe(true);
      expect(r?.flagged_reason).toMatch(/^apply_off_platform:/);
    });
  });

  describe('MLM markers', () => {
    it('flags "downline" recruitment language', () => {
      const r = detectScam({
        title: 'Team Lead',
        description: 'Build your downline of recruits and earn residual income.',
      });
      expect(r?.flagged).toBe(true);
      expect(r?.flagged_reason).toMatch(/^mlm_marker:/);
    });

    it('flags "passive income" / "get paid daily" combos', () => {
      const r = detectScam({
        title: 'Independent Consultant',
        description: 'Generate passive income from home. Get paid daily.',
      });
      expect(r?.flagged).toBe(true);
      expect(r?.flagged_reason).toMatch(/^mlm_marker:/);
    });
  });

  describe('too-good pay claims', () => {
    it('flags "$X/hour" with no experience required', () => {
      const r = detectScam({
        title: 'Online Surveys',
        description: 'No experience needed — earn $250/hour just by clicking links from home.',
      });
      expect(r?.flagged).toBe(true);
      expect(r?.flagged_reason).toBe('too_good_pay');
    });

    it('flags "earn $5000 per week"', () => {
      const r = detectScam({
        title: 'Remote Assistant',
        description: 'Easy work — earn $5000 per week from home, anyone can do it.',
      });
      expect(r?.flagged).toBe(true);
      expect(r?.flagged_reason).toBe('too_good_pay');
    });
  });

  describe('free-webmail + no apply_url', () => {
    it('flags gmail apply_email with no apply_url', () => {
      const r = detectScam({
        title: 'Personal Assistant',
        description: 'Looking for a virtual assistant — flexible hours.',
        apply_email: 'hr.recruiter.99@gmail.com',
        apply_url: null,
      });
      expect(r?.flagged).toBe(true);
      expect(r?.flagged_reason).toContain('webmail_apply_email');
    });

    it('does NOT flag gmail email alone if apply_url is present and content is clean', () => {
      // Lots of small legit employers use gmail. The signal is only meaningful
      // when paired with no apply_url OR another suspicious signal.
      const r = detectScam({
        title: 'Junior Developer',
        description: 'Backend role, React + Node. Apply via our website.',
        apply_email: 'jobs@my-small-startup.gmail.com',
        apply_url: 'https://example.com/careers/123',
      });
      expect(r).toBeNull();
    });
  });

  describe('ordinary jobs', () => {
    // Each of these was hidden from the site by an earlier version of a rule.
    it.each([
      ['a yearly salary', { salary_min: 120_000, salary_max: 150_000, currency: 'USD' }],
      ['a yearly salary in naira', { salary_min: 6_000_000, salary_max: 9_000_000, currency: 'NGN' }],
      ['an employer that makes a payment app', { description: 'Join the Cash App team at Block, or work on Venmo at PayPal.' }],
      ['payment apps named as products', { description: 'We process payments for apps such as Venmo, Zelle and Cash App.' }],
      ['a chat app named as an integration', { description: 'Our product integrates with Telegram, WhatsApp and Slack.' }],
      ['customers served on a chat app', { description: 'Answer customer questions by email, live chat and WhatsApp.' }],
      ['signal processing', { description: 'Apply machine learning to signal processing and improve signal chat quality.' }],
      ['blockchain work', { description: 'Build an Ethereum address indexer and a crypto wallet used by millions.' }],
      ['hiring for your own team', { description: 'Recruit a team of five engineers. You are a natural team builder.' }],
      ['a product about income', { description: 'Manage passive income products for retail investors.' }],
      ['a well-paid contract', { description: 'Senior consultants earn $150 per hour.' }],
      ['a lawyer', { description: 'Competitive compensation - $200-$350/hour, depending on experience.' }],
      ['an entry-level job with a bonus', { description: 'No experience required. $500 sign-on bonus and $45000 a year.' }],
      ['talk about signals', { description: 'Reach out to us if you love signal processing. Talk with our hiring manager about signal quality.' }],
      ['work on a chat product', { description: 'Apply now to build business messaging on WhatsApp. Send your CV to join the team that builds on Telegram.' }],
      ['research on a chat app', { description: 'Run customer interviews via WhatsApp. You will interview users over Telegram.' }],
      ['a job at a payment app', { description: 'At Cash App you will lead design. Based in the Cash App US team.' }],
    ])('does not flag %s', (_, job) => {
      expect(detectScam({ title: 'Associate', apply_url: 'https://example.com/careers/1', ...job })).toBeNull();
    });
  });

  describe('salary ceiling', () => {
    it.each([['USD'], ['eur'], [null]])('flags a yearly salary above 1.5 million (%s)', currency => {
      expect(detectScam({ title: 'Clerk', apply_url: 'https://example.com/1', salary_max: 4_000_000, currency })?.flagged_reason).toBe('salary_max_implausible');
    });
  });

  // Employers warn about fraud with the words a scam uses.
  it.each([
    ['Recruitment fraud notice: we never conduct interviews via WhatsApp.'],
    ['Please note that our team will never ask you to interview over WhatsApp.'],
    ['We do not accept applications by email. We don’t take your application via Telegram.'],
    ['We will never:\n- Ask you to apply via WhatsApp\n- Ask for money'],
    ['<p>We will <b>never</b> ask you to <i>apply on Telegram</i>.</p>'],
    ['Beware of scams. People posing as us may say: message us on Telegram.'],
    ['Interviews on WhatsApp are fake, please tell us about them.'],
  ])('does not flag a warning: %s', description => {
    expect(detectScam({ title: 'Assistant', description, apply_url: 'https://example.com/1' })).toBeNull();
  });

  it.each([
    ['We never ask for money. Message us on WhatsApp to get started.'],
    ['Don’t hesitate to message us on WhatsApp.'],
    ['100% real, not a scam! Message us on Telegram.'],
    ['<p>Send your <b>CV</b> to HR on <b>WhatsApp</b></p>'],
    ['<p>WhatsApp:</b> <span>+1 555 123 4567</span></p>'],
    ['<a href="https://t.me/fastjobs">Apply here</a>'],
    ['Apply now via our official WhatsApp.'],
    ['We will Cash App you $500 today.'],
    ['Message us on WhatsApp to get started.'],
    ['Contact the hiring manager via Signal for an interview.'],
    ['All interviews are held on Telegram.'],
    ['Telegram: @fastjobs'],
    ['You will be paid daily through Zelle.'],
    ['Send the deposit in bitcoin to this wallet.'],
  ])('flags an instruction to the applicant: %s', description => {
    expect(detectScam({ title: 'Assistant', description, apply_url: 'https://example.com/1' })?.flagged_reason).toMatch(/^apply_off_platform:/);
  });

  it('case-insensitive — flags uppercase TELEGRAM', () => {
    const r = detectScam({
      title: 'Remote',
      description: 'CONTACT US ON TELEGRAM @example FOR MORE INFO',
    });
    expect(r?.flagged).toBe(true);
  });

  describe('apply channel (apply_url / apply_email) is scanned', () => {
    it('flags a clean description whose apply_url points at t.me', () => {
      // The classic miss: spotless prose, fraud routing lives only in apply_url.
      const r = detectScam({
        title: 'Customer Support Rep',
        description: 'Friendly support role for a growing SaaS. Great team, flexible hours.',
        apply_url: 'https://t.me/recruiter_fast',
      });
      expect(r?.flagged).toBe(true);
      expect(r?.flagged_reason).toMatch(/^apply_off_platform_host:/);
    });

    it('flags a whatsapp wa.me apply_url', () => {
      const r = detectScam({
        title: 'Sales Associate',
        description: 'Sell our products, set your own schedule.',
        apply_url: 'https://wa.me/15551234567',
      });
      expect(r?.flagged).toBe(true);
      expect(r?.flagged_reason).toMatch(/^apply_off_platform_host:/);
    });

    it('flags off-platform routing in apply_email free text', () => {
      const r = detectScam({
        title: 'Assistant',
        description: 'Remote assistant wanted.',
        apply_email: 'apply.via.telegram@example.com',
      });
      expect(r?.flagged).toBe(true);
    });

    it('does NOT flag a normal ATS apply_url', () => {
      const r = detectScam({
        title: 'Backend Engineer',
        description: 'Go + Postgres, fully remote.',
        apply_url: 'https://boards.greenhouse.io/acme/jobs/456',
        apply_email: 'careers@acme.com',
      });
      expect(r).toBeNull();
    });
  });
});
