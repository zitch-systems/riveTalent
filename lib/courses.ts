// Courses listed on /courses. They belong to their providers and are free to study.
// `hours` is left out where sources disagree, `certificate` is 'unknown' where unproven.

export const FIELDS = [
  { id: 'support', label: 'Customer support' },
  { id: 'sales', label: 'Sales' },
  { id: 'admin', label: 'Admin and virtual assistance' },
  { id: 'projects', label: 'Project management' },
  { id: 'marketing', label: 'Marketing' },
  { id: 'design', label: 'Design' },
  { id: 'writing', label: 'Writing' },
  { id: 'software', label: 'Software' },
  { id: 'data', label: 'Data' },
  { id: 'cloud-security', label: 'Cloud and security' },
  { id: 'ai', label: 'AI' },
  { id: 'finance', label: 'Finance' },
  { id: 'hr', label: 'HR' },
  { id: 'english', label: 'English and communication' },
  { id: 'remote-work', label: 'Remote work' },
] as const;

export type FieldId = (typeof FIELDS)[number]['id'];

export interface Course {
  id: string;
  title: string;
  provider: string;
  url: string;
  field: FieldId;
  hours?: number;
  certificate: 'free' | 'badge' | 'none' | 'unknown';
  level: 'beginner' | 'intermediate' | 'advanced' | 'all';
  teaches: string;
  skills: string[];
}

export const COURSES: Course[] = [
  {
    id: 'saylor-customer-service', field: 'support', provider: 'Saylor Academy',
    title: 'Customer Service',
    url: 'https://learn.saylor.org/course/view.php?id=7',
    hours: 26, certificate: 'free', level: 'all',
    teaches: 'Handle customers and complaints by phone and online, work in a team and manage your time.',
    skills: ['Customer service', 'Complaint handling', 'Phone etiquette', 'Communication', 'Time management'],
  },
  {
    id: 'hubspot-customer-support', field: 'support', provider: 'HubSpot Academy',
    title: 'Customer Support Course: Delivering Exceptional Customer Support',
    url: 'https://academy.hubspot.com/courses/delivering-exceptional-customer-support',
    certificate: 'unknown', level: 'all',
    teaches: 'Learn what support staff do, work through cases with a set method and manage your time.',
    skills: ['Customer support', 'Case management', 'Time management', 'Customer experience'],
  },
  {
    id: 'hubspot-inbound-sales', field: 'sales', provider: 'HubSpot Academy',
    title: 'Inbound Sales Certification Course',
    url: 'https://academy.hubspot.com/courses/inbound-sales',
    hours: 3.1, certificate: 'free', level: 'all',
    teaches: 'Find prospects, open conversations, understand what they need and advise them.',
    skills: ['Inbound sales', 'Prospecting', 'Sales presentations', 'HubSpot', 'CRM'],
  },
  {
    id: 'saylor-intro-to-sales', field: 'sales', provider: 'Saylor Academy',
    title: 'Introduction to Sales',
    url: 'https://learn.saylor.org/course/prdv217',
    hours: 22, certificate: 'free', level: 'all',
    teaches: 'Build sales relationships, sell ethically, present an offer and work within a sales team.',
    skills: ['Sales', 'Relationship management', 'Sales presentations', 'CRM', 'Business ethics'],
  },
  {
    id: 'saylor-spreadsheets', field: 'admin', provider: 'Saylor Academy',
    title: 'Spreadsheets',
    url: 'https://learn.saylor.org/course/PRDV004',
    certificate: 'free', level: 'all',
    teaches: 'Do everyday spreadsheet work in Microsoft Excel and Google Sheets.',
    skills: ['Excel', 'Google Sheets', 'Spreadsheets'],
  },
  {
    id: 'openlearn-excel-charts', field: 'admin', provider: 'OpenLearn (The Open University)',
    title: 'Data analysis: visualisations in Excel',
    url: 'https://www.open.edu/openlearn/science-maths-technology/data-analysis-visualisations-excel/content-section-0',
    hours: 6, certificate: 'free', level: 'beginner',
    teaches: 'Organise data in Excel and show it clearly in tables and charts.',
    skills: ['Excel', 'Data analysis', 'Charts', 'Data visualisation'],
  },
  {
    id: 'saylor-project-management', field: 'projects', provider: 'Saylor Academy',
    title: 'Project Management',
    url: 'https://learn.saylor.org/course/BUS402',
    hours: 52, certificate: 'free', level: 'all',
    teaches: 'Write project charters, break work down, draw Gantt charts, plan for risks and learn agile terms.',
    skills: ['Project management', 'Gantt charts', 'Work breakdown structure', 'Risk management', 'Agile'],
  },
  {
    id: 'openlearn-project-start', field: 'projects', provider: 'OpenLearn (The Open University)',
    title: 'Project management: the start of the project journey',
    url: 'https://www.open.edu/openlearn/money-business/leadership-management/project-management-the-start-the-project-journey/content-section-0',
    hours: 35, certificate: 'free', level: 'advanced',
    teaches: 'See how projects begin, test whether they are feasible and understand the project manager’s role.',
    skills: ['Project management', 'Feasibility studies', 'Project planning', 'Risk management'],
  },
  {
    id: 'asana-foundations', field: 'projects', provider: 'Asana Academy',
    title: 'Asana Foundations Skill Badge',
    url: 'https://academy.asana.com/path/asana-foundations-skill-badge',
    certificate: 'badge', level: 'beginner',
    teaches: 'Manage projects and portfolios in Asana, then take a short quiz.',
    skills: ['Asana', 'Project management', 'Portfolio management', 'Workflow management'],
  },
  {
    id: 'hubspot-digital-marketing', field: 'marketing', provider: 'HubSpot Academy',
    title: 'Digital Marketing Certification Course',
    url: 'https://academy.hubspot.com/courses/digital-marketing',
    hours: 3.4, certificate: 'unknown', level: 'all',
    teaches: 'Cover the basics of digital marketing, from customer behaviour and ads to search, email and AI.',
    skills: ['Digital Marketing', 'SEO', 'Social Media Marketing', 'Content Marketing', 'Email Marketing'],
  },
  {
    id: 'hubspot-social-media', field: 'marketing', provider: 'HubSpot Academy',
    title: 'Social Media Marketing Certification Course',
    url: 'https://academy.hubspot.com/courses/social-media',
    hours: 5.3, certificate: 'free', level: 'all',
    teaches: 'Plan and run social media, listen to audiences, advertise and measure what you get back.',
    skills: ['Social Media Marketing', 'Social Media Strategy', 'Social Listening', 'Social Media Advertising', 'Analytics'],
  },
  {
    id: 'semrush-seo-essentials', field: 'marketing', provider: 'Semrush Academy',
    title: 'SEO Essentials with Semrush',
    url: 'https://www.semrush.com/academy/courses/seo-essentials-with-semrush/',
    certificate: 'free', level: 'all',
    teaches: 'Research keywords, improve pages and sites for search and track visibility in AI search.',
    skills: ['SEO', 'Keyword Research', 'Semrush', 'On-page SEO', 'Technical SEO', 'Link Building'],
  },
  {
    id: 'ahrefs-seo-beginners', field: 'marketing', provider: 'Ahrefs Academy',
    title: 'SEO Course for Beginners',
    url: 'https://ahrefs.com/academy/seo-training-course',
    hours: 2, certificate: 'unknown', level: 'beginner',
    teaches: 'Research keywords, improve your pages, earn links and fix basic technical search problems.',
    skills: ['SEO', 'Keyword Research', 'On-page SEO', 'Link Building', 'Technical SEO'],
  },
  {
    id: 'canva-graphic-design', field: 'design', provider: 'Canva Design School',
    title: 'Graphic design essentials',
    url: 'https://www.canva.com/design-school/courses/graphic-design-essentials/',
    hours: 0.9, certificate: 'unknown', level: 'beginner',
    teaches: 'Use design principles, typography, colour and mood boards to make clearer graphics.',
    skills: ['Graphic Design', 'Canva', 'Typography', 'Colour Theory', 'Layout'],
  },
  {
    id: 'figma-design-beginners', field: 'design', provider: 'Figma',
    title: 'Figma Design for beginners',
    url: 'https://help.figma.com/hc/en-us/articles/30848209492887-Course-overview-Figma-Design-for-beginners-2025',
    certificate: 'unknown', level: 'beginner',
    teaches: 'Design a portfolio website in Figma with frames, auto layout, components and prototypes.',
    skills: ['Figma', 'UI Design', 'Prototyping', 'Auto Layout', 'Web Design'],
  },
  {
    id: 'hubspot-content-marketing', field: 'writing', provider: 'HubSpot Academy',
    title: 'Content Marketing Certification Course',
    url: 'https://academy.hubspot.com/courses/content-marketing',
    hours: 8.5, certificate: 'unknown', level: 'all',
    teaches: 'Plan, write, promote and improve content that tells a clear story.',
    skills: ['Content Writing', 'Content Marketing', 'Content Strategy', 'Storytelling', 'Copywriting'],
  },
  {
    id: 'google-technical-writing-one', field: 'writing', provider: 'Google for Developers',
    title: 'Technical Writing One',
    url: 'https://developers.google.com/tech-writing/overview',
    hours: 2, certificate: 'unknown', level: 'all',
    teaches: 'Write clear technical text with consistent terms, active voice, strong verbs and short sentences.',
    skills: ['Technical Writing', 'Documentation', 'Editing'],
  },
  {
    id: 'odin-foundations', field: 'software', provider: 'The Odin Project',
    title: 'Foundations',
    url: 'https://www.theodinproject.com/paths/foundations/courses/foundations',
    certificate: 'none', level: 'beginner',
    teaches: 'Build websites with HTML, CSS, JavaScript and Git through practical projects.',
    skills: ['HTML', 'CSS', 'JavaScript', 'Git'],
  },
  {
    id: 'full-stack-open', field: 'software', provider: 'University of Helsinki',
    title: 'Full stack open',
    url: 'https://fullstackopen.com/en/',
    certificate: 'free', level: 'all',
    teaches: 'Build modern web applications in JavaScript, front end and back end; you need programming experience.',
    skills: ['JavaScript', 'React', 'Node.js', 'REST APIs', 'Git'],
  },
  {
    id: 'cs50x', field: 'software', provider: 'Harvard University (CS50)',
    title: 'CS50x: Introduction to Computer Science',
    url: 'https://cs50.harvard.edu/x/',
    certificate: 'free', level: 'all',
    teaches: 'Learn computer science and programming basics, including C, Python, SQL and the web.',
    skills: ['C', 'Python', 'SQL', 'HTML', 'JavaScript'],
  },
  {
    id: 'cs50-sql', field: 'data', provider: 'Harvard University (CS50)',
    title: 'CS50\'s Introduction to Databases with SQL',
    url: 'https://cs50.harvard.edu/sql/',
    certificate: 'free', level: 'all',
    teaches: 'Query, design and manage databases with SQL.',
    skills: ['SQL', 'SQLite', 'Database design'],
  },
  {
    id: 'kaggle-python', field: 'data', provider: 'Kaggle Learn',
    title: 'Python',
    url: 'https://www.kaggle.com/learn/python',
    hours: 5, certificate: 'free', level: 'all',
    teaches: 'Learn the core Python used in data work: functions, lists, loops and dictionaries.',
    skills: ['Python', 'Programming', 'Data analysis'],
  },
  {
    id: 'cisco-data-analytics', field: 'data', provider: 'Cisco Networking Academy',
    title: 'Introduction to Data Analytics Essentials',
    url: 'https://www.netacad.com/courses/data-analytics-essentials?courseLang=en-US',
    hours: 30, certificate: 'badge', level: 'beginner',
    teaches: 'Clean, organise and visualise data with Excel, SQL and Tableau.',
    skills: ['Excel', 'SQL', 'Tableau', 'Data analysis', 'Data visualization'],
  },
  {
    id: 'cisco-cybersecurity', field: 'cloud-security', provider: 'Cisco Networking Academy',
    title: 'Introduction to Cybersecurity',
    url: 'https://www.netacad.com/courses/introduction-to-cybersecurity?courseLang=en-US',
    hours: 6, certificate: 'badge', level: 'beginner',
    teaches: 'Recognise common cyber threats and protect devices, data and organisations.',
    skills: ['Cybersecurity', 'Network security', 'Data privacy', 'Threat awareness'],
  },
  {
    id: 'elements-of-ai', field: 'ai', provider: 'University of Helsinki and MinnaLearn',
    title: 'Elements of AI',
    url: 'https://www.elementsofai.com/',
    certificate: 'free', level: 'all',
    teaches: 'Understand what AI can and cannot do, with no programming needed.',
    skills: ['AI literacy', 'Machine learning concepts', 'Neural networks'],
  },
  {
    id: 'anthropic-ai-fluency', field: 'ai', provider: 'Anthropic',
    title: 'AI Fluency: Framework & Foundations',
    url: 'https://anthropic.skilljar.com/ai-fluency-framework-foundations',
    certificate: 'free', level: 'all',
    teaches: 'Work with AI well by deciding what to delegate, describing it and checking the results.',
    skills: ['AI literacy', 'Prompting', 'Critical evaluation', 'Responsible AI'],
  },
  {
    id: 'openlearn-bookkeeping', field: 'finance', provider: 'OpenLearn, The Open University',
    title: 'Introduction to bookkeeping and accounting',
    url: 'https://www.open.edu/openlearn/money-business/introduction-bookkeeping-and-accounting/content-section-0',
    hours: 8, certificate: 'free', level: 'beginner',
    teaches: 'Practise number skills and double-entry bookkeeping, then produce a balance sheet and profit statement.',
    skills: ['Bookkeeping', 'Accounting', 'Double-entry bookkeeping', 'Balance sheet', 'Profit and loss'],
  },
  {
    id: 'openlearn-recruitment', field: 'hr', provider: 'OpenLearn, The Open University',
    title: 'Human resources: recruitment and selection',
    url: 'https://www.open.edu/openlearn/money-business/human-resources/human-resources-recruitment-and-selection/content-section-0',
    hours: 12, certificate: 'free', level: 'intermediate',
    teaches: 'Hire fairly and methodically, from writing the job description to choosing who to appoint.',
    skills: ['Recruitment', 'Selection', 'Job descriptions', 'Person specification', 'Human resources'],
  },
  {
    id: 'openlearn-workplace-communication', field: 'english', provider: 'OpenLearn, The Open University',
    title: 'Effective communication in the workplace',
    url: 'https://www.open.edu/openlearn/money-business/effective-communication-the-workplace',
    hours: 24, certificate: 'free', level: 'all',
    teaches: 'Communicate at work in speech, writing and body language, including in difficult situations.',
    skills: ['Business communication', 'Written communication', 'Verbal communication', 'Interpersonal skills'],
  },
  {
    id: 'openlearn-english-learning', field: 'english', provider: 'OpenLearn, The Open University',
    title: 'English: skills for learning',
    url: 'https://www.open.edu/openlearn/education-development/english-skills-learning/',
    hours: 24, certificate: 'free', level: 'beginner',
    teaches: 'Practise academic reading and writing; it prepares you to study in English, not for office English.',
    skills: ['English writing', 'Critical reading', 'Grammar', 'Vocabulary', 'Punctuation'],
  },
  {
    id: 'openlearn-hybrid-collaboration', field: 'remote-work', provider: 'OpenLearn, The Open University',
    title: 'Hybrid working: digital communication and collaboration',
    url: 'https://www.open.edu/openlearn/digital-computing/hybrid-working-digital-communication-and-collaboration/content-section-0',
    hours: 12, certificate: 'free', level: 'beginner',
    teaches: 'Manage your online identity, choose tools, run hybrid meetings and share files well.',
    skills: ['Remote collaboration', 'Online meetings', 'Digital communication', 'Collaboration tools', 'File sharing'],
  },
  {
    id: 'jobberman-soft-skills', field: 'remote-work', provider: 'Jobberman Nigeria',
    title: 'Jobberman Soft Skills Course (Self-Paced)',
    url: 'https://www.jobberman.com/learning/courses/241',
    hours: 2.2, certificate: 'unknown', level: 'all',
    teaches: 'Build soft skills for job seekers, such as communication, teamwork, time management and critical thinking.',
    skills: ['Communication', 'Teamwork', 'Time management', 'Emotional intelligence', 'Critical thinking'],
  },
];

export const isFieldId = (value: string): value is FieldId => FIELDS.some(f => f.id === value);

export const hasFreeAward = (c: Course) => c.certificate === 'free' || c.certificate === 'badge';

// Stored singular, to match what `words` produces.
const IGNORED = new Set(
  'a an and or of in to on the for with experience knowledge skill tool working work basic strong good year using management'.split(' '),
);

function words(text: string): Set<string> {
  const all = text.toLowerCase().match(/[a-z0-9+#]+/g) ?? [];
  return new Set(
    all.map(w => (w.length > 3 ? w.replace(/s$/, '') : w)).filter(w => w.length > 1 && !IGNORED.has(w)),
  );
}

/** Courses whose skills or title share a word with any of `needs`, best first.
 *  Words from `known`, what the person can do already, don't count. */
export function coursesFor(needs: string[], limit = 3, known: string[] = []): Course[] {
  const has = words(known.join(' '));
  const wanted = [...words(needs.join(' '))].filter(w => !has.has(w));
  const ranked = COURSES.map(course => {
    const skills = words(course.skills.join(' '));
    const title = words(course.title);
    const hits = wanted.filter(w => skills.has(w) || title.has(w));
    return { course, hits, score: hits.reduce((n, w) => n + (skills.has(w) ? 2 : 0) + (title.has(w) ? 1 : 0), 0) };
  }).filter(r => r.score > 0).sort((a, b) => b.score - a.score);
  // Each further course must teach something the ones before it don't.
  const covered = new Set<string>();
  return ranked.filter(({ hits }) => {
    const adds = hits.some(w => !covered.has(w));
    hits.forEach(w => covered.add(w));
    return adds;
  }).slice(0, limit).map(r => r.course);
}
