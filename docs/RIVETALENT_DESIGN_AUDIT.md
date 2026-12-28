# RiveTalent AI design audit

This is the critical audit of the RemoteJobs44 interface that was done before the RiveTalent AI redesign, and the status of every finding after it.

The audit covered the code at the start of the visual work (the technical rebrand branch, commit `31c58f6`) and screenshots of every public, member and admin route on desktop, tablet and phone, in light and dark themes. Nine reviewers each took one lens. Their findings are kept as they reported them; the status column shows what the redesign changed.

The design system that the fixes follow is in [RIVETALENT_DESIGN_SYSTEM.md](RIVETALENT_DESIGN_SYSTEM.md).

## Summary

| Severity | Findings | Resolved | Partly resolved | Open | Handed to the technical team |
| --- | ---: | ---: | ---: | ---: | ---: |
| Critical | 19 | 8 | 10 | 0 | 1 |
| High | 61 | 26 | 30 | 0 | 5 |
| Medium | 64 | 27 | 33 | 2 | 2 |
| Low | 15 | 8 | 5 | 1 | 1 |
| **Total** | **159** | **69** | **78** | **3** | **9** |

### What the audit found

The interface was competent but read as a generic job board in a leftover orange identity, not as a premium AI recruitment product:

- **Identity.** Six different logo treatments shipped, the approved Match Link lockup and its typeface were missing, and orange carried seven unrelated meanings, several of which failed contrast.
- **System.** There was no component layer: 76 hand-built primary buttons, three CSS layers that declared the same tokens with different values, two grey families, eight near-identical navies and dark mode set by hand per element.
- **Honesty.** Plan features contradicted the server in several places, the alerts feed showed invented events to every member, and local heuristics were presented as AI.
- **Reach.** On phones the career tools had no navigation path, visitors saw member-only tabs, and several pages were dead ends.
- **Accessibility.** Secondary text sat at about 2.5:1 across web and app, motion ignored the reduced-motion setting, and many form controls had no accessible name.

### What the redesign did

- One brand: the Match Link logo component, Plus Jakarta Sans, Navy, Blue and Mist, with cyan kept for real AI features only.
- One system: semantic light and dark tokens, shared primitives (buttons, fields, cards, badges, page headers, empty states, skeletons) and illustrations, documented in the design system.
- Honest content: prices, limits and entitlements come from the same constants as the server, and only the features that call a model carry an AI label.
- Navigation: a shared nav config drives the header menus, the phone menu and a role-aware bottom bar with a career tools sheet.
- Every page group redesigned on the same components, with loading, empty and error states.

### Second round: phone first, real places

A second round (December 2026) rebuilt the public pages for phones around real photos of cities, workplaces and views. The status column below and the summary above record the first round. This table lists what changed since; where the two differ, this table is current.

| Findings | Now | What changed |
| --- | --- | --- |
| BRD-04, LND-09, A11-14 | Resolved | The moving company-logo row is gone, so nothing on the landing page loops. |
| BRD-13, LND-07 | Resolved | The company logos are removed: nothing in the data showed that those companies' jobs are listed. A masked job now reads "Employer name with Pro", which explains the lock. |
| BRD-06 | Partly resolved | The hero is now about where you live and where the team works, so its score mock-up is gone. AI is labelled where a model is used: on the interview step, and in the FAQ answer that names both AI features. |
| BRD-11, LND-10 | Resolved | No portraits. Public pages open on named cities, offices, buildings and views; each file is credited. |
| BRD-14, LND-04 | Resolved | Nine sections that each look different: rings, job row, photo wall, night office, city windows, steps, plans, questions, closing view. |
| BRD-16, A11-09 | Partly resolved | The 404, closed-role and error screens show a photo with a job search. The last-resort crash page is still always dark. |
| LND-08 | Partly resolved | The landing page is about 40% shorter on a 390px phone (13,440px to about 8,200px). Plans still run in price order, so Pro comes third. |
| JOB-03 | Resolved | Job rows show pay in bold beside the actions, one status word and no chips. |
| JOB-06 | Resolved | On a 390px phone the first job starts at 409px, inside the first screen. The page is 5,548px long, down from 9,343px. |
| JOB-09 | Partly resolved | One search field with its button always visible sits on the header, work mode is a single row of tabs. There is still no location field. |
| JOB-13 | Resolved | Pay leads a plain grid of facts; the photo shows the place the job names, with its local time. |
| New: first visits | Resolved | Every page used to open on a loading screen, even when it was ready. Pages built ahead now show at once, and loading screens sit only where a page is built on request. |
| New: moving between pages | Resolved | A new page used to open near its end, glide up for a second and stop with its top under the header. It now opens at its top, and a thin line shows when a tap is waiting on a slow connection. |
| LND-02 | Resolved | With live data the hero counted on-site roles as remote, and the "Latest roles" row led with some that gave no location or pay. Both now cover remote roles only. The row is called "Recent remote roles", shows one role per employer, marks featured ones, and leads with roles that hire worldwide or name a place. |
| New: live listings | Resolved | No page prints "Unknown" as if it were a location. The About page no longer counts on-site roles as remote jobs, and the company pages say "open roles". |

## Findings by lens

The status column records the first round; see the table above for later changes. Status values: **Resolved**, **Partly resolved** (the main problem is fixed and a smaller part remains), **Open** (not changed in this branch) and **Handed to the technical team** (the fix needs backend, data or configuration work outside the visual redesign).

### Brand and visual identity

The current UI is competent but reads as a generic, template-built job board with a leftover orange-accented identity, not a premium AI recruitment brand. The approved Match Link identity is only partly applied. Six different logo lockups ship, Plus Jakarta Sans (the approved wordmark font) is never loaded, the navy logo tile disappears on dark surfaces, and RemoteJobs44 leftovers remain, including an "RJ" monogram on about 20 homepage job cards and in the section headers, footer, structured data and llms.txt. Colour use is undisciplined: orange carries seven unrelated meanings and several uses fail WCAG contrast, 2,007 warm "stone" grey classes sit on cool backgrounds, seven different hard-coded navies are in use, and categories use rainbow tints and emoji icons. The 3D logo and headline-word flips hurt readability and polish, and one defect is critical: the login brand-panel headline renders dark text on a dark photo. Nothing on the marketing pages says "AI", but the foundations are good: Blue is already the action colour, the colour scale already contains Navy and Mist, a token layer exists, and the navy "Live market" band and product-mock cards point the right way. The redesign is mostly consolidation: one logo component, one navy-based grey scale, retire orange, one icon set, one typeface and one signature motion. All code references are to the committed HEAD (31c58f6), which matches the screenshots. The working tree was being changed by another process during this audit.

| ID | Severity | Finding | Status | Notes |
| --- | --- | --- | --- | --- |
| BRD-01 | Critical | Login brand-panel headline renders dark-on-dark and collides with its eyebrow | Resolved | The login brand panel is now a navy panel with white headline text, the approved on-dark logo and no orange glow. The old style rule that darkened headings is gone. |
| BRD-02 | High | The approved Match Link lockup is not implemented; six different logo treatments ship | Handed to the technical team | One shared logo now appears in the header, footer, member area, admin, sign-in pages and share card. Left for the technical team: the install manifest still uses an old navy, and emails type the name. |
| BRD-03 | High | The old RemoteJobs44 brand is still visible, including an 'RJ' monogram on every homepage job card | Handed to the technical team | The 'RJ' tile and old section names are gone from the pages. Remaining: the Terms and Privacy text, the footer social links, search data, AI files and app identifiers still use RemoteJobs44. |
| BRD-04 | High | The hero's key word is unreadable mid-flip, and the page runs a stack of endless decorative animations | Resolved | The flipping hero word and spinning logo are gone. The headline is static, the only loop is one slow logo row with a pause button, and the live dot pings three times then stops. |
| BRD-05 | High | The orange accent carries seven unrelated meanings, fails contrast, and clashes with the navy/blue identity | Resolved | Orange is retired on web and in the app. Featured and saved use blue, offers use green, amber is kept only for warnings, and the app's Apply button is blue. |
| BRD-06 | High | Nothing in the visual identity says 'AI'; the product presents as a cautious job aggregator | Resolved | The hero now shows a match score, skill matches and a CV score, and a Career tools section labels the real AI features. The fake 01 02 03 stats are gone. |
| BRD-07 | Medium | The interim mark uses the app-icon tile everywhere: it vanishes on dark navy and is heavy on light | Partly resolved | Headers now use the tile-free logo, and dark backgrounds are a deeper ink so navy still reads. The small browser-tab icon still uses the darker blue ring, which blurs at 16 pixels. |
| BRD-08 | Medium | Two grey families and seven hard-coded navies: no neutral system, and secondary text fails contrast | Resolved | Warm greys and the seven ad-hoc navies are gone. One cool neutral scale and named text, border and surface colours are used everywhere, and secondary text now meets contrast. |
| BRD-09 | Medium | Typography: off-brand pairing, faux bold, 10–11px uppercase labels, and an inverted heading hierarchy on mobile | Resolved | Plus Jakarta Sans is the single typeface, so fake bold is gone. Nothing readable is below 12px, job cards show at most three badges, and the mobile hero is the largest heading. |
| BRD-10 | Medium | Iconography: emoji as category icons, rainbow tints, and two icon systems for the same concept | Resolved | Emoji are gone from the interface, category tiles and chips are single-colour line icons, and the rainbow tints are no longer shown. The old emoji data remains in code but is not displayed. |
| BRD-11 | Medium | Photography: the African subject is washed out, crops cut off faces, and grading is inconsistent | Resolved | The hero now shows an African professional in a framed panel, not under a white wash. Text over photos uses one navy overlay, and stock testimonial faces are gone. |
| BRD-12 | Medium | Dark mode is a simple inversion, not a designed theme: light-only tints and unreadable accents | Resolved | Dark mode now has its own colour set: status pills, chips and tiles switch properly, colours keep the same meaning in both themes, and the logo wall has no white tiles. |
| BRD-13 | Medium | Company logo wall: full colour and boxed, with broken assets, and the African employers show as placeholders | Partly resolved | Logos are now grey with no boxes, and brands without artwork show their name. Still 32 brands in a moving row, and the caption above them is unchanged, so it can read as endorsement. |
| BRD-14 | Medium | Template feel: 14 landing sections, job cards shown three times, and four numbered 01/02/03 devices | Resolved | The landing is down to ten varied sections with one job module and no decorative numbers, and every sign-up button now reads Create free account. |
| BRD-15 | Low | Shape language: an overridden radius scale makes controls bubbly and inconsistent | Partly resolved | Buttons and menus now share a 10px corner and the workplace pills became a proper segmented control. The doubled corner scale is unchanged and about 14 one-off corner sizes remain. |
| BRD-16 | Low | 404 and empty states have no brand presence | Resolved | The 404 page and empty states use the 'unlinked rings' illustration, readable copy, and a job search as the main action. |

### Design system consistency

The platform has no working design system. components/ui holds four files, so buttons, inputs, badges, cards and job listings are rebuilt page by page: 76 inline primary-button recipes, two scoped .btn systems, two form systems and at least 10 job-card variants. Tokens are declared in three places that disagree (tailwind.config.js, an inline style in app/layout.tsx, and app/deep-ocean.css). 26 tokens are never used and 2 are undefined. Dark mode is done by hand through 2,076 dark: classes, 398 of them arbitrary hex values spread across eight nearly identical navies. The damage is already visible: the scoped .btn leaves the Pro upsell unstyled on /companies, job cards blend into the dark page, a prose cascade collision strips list markers from job descriptions, and about 560 lines render DM Sans in faux bold because weights 600 to 900 are never loaded. The redesign should consolidate what exists rather than invent new parts, because the blue direction and Navy #0F1E38 are already in the ramp and deep-ocean.css already has the right semantic-token shape. It needs one tokens.css, Plus Jakarta Sans with real weights, four radii, a components/ui primitive layer, one domain JobCard and one ApplicationStatusBadge. Code references point to HEAD 31c58f6 in /home/user/remotejobs44, because the working tree was being changed while this audit ran. Screenshots are in /tmp/claude-0/s/689215951099/scratchpad/shots/before_sliced/; the light captures were taken before the brand-asset commit, so they still show the RemoteJobs44 wordmark, which is a capture-timing artifact and not a theme bug.

| ID | Severity | Finding | Status | Notes |
| --- | --- | --- | --- | --- |
| DSC-01 | Critical | Scoped .btn classes leave the Pro upsell CTA unstyled on the company pages | Resolved | The company pages' 'View Pro plans' is now a proper styled button from the shared button set, and the old page-scoped button styles are deleted. |
| DSC-02 | High | No primitive layer: 76 hand-built primary buttons plus two scoped .btn systems | Resolved | A shared Button with variants and sizes now drives buttons across public, member and admin pages, with one hover and one corner. Only the hero search button is hand-built, matching it. |
| DSC-03 | High | Three CSS layers declare the same tokens with different values; 26 tokens are dead and 2 are undefined | Partly resolved | One set of named colour tokens now drives the site and the old undefined variables are gone. The brand blues are still declared in three places, and about 40 unused legacy tokens remain. |
| DSC-04 | High | Dark mode is hand-set per element, with eight near-identical navy hexes | Resolved | Theme switching now runs on shared colour tokens with one dark set. Raw colour codes in page markup are gone, and cards, badges and the active nav are visible in dark mode. |
| DSC-05 | High | Typography: faux-bold DM Sans everywhere, 27 CSS font sizes and 28 different h1 recipes | Partly resolved | One typeface with real bold weights replaces fake bold, and a page-title component exists. About 15 one-off text sizes remain, including half-pixel ones, and page titles still use many different styles. |
| DSC-06 | High | Competing prose systems strip list markers and print raw markdown in job descriptions | Resolved | Job descriptions go through one renderer: markdown headings and bullet markers display correctly, and the repeated 'About the role' heading is dropped. |
| DSC-07 | High | Application status is drawn two ways; the dashboard version breaks in dark mode | Resolved | One status badge with icons and themed colours now shows application status on the dashboard and Applications page, and company tiles use one shared avatar. |
| DSC-08 | High | The brand mark is copied into nine files with five wordmark treatments, and the header spin flashes the retired blue tile | Resolved | One logo component replaces the nine pasted copies, with the same colours everywhere and no spin. The share card and crash page reuse the same artwork because they cannot load components. |
| DSC-09 | Medium | Colour sprawl: the brand ramp turns into navy at 800, amber is the de facto accent, and each status colour uses two families | Resolved | Hovers now darken to a true blue, orange is retired, cyan is kept for AI, each status has one colour family, and categories are no longer colour-coded. Pricing badges now pass contrast. |
| DSC-10 | Medium | Badges and chips: one class, at least five treatments, and mixed letter case in a single row | Partly resolved | A shared Badge with tones and a 12px floor now carries plan, status and job facts in sentence case. Admin still auto-capitalises raw values, for example 'Hr', instead of using proper labels. |
| DSC-11 | Medium | At least ten job card and row implementations, and eleven hand-built company tiles | Partly resolved | Masked employers now show a lock and plain text on most cards. Job listings are still drawn by several separate designs, two avatar components exist, and the dashboard and city pages still blur names. |
| DSC-12 | Medium | Two form-control systems, and the job search input has no visible focus ring | Partly resolved | Forms share one field component with linked labels, a stronger border and a clear focus ring. The jobs search box keeps its own markup rather than the shared field. |
| DSC-13 | Medium | The radius scale is non-monotonic, and about 18 different radii are in use | Partly resolved | Controls now share a 10px corner. The corner scale is still remapped, so the largest named size beats the next one up, and about 14 one-off corner sizes remain. |
| DSC-14 | Medium | Warm stone greys in Tailwind vs cool slate greys in the CSS layers | Resolved | Warm and cool greys no longer meet: the old grey names now point at one cool neutral scale, and pages use the named text and surface colours. |
| DSC-15 | Medium | Three app shells with three active-nav styles; section headers and page widths change from page to page | Partly resolved | Member pages share one width and page header. The public, member and admin areas still show the current page three different ways, and about 24 one-off page widths remain. |
| DSC-16 | Low | Emoji used as UI icons, plus leftover greens from an earlier palette | Resolved | Toasts use line icons in status colours, the leftover green hovers and stale comments are gone, and emoji no longer appear as icons in the interface. |
| DSC-17 | Low | Elevation, z-index and spacing have no scale | Partly resolved | A shadow scale exists and stray spacing values are mostly gone. Layering still uses one-off numbers, for example 400, 401, 500 and 9999, with no named order. |

### Landing page and conversion

The landing is a long, hedged remote-job aggregator page: 10 desktop viewport-heights, and its own CSS cites a ~12,000px phone page. It never tells the RiveTalent AI story. The product already ships an LLM CV review and interview prep (free once a day) plus match and ATS scores, but the page's only 'AI' is a job category, and the headline asks visitors to 'check the location'. Conversion is diluted three ways: 14 sections repeat the search→review→apply story four times and show the same masked jobs three times; five CTAs with mismatched labels compete above the fold; and the pricing buttons drop the chosen plan at /register. Trust suffers from claims that contradict the page's own honest FAQ ('every listing is genuinely remote', 'Apply free'), unverifiable 5,000+ and five-star proof, 'Live' badges that are always on, and a famous-logo marquee above up to 70 'Hidden Company · RJ' cards. Worth keeping: the honest eligibility stance, the ₦500 Day Pass, the hero search, live category counts, the native FAQ, reduced-motion support and the authentic African photography. Rebuild as about 9 sections (Hero → proof strip → AI copilot → one jobs module → How it works → verified stories → Pricing → FAQ → final CTA); code line numbers cite HEAD 31c58f6, because the working tree is being edited concurrently.

| ID | Severity | Finding | Status | Notes |
| --- | --- | --- | --- | --- |
| LND-01 | Critical | The 'AI' in RiveTalent AI is invisible: no AI CV review, interview prep or matching anywhere on the page | Partly resolved | Career tools follow the hero, Interview Prep is labelled AI and plan cards state the daily AI limits. The AI CV review is still not offered as a tool on the landing page. |
| LND-02 | Critical | Social proof and key claims contradict the page's own honest copy, and none of it is verifiable | Partly resolved | Testimonials, round numbers, star ratings, 'Live' badges and 'Apply free' are gone, and the pricing headline is honest. The 'Latest roles' section still lists featured roles first, so it isn't strictly the newest. |
| LND-03 | High | Hero fails the 5-second test: aggregator-first, defensive message, a 4-line H1, and the key word spins | Partly resolved | The heading is static, the spinning word and numbered row are gone, and a proof row sits under search. The intro still leads with aggregation and never says who it's for. |
| LND-04 | High | 14 sections tell the same story 4 times and show the same jobs 3 times; pricing comes before proof, and the page ends on a decorative mock | Resolved | The page is now ten varied sections: the process is told once, jobs appear once, the duplicate walls and feeds are gone, and it ends on the call-to-action band. |
| LND-05 | High | Pricing CTAs throw away the plan the visitor chose | Handed to the technical team | Paid plan buttons now go to the pricing page instead of a blank signup, but the chosen plan is still lost through signup and login. Carrying it through needs auth and checkout work. |
| LND-06 | High | Too many competing, inconsistently labelled CTAs, and labels that don't match their destinations | Partly resolved | The hero sign-in row is gone, labels match destinations and sign-up has one name. Signed-in members still see create-account buttons in the page body. |
| LND-07 | High | Masked-company presentation looks like placeholder data, directly under a wall of famous logos | Partly resolved | Job cards now show a deliberate locked line and a neutral icon instead of 'RJ'. The moving strip of 32 famous employer logos still implies they hire here, and no line explains the name lock. |
| LND-08 | High | Mobile: the H1 is smaller than section headings, the search is cramped, visitors get the member tab bar, and the recommended plan is buried | Partly resolved | On phones the main heading now outranks section headings, visitors get a visitor tab bar, and nothing is hidden by styling. Pro still comes last in the pricing stack and the popular-search chips wrap. |
| LND-09 | High | Motion overload with no pause control, duplicated focusable clones, and no dark-mode focus ring on the hero search | Resolved | The spinning word, job wall and feed are gone. The one logo loop has a pause button, pauses on focus, hides its copy from screen readers, and the hero search shows focus in both themes. |
| LND-10 | Medium | Hero imagery hides its subject, and the authentic African photography is wasted in tiny or hidden slots | Resolved | The hero shows an uncovered photo with product cards beside clean text, a second on-audience photo anchors the eligibility section, and the clipped browser mock is gone. |
| LND-11 | Medium | Many small text styles fail WCAG AA contrast, including every section kicker | Resolved | Section labels use the brand blue and muted text uses darker greys that pass contrast in light and dark mode. The orange kickers and faint placeholder are gone. |
| LND-12 | Medium | Dark mode is off-brand and inconsistent: amber accents, pastel tiles glaring on navy, logos on white tiles | Resolved | Dark mode now uses the Navy and Blue palette through shared tokens, with single-colour category tiles and greyscale logos. No amber, orange or pastel tiles remain on the landing. |
| LND-13 | Medium | The Pricing section undersells: ₦-only prices, weak tier differences, no AI value, no payment reassurance | Partly resolved | Price pills left How it works, Recommended replaced Most popular, and plan cards now state the daily AI limits. Payment reassurance is missing and the short FAQ skips scams, refunds and CV privacy. |
| LND-14 | Medium | Salary and freshness formatting is noisy and sometimes overstates pay | Partly resolved | Pay now reads '$120k–$160k/yr', missing pay is a grey 'Pay not published', and Featured is a small label. Because featured roles are listed first, that label can still appear on most cards. |
| LND-15 | Medium | The old brand is still inside the landing body | Resolved | No old brand name appears in the landing, header or footer text, and the 'RJ' tiles are gone. The old support address is only behind an 'Email support' link pending the domain switch. |
| LND-16 | Low | Category routes differ between hero chips and tiles, and the tile palette is an off-brand rainbow | Resolved | Hero chips and category tiles now open the same category pages in one calm blue style, and the operations tile reads Operations & Support. |

### Navigation, information architecture and content pages

The content layer has strong raw material: Africa-specific guides, USD and Naira salary tables, a well-built LegalDoc template, JSON-LD and contextual end-of-page CTAs. But the navigation model still describes a job board, not an AI recruitment platform. The AI tools have no place in public navigation, and on phones members cannot reach CV Builder, Cover Letters or Job Match at all. Employers, companies and the blog sit only in the footer, and the BottomNav shows member-only tabs to visitors and no active tab to members. Some pages are dead ends or misleading: the paywalled Companies pages offer one CTA that renders as plain text, and the compare page shows a competitor's name as its listing count and puts a warning X over a list of the competitor's weaknesses. Across pages there is no shared page header, breadcrumb, article template or label set; 'RemoteJobs44' still appears in 43 files (including the privacy policy's data-controller clause), page titles end in a doubled brand suffix, and stone-400 secondary text fails WCAG AA. Code references point to HEAD 31c58f6 because the working tree is being edited concurrently, and the screenshots still show the old RemoteJobs44 header lockup.

| ID | Severity | Finding | Status | Notes |
| --- | --- | --- | --- | --- |
| NAV-01 | Critical | AI career tools are unreachable on mobile and missing from public navigation | Partly resolved | Career tools are now in the header, the phone Tools sheet, the dashboard and the footer. The two interview tools remain separate, and AI CV review still lives only on Profile, not with the tools. |
| NAV-02 | Critical | Paywalled Companies pages are dead ends with a CTA that renders as plain text | Partly resolved | The locked page now has a real button, a 'Browse jobs' route and a blurred preview. It still lacks a breadcrumb, a company count and a list of Pro benefits, and is titled 'Employer directory'. |
| NAV-03 | Critical | Compare page shows broken data and marks our own advantages with a warning icon | Resolved | The broken cell and inflated number are gone, our column is highlighted, the shortcomings card is neutral and clearly about the competitor, and phones get stacked cards. |
| NAV-04 | High | Header IA reads as a job board; employers, companies and the blog exist only in the footer | Partly resolved | The header now has Find jobs, Career tools, Resources (with Blog and Companies), For employers and Pricing. The How it works page still lists the AI tools as steps 4 and 5. |
| NAV-05 | High | Mobile BottomNav shows member-only tabs to visitors and no active tab to members | Resolved | Visitors and members now get their own tab sets, members' Home opens the dashboard, the current tab is marked for everyone, and labels are larger and darker. |
| NAV-06 | High | Two brand names across content, legal and metadata, with doubled title suffixes | Handed to the technical team | Visible bylines and lockups now use RiveTalent AI. The legal pages still name RemoteJobs44 as the company, and page titles still double or show the old name; these need legal review and metadata changes. |
| NAV-07 | High | Hard-coded marketing numbers and product facts contradict each other | Handed to the technical team | The '70,000+' and '5,000+' claims are gone from visible page copy and the FAQ now mentions the Android app. They remain in search descriptions and a welcome email, which the technical team owns. |
| NAV-08 | High | Secondary text fails WCAG AA contrast on content pages, the footer and key data | Resolved | The pale stone greys are gone from content pages and the footer. Salary ranges use the main text colour, and legal index numbers now meet contrast. |
| NAV-09 | High | No shared page header or breadcrumb system; every page invents its own | Partly resolved | A shared page header and one back-link style now head content, article, salary, compare and legal pages. There is still no visible breadcrumb on any of them. |
| NAV-10 | High | Blog and Resources are two parallel article systems with weak long-form reading | Partly resolved | Guides gained a contents list, related guides, readable dates and larger text. Blog and guides are still two systems, guide sections are single paragraphs, and blog cards have two links. |
| NAV-11 | Medium | Mobile and account menus break keyboard and screen-reader patterns, and the primary action is Log Out | Resolved | The closed phone menu is hidden from keyboards and screen readers, Escape closes it, current pages are marked, and Log out is now a quiet secondary button. |
| NAV-12 | Medium | Signed-in users bounce between two navigation chromes | Partly resolved | The dashboard no longer shows a second 'Log out' and the home page no longer asks members to sign in. 'Browse jobs' still swaps to the marketing header, whose account menu differs from the sidebar. |
| NAV-13 | Medium | Labels change for the same destination | Partly resolved | Sign-in wording and the sign-up button are now consistent. Other labels still vary for one place, such as Applications and My applications, or Plans & billing and Pricing. |
| NAV-14 | Medium | Resources and Salary hubs are undifferentiated card walls | Partly resolved | Each category has its own icon, there are jump chips, and salary ranges are clear. There is still no featured row or search on Resources, and no sortable table or Naira toggle on salaries. |
| NAV-15 | Medium | Legal pages are long and lose wayfinding after the first screen | Partly resolved | Desktop now has a sticky contents rail. Phones still get the full index first with no back-to-top, there's no legal hub or breadcrumb, and 'Contact us' still opens an email to the old domain. |
| NAV-16 | Medium | Footer is overloaded, mixes audiences and repeats links | Partly resolved | Duplicate legal links are gone, headings are fixed and the footer sits on a Navy band. It still lists eight social channels with old handles, mixes employer and seeker links, and doesn't collapse on phones. |
| NAV-17 | Low | 404 page offers almost no recovery | Resolved | The 404 page now has a job search, links to career tools, guides and help, and a broken-link report. Dead job links get their own page. |
| NAV-18 | Low | FAQ and Contact lack grouping, routing and accessible feedback | Partly resolved | The FAQ is grouped into topics with jump links, and the contact form announces errors and moves focus on success. There is no FAQ search, no topic routing, and no WhatsApp option. |

### Job search and job details

Search and details are built on a sound base: server-rendered, URL-driven filters, honest location-eligibility copy and server-side employer masking. The visible surface falls well short of a premium bar and has live defects. The details page prints raw '##' markdown headings, drops list bullets and styles the salary like body text, all because deep-ocean.css rules override Tailwind classes; the same clash hides which category chip is selected on /jobs. Job cards stack up to 8 tiny uppercase badges, push salary and eligibility to the bottom, and repeat a padlock 'Subscribe' button plus a blurred fake 'Company Name' on all 24 cards, so the paywall looks broken rather than premium. On mobile no job appears in the first screen and the apply action only appears after the whole posting. Line numbers refer to commit 31c58f6 (the state in the screenshots), because the working tree is being edited at the same time.

| ID | Severity | Finding | Status | Notes |
| --- | --- | --- | --- | --- |
| JOB-01 | Critical | Job descriptions print raw markdown and lose their bullets | Partly resolved | Descriptions now show real headings, bullet points and links instead of raw markdown. Requirements and benefits still repeat when the description already lists them. |
| JOB-02 | High | The paywall shows as 24 padlock buttons and fake company placeholders, and hides the free offer | Partly resolved | Fake 'Company Name' text is gone; cards say 'Employer name with Pro'. Every card still has its own lock button, slice pages still blur real names, and the job page lists no Pro benefits. |
| JOB-03 | High | Job cards: badge overload buries salary and eligibility | Partly resolved | Cards now show at most one status tag and three plain chips, with no rainbow category colours. Salary still sits at the bottom under the chips, and the work-mode chip repeats the selected tab. |
| JOB-04 | High | The apply card never sticks on desktop and sits at the very end on mobile | Resolved | The apply card now stays in view on desktop and comes first on phones, where a compact save-and-apply bar appears once it scrolls away. The report box moved below the description. |
| JOB-05 | High | Prose styles flatten the salary and blow up the eligibility callout | Resolved | Pay, location and the other key facts now sit in a facts grid under the title, and the hiring-location note is a compact card. Description styles no longer leak into other elements. |
| JOB-06 | High | The mobile listing shows no jobs in the first screen | Partly resolved | On phones the stock photo and intro text are gone, and categories scroll in one row. The title, two rows of work-mode buttons and an inline filter panel still push the first job low. |
| JOB-07 | High | The selected category chip looks unselected | Resolved | The selected category chip is now filled dark and announced as selected, and the clashing duplicate chip styles were removed. |
| JOB-08 | High | The details page is a dead end, and 'Back to Jobs' throws away the search | Partly resolved | 'Back to Jobs' now returns to the same search, and a 'More roles in this category' link ends the page. There is still no similar-roles list or 'more from this employer'. |
| JOB-09 | Medium | Work-mode buttons outrank search, and filters are split and duplicated | Partly resolved | Work mode is compact, filters aren't duplicated, 'Clear all' is neutral and search stays usable while loading. There is no location field, Search appears only after typing, and the heading repeats the tab. |
| JOB-10 | Medium | Contrast and accessibility failures in search and details | Resolved | Text, icons and field edges now meet contrast rules, badges are 12px, the hidden employer reads 'Employer name with Pro', search keeps focus while loading, and category chips announce their state. |
| JOB-11 | Medium | No AI or match signal anywhere in search or details | Handed to the technical team | There is still no match score or 'why you match' panel. Only Interview Prep and CV review are AI on the web, so a match score needs a product decision and a matching service first. |
| JOB-12 | Medium | The SEO landing pages are a thinner product and still say RemoteJobs44 | Partly resolved | Slice pages now match the main look, visible text says RiveTalent AI and the unprovable FAQ claim is gone. Rows still lack salary and eligibility; page titles still say RemoteJobs44 (technical team). |
| JOB-13 | Medium | The details hero repeats facts and lines up ten chips of equal weight | Partly resolved | The photo, second badge row and uppercase tag are gone. The header still shows six equal fact tiles, so pay does not stand out, and location repeats in the hiring-location note. |
| JOB-14 | Medium | Colour system: warm greys, hard-coded navies, and an orange that means three things | Resolved | Job pages now use the cool navy and blue palette through shared colour tokens. Orange is gone, featured and saved use blue, and amber only marks eligibility warnings. |
| JOB-15 | Medium | Trust signals use jargon and add alarm next to the CTA | Partly resolved | The trust badge is off the cards and the report box moved to the end of the page. The source label still says 'Direct ATS source', and cards show no positive verified-source mark. |
| JOB-16 | Medium | A fake grid-view toggle in the results header | Resolved | The fake grid-view icon is gone from the results header. |
| JOB-17 | Low | Loading skeletons do not match the pages they stand in for | Resolved | Both loading screens now mirror the real listing and job page layouts, and the shimmer stops when reduced motion is requested. |
| JOB-18 | Low | Emoji used as interface icons | Resolved | Emoji are gone from the job pages, apply card, toasts, filters and paywall. Line icons and simple illustrations replace them. |

### Member experience

The signed-in area has a sound skeleton: a grouped sidebar, a sticky top bar, a split-pane layout for tools, and two real AI features with well-structured output (Interview Prep and AI CV Review). It does not yet feel like a premium AI career workspace, and its worst problems are about trust. Every member sees invented alerts, including a job offer and an interview reminder. Most of the tools presented as AI are templates or keyword counters hard-coded for a frontend engineer. On phones, which most of the target audience uses, the AI tools cannot be reached at all. The dashboard and tracker show counts rather than progress or next steps, the free-plan upsell is a small amber pill, and company names are masked two different ways on the same page. Visually the area runs two separate styling systems, which causes dark-mode defects, page frames that change from page to page, and widespread metadata text at about 2.3:1 to 3.4:1 contrast (AA needs 4.5:1). File and line references are to HEAD 31c58f6, which matches the before screenshots, because the working tree is being edited in parallel.

| ID | Severity | Finding | Status | Notes |
| --- | --- | --- | --- | --- |
| MEM-01 | Critical | Alerts feed and bell badge show invented events to every member | Resolved | The invented alerts and the bell and sidebar counts are gone. Alerts now shows the member's real job alerts and says honestly that in-app notifications are not available yet. |
| MEM-02 | Critical | Tools presented as AI or ATS are scripts hard-coded for one frontend-engineer persona | Partly resolved | The mock interview now starts only after set-up, the fake voice control is gone, and the CV starts blank. Job Match still only knows tech skills, and 'AI Interview' is not AI-scored. |
| MEM-03 | Critical | On phones, the AI tools, Interview Prep and the dashboard have no navigation path | Resolved | Phones now get a member tab bar: Home opens the dashboard and a Tools sheet lists every career tool, including Interview Prep, which is also in the sidebar and a dashboard tools row. |
| MEM-04 | High | 'Download' and 'Download PDF' print the whole app instead of producing a document | Partly resolved | Printing now shows only the CV or letter, and Download sits outside the Edit/Preview switch. Download still opens the print dialog; there is no real PDF or Word file or format choice. |
| MEM-05 | High | CV data and scores are split across three places, and the real AI features are buried | Partly resolved | Interview Prep is now in the navigation, and Job Match reads the saved CV skills. CV review still lives in Profile with its own score; one shared career profile needs technical work. |
| MEM-06 | High | The dashboard is a welcome page with counts, not an AI career workspace | Partly resolved | Log out left the header, emoji are gone, recent applications are sorted and a tools row was added. There is still no next-steps card or pipeline summary, and featured roles can repeat recommended ones. |
| MEM-07 | High | The applications tracker is a static list with no stages, dates or next steps | Partly resolved | Offers are green, closed rows are readable, titles wrap and progress reads 'Step x of y'. Members still cannot change a status, add notes, log an outside application or see a next step. |
| MEM-08 | High | The free-plan upsell is a small amber pill, and company masking appears two different ways | Partly resolved | Free members get a blue 'Unlock apply links' button and a sidebar plan card, and the plan chip matches everywhere. The dashboard still hides employers two ways: blurred names and 'Hidden Company'. |
| MEM-09 | High | Muted text, chips and placeholders fail WCAG AA contrast throughout | Resolved | Secondary text, labels, placeholders and chips now use colours that pass the contrast minimum in light and dark mode, and the smallest text size is back to 12px. |
| MEM-10 | High | Dark mode breaks on the list pages: white status pills and invisible initials | Resolved | List pages now draw from shared light and dark colour tokens, status chips and company tiles are shared components, and no hard-coded dark colours remain. |
| MEM-11 | High | Form fields and controls lack accessible names and roles | Resolved | Tool fields have linked labels, the tone picker is a radio group, Edit/Preview is a proper toggle with Download outside it, scores are read aloud, and the delete confirmation has a label. |
| MEM-12 | Medium | Two visual systems and five page frames inside one shell | Partly resolved | Dashboard, applications, saved, alerts, profile and the tools now share one frame, header and palette. Billing still uses a narrower centred column, so its title still jumps sideways. |
| MEM-13 | Medium | Sidebar counts are unreliable and styled like unread notifications | Resolved | Duplicate applications are no longer added, so sidebar counts match the tracker, and totals now show as quiet grey numbers rather than notification-style blue pills. |
| MEM-14 | Medium | Mobile layouts hide tool controls and cut off key content | Partly resolved | The tool bar no longer slides under the top bar, application titles wrap and the profile card stacks. On phones the CV editor still stacks the full preview below the form. |
| MEM-15 | Medium | Tool pages have weak empty states, competing primary buttons and output that cannot be edited or reopened | Partly resolved | Each tool now has a clear empty state, one main button and a sticky preview. Cover letters still cannot be edited after generating, and saved drafts show only as a count. |
| MEM-16 | Medium | Account settings are scattered, billing is thin, and sign-out appears three times | Partly resolved | Settings are grouped and dates use month names. Email settings and deletion still sit on Billing, the two Log out buttons go different places, and receipts and the old support address need technical work. |
| MEM-17 | Medium | Emoji and text characters carry meaning in professional UI | Resolved | No emoji or text arrows remain in the member pages; greetings are text only, and statuses use an icon plus a word. |
| MEM-18 | Medium | Shell typography and accent colours do not match the approved RiveTalent identity | Resolved | The shell uses Plus Jakarta Sans and the navy, blue and mist palette with a separate navy scale. Orange is retired, and the Pro chip uses brand blue. |
| MEM-19 | Low | Saved jobs is a passive grid of public job cards | Open | Saved jobs now shares the member page frame and header, but it is still a grid of public job cards with no match score, sorting or quick actions like tailoring a CV. |
| MEM-20 | Low | Alerts page layout and alert settings need polish | Handed to the technical team | The invented feed, double unread markers and arbitrary icon colours are gone. Choosing alert frequency, pausing alerts and showing when one was last sent need server work. |

### Authentication, pricing and payments

Auth and monetisation work carefully under the hood: errors don't reveal which emails have accounts, honeypots replace CAPTCHA, Paystack edge cases are handled and the payment-return copy is honest. Visually and commercially, though, these flows undercut a premium AI brand. Three issues are critical. First, the light-mode auth headline is invisible because a global heading rule overrides text-white. Second, the pricing page tells signed-out visitors the Free plan is their 'Current Plan' and disables its sign-up button. Third, what each plan includes is described differently on the pricing page, register page, homepage and FAQ, and several of those claims are false against the server rules. The pricing page also relies on 'was' prices that were never charged and an open-ended orange 'limited-time' promo, while the plan cards are 11px low-contrast lists that never mention unlimited applications, employer names or the AI tools RiveTalent AI should be selling. Auth, recovery, paywall and payment-return screens all carry the full marketing chrome with duplicate logos and theme toggles, use at least four styling approaches, and give feedback through toasts and colour alone. Keep the structure (split auth layout, Day Pass entry tier, Paystack FAQ, honest return copy) and rebuild on one plan catalogue, one AuthLayout and Navy/Blue/Mist tokens that pass WCAG AA in both themes (code references are to HEAD 31c58f6).

| ID | Severity | Finding | Status | Notes |
| --- | --- | --- | --- | --- |
| AUP-01 | Critical | Auth brand-panel headline is invisible in light mode, and its spacing collapses | Resolved | The sign-in and sign-up panel headline is now white on solid navy in both themes, and the spacing between label, headline and text is restored. |
| AUP-02 | Critical | Pricing tells signed-out visitors the Free plan is their 'Current Plan', disabling its sign-up button; paid buttons send them to the wrong form | Partly resolved | Signed-out visitors no longer see 'Current plan' and can start free. Paid buttons still send them to log in without their chosen plan, and the unconfirmed-email block is only a brief error pop-up. |
| AUP-03 | Critical | Plan features contradict each other across pricing, register, homepage and FAQ, and several promises are false | Handed to the technical team | Pricing, sign-up, homepage, FAQ and nudges now agree with what each plan really unlocks. The welcome email still lists company profiles as free, which needs the technical team. |
| AUP-04 | High | 'Was' prices that were never charged and an endless 'limited-time' promo undermine trust; the annual savings claims contradict each other | Resolved | Fake 'was' prices, 'save 75%' chips and the endless promo banner are gone. Annual savings use one correct figure, and Pro carries the only 'Recommended' badge. |
| AUP-05 | High | Plans are hard to compare and undersell Pro: no 'unlimited applications', no employer names, no AI | Partly resolved | Pro now shows unlimited applications, employer names and the AI tools, and a side-by-side comparison table was added. Still four cards with long lists, no monthly/annual switch, and the table header doesn't stay visible. |
| AUP-06 | High | Pricing text is too small and too faint: 11px grey details, 10px chips, orange text | Resolved | Plan details are now 14px with readable contrast, small labels are at least 12px, excluded rows are legible, and orange text is gone. |
| AUP-07 | High | Paywall modal is emoji-led, has no accessible name, gives no feedback after a tap, and its copy doesn't fit the user | Partly resolved | Emoji are gone, the dialog is named and prices are correct. It still closes before payment starts, one tap starts checkout, signing in loses the job, and the Day Pass limit shows as an error. |
| AUP-08 | High | Auth and payment pages carry full marketing chrome: duplicate logos, two theme toggles, 'Log in' on the login page, and the app tab bar for signed-out users | Partly resolved | The tab bar, duplicate logo, theme switch and header sign-in buttons are gone from sign-in pages, and the post-payment page has no site menus. Sign-in pages still show the site menu and footer. |
| AUP-09 | High | Auth form feedback: errors only in toasts, colour-only password checklist, round checkboxes, buttons disabled by default, an unlabelled input | Partly resolved | The password checklist uses icons, every field is labelled, and sign-up and reset errors now stay on the page beside the button. Main buttons stay greyed out until fields are filled. |
| AUP-10 | High | Post-payment return page shows no status, amount, plan or reference, and uses an off-brand template | Partly resolved | The page now has a status badge, brand styling, a Paystack line and a support link, with no site menus. It still shows no payment reference, and keeps the doubtful 'confirmed only after verification' wording. |
| AUP-11 | Medium | Forgot and reset password look like a different, older product, and the 'email sent' copy over-promises | Partly resolved | Forgot and reset now match the new look, with honest wording, spam and Google tips, a live checklist and back links. Still missing: a resend timer, show/hide on confirm, and inline mismatch errors. |
| AUP-12 | Medium | On mobile and tablet, the recommended plan is buried and the disabled Free card comes first | Partly resolved | The Free card is no longer disabled for visitors and the loading layout matches. On phones Pro is still the third card far down the page, and tablets still split plans over two rows. |
| AUP-13 | Medium | Dark-mode pricing: the main button and badge fail contrast, and warm greys look muddy on navy | Resolved | In dark mode the buy buttons and Recommended badge are white on strong blue, greys are cool and readable, and sign-in form text keeps good contrast. |
| AUP-14 | Medium | Signed-in free users get the generic pricing page, and upgrade prompts elsewhere look and read differently every time | Open | Signed-in free users still get the generic pricing page, with no remaining applications, trial end date or reason they came. Upgrade prompts still vary in wording and style, including a red Day Pass error. |
| AUP-15 | Medium | Currency, billing and payment-trust details are missing where users decide; the ₦ sign renders in a fallback font | Partly resolved | Prices state Naira, Paystack methods are shown, numbers align and the ₦ sign now uses the brand font. Still nothing on whether VAT is included or how foreign cards are converted. |
| AUP-16 | Medium | Orange and amber accents and the amber 'AI' clash with the approved Navy/Blue/Mist identity | Resolved | Orange and amber are gone from sign-in panels, pricing and the dashboard chip; one shared logo with a blue 'AI' is used, and amber remains only for real warnings. |
| AUP-17 | Medium | Unverifiable stats and testimonial on the auth panels weaken trust | Resolved | The unsourced numbers, stock testimonial and unexplained 'verified remote' claim are removed; the panels now list three plain, true points. |

### Admin console

The admin console has solid operational foundations worth keeping: moderation views, typed-confirm deletion, a filterable audit log, broadcast test sends and copy that explains consequences. It still falls well short of a premium internal console, and several screens are actively unsafe. The worst problems are about trust, not styling. Settings shows device-local defaults and can overwrite production kill switches. The broadcast composer misstates its audience and sends a literal {{NAME}} under the RemoteJobs44 name. Failed loads render as ₦0, NaN% or 'almost 57 years ago' next to a health panel that is always green. The VC Boards Import button does nothing, and AI Discovery publishes model-generated listings live in one click. Visually, each page looks separately built, with 17 ungrouped nav items, a bug that highlights two items at once, a generic Shield mark, six container widths, div tables with no semantics or mobile layout, unlabeled overview KPIs, emoji used as icons, and 236 uses of 2.5:1 stone-400 text at 10-11px. The redesign should add a small admin kit (AdminPage shell, KPI tile, DataTable, semantic Badge, ConfirmDialog, Select/Field and a loading/empty/error/unknown data-state contract) styled in Navy #0F1E38, Blue #2563EB and Mist #EFF6FF with the Match Link mark and Plus Jakarta Sans. Code references are to commit 31c58f6 in /home/user/remotejobs44, because a parallel step was editing the working tree during the audit. Screenshots are in /tmp/claude-0/s/689215951099/scratchpad/shots/before_sliced/.

| ID | Severity | Finding | Status | Notes |
| --- | --- | --- | --- | --- |
| ADM-01 | Critical | Settings shows device-local defaults instead of live values, and Save can overwrite production kill switches | Partly resolved | Settings now load live values, block editing if loading fails, and no longer report a failed save as success. Maintenance mode and sign-ups are still plain checkboxes saved with everything else, with no confirmation. |
| ADM-02 | Critical | Broadcast composer misstates the audience of an irreversible mass email and sends a literal {{NAME}} under the old brand | Partly resolved | Sends containing {{NAME}} are blocked, templates are rebranded, and results show capping and opt-outs. The count is still an estimate, there's no type-to-confirm, the preview isn't the real email, and the footer says RemoteJobs44. |
| ADM-03 | Critical | Failed or missing data shows as real values: ₦0 revenue, NaN%, 'almost 57 years ago', always-green health | Partly resolved | Failures now show 'Unavailable' or an error with Retry instead of zeros, and dates, percentages and health checks are honest. Unknown subscription statuses still show red, and Paystack and email services aren't checked. |
| ADM-04 | Critical | VC Boards 'Import' button does nothing even though the copy says 'click Import to pull jobs now', and the page is missing from navigation | Resolved | The dead Import button is gone, the page honestly explains how to add boards through Sources or Bulk import, and VC boards now appears in the menu. |
| ADM-05 | High | AI Discovery publishes model-generated 'plausible' listings live in one click, with no provenance or review step | Partly resolved | Publishing needs a warning confirmation, and only rows that really saved are marked saved. There is still no review queue or drafts, and the disabled Run button gives no reason. |
| ADM-06 | High | Destructive and privileged actions rely on native confirm()/prompt(), look-alike icons and selects that apply as soon as they change | Resolved | All browser pop-ups are replaced by branded confirmations naming the change, including bulk plan changes and granting admin. Icon buttons have names, and Clear and Delete use different icons. |
| ADM-07 | High | Overview KPI tiles hide their labels until hover, so touch users never see them, and the fifth tile sits alone on its own row | Resolved | Every overview tile now shows its name at all times, the five tiles share one row on desktop, and MRR spans the full width on phones. |
| ADM-08 | High | Secondary text is 2.5:1 grey at 10-11px across the console, failing WCAG 1.4.3 and 1.4.11 | Partly resolved | Faint stone grey and 10-11px text are gone; text now meets contrast rules and starts at 12px. The amber 'featured' star and pale placeholder text are still too faint to see clearly. |
| ADM-09 | High | Admin 'tables' are div grids with no table semantics, sorting, density control or mobile layout | Partly resolved | Lists are real tables that keep actions visible on phones, and Star marks 'featured' everywhere. Still missing: sorting, a sticky header, density and status/source columns; flag reasons are hover-only; the audit log isn't a table. |
| ADM-10 | High | Sidebar has 17 ungrouped items, duplicate icons and two items active at once, and uses a generic Shield instead of the Match Link mark | Resolved | The menu is grouped, every item has its own icon, exactly one item is highlighted, the RiveTalent logo replaces the shield, and two-factor moved to the account area. |
| ADM-11 | Medium | Every page is framed differently: six container widths, eight heading styles, two grey families and nine hard-coded navies | Resolved | Every admin page now uses the same width, heading style, colour tokens and corner sizes; the hard-coded navies and mixed greys are gone. |
| ADM-12 | Medium | Badges have no consistent meaning, hiring stages all look the same, and emoji replace icons and logos | Partly resolved | Badges use one tone set, hiring stages differ, unknown statuses are neutral and raw values like past_due read as words. Plan badges on revenue pages are all the same blue. |
| ADM-13 | Medium | Dropdowns lose their arrow, label styles change from page to page, and disabled primary buttons give no reason | Partly resolved | Dropdowns now show their arrow and labels are consistent. AI Discovery's Run button is still disabled without a reason, Post Job errors still only pop up, and the description box is still small code-style text. |
| ADM-14 | Medium | Post Job goes live immediately with no preview or draft, and asks for an emoji as the company logo | Partly resolved | The emoji logo hint and star emoji are gone. Posting still goes live at once with no preview, draft or duplicate warning, the logo is still a typed letter, and salaries have no formatting. |
| ADM-15 | Medium | Revenue screens do not link to users, and money and dates are formatted several different ways | Partly resolved | Payments now admits search covers only loaded rows. Rows still don't link to users, search isn't server-side, and money and dates still vary (for example 'NGN2,999' and US-style dates with no time zone). |
| ADM-16 | Medium | Expandable audit rows and VC Board tiles are clickable divs, and the audit log shows raw system action keys | Partly resolved | Audit rows and VC board rows now open from the keyboard. The log still shows raw system names like 'job.flag', 'no email' instead of 'System', and times without a time zone. |
| ADM-17 | Medium | Analytics repeats the overview tiles and has no date range, trend or funnel | Open | Analytics still repeats the overview figures and has no date range, trend or funnel; only the unsourced claim and emoji were removed. Trend and funnel figures will also need new data from the technical team. |
| ADM-18 | Low | Bulk Import's platform reference list dominates the page with multicoloured cards and an overflowing URL pattern | Partly resolved | Platform cards are neutral, long patterns wrap, and the reference list now sits in a collapsed section under the import form. It is not searchable yet. |

### Accessibility, system states and the mobile app

I audited baseline commit 31c58f6, which is the state shown in the before screenshots. HEAD has since moved to a6a9bb9 with the parent's redesign commits; mobile/src is identical in both. The accessibility basics are in place: a real modal focus trap, a global :focus-visible ring, a skip link, 44px header and card controls, honest error-versus-empty copy on /jobs, and an app tab bar with correct tab semantics. Two problems undercut them on both platforms. In OS dark mode, the app's selected chips and neutral toasts render white on near-white (1.09:1). And secondary text is systemically low contrast: 325 light-mode text-stone-400 uses at about 2.5:1, and the app's fg4 at 2.39:1. System states fall below the premium bar: three different loaders, a /jobs skeleton that does not match the page, emoji-led error/404/toast UI, toasts that vanish after 2–4 seconds and are silent in the app, a reduced-motion reset that leaves spinners running, and an install banner that promises 'Works offline' with no service worker behind it. The Expo app is well built (primitives, skeletons, empty states, MatchRing, a foldable layout), but its screen-reader semantics are thin, its main Apply button is white on orange at 2.80:1, its tokens have drifted from the web, and its design reference still says RemoteJobs44. The rebrand is the moment to generate one token set for both platforms (Navy #0F1E38, Blue #2563EB, Mist #EFF6FF, plus an ink scale that never drops below 4.5:1), fix the shared primitives once (Field, Chip, Toast, StatePanel, Loader, match ring), and make the AI match score honest and visible as the Match Link signature.

| ID | Severity | Finding | Status | Notes |
| --- | --- | --- | --- | --- |
| A11-01 | Critical | App dark mode renders selected chips and neutral toasts white-on-white (1.09:1) | Resolved | Selected chips and neutral toasts in the app now use a paired dark-and-light colour set that stays readable in both themes, including the interview-prep level chips. |
| A11-02 | High | Secondary text across web and app sits at 2.4–2.6:1 | Resolved | Secondary and meta text now meets contrast on web and in the app, in both themes. Faint grey is kept for decorative icons only. |
| A11-03 | High | App's primary CTA, badges and saved state are orange (white on #f97316 is 2.80:1), and app tokens have drifted from web | Partly resolved | The app is orange-free with a readable blue Apply button, a shared logo and an archived old reference. Colours are still copied by hand between web and app, and the app keeps its old typefaces. |
| A11-04 | High | Screen-reader structure in the app is thin: nested pressables, no headings, unlabeled inputs | Resolved | The app now marks headings, names every field and search box, exposes Save as its own button, keeps focus inside dialogs and gives retry and filter controls proper roles. |
| A11-05 | High | AI tool forms have unassociated labels; login uses a fake-filled placeholder and a silently disabled submit | Partly resolved | AI tool forms and app sign-in now have properly linked labels and inline errors. Web login still shows a dotted password placeholder and a 'Log in' button that is disabled without saying why. |
| A11-06 | High | Toasts carry critical status but are unannounced in the app, time out, truncate and use emoji icons | Partly resolved | Toasts now use line icons, are announced, sit above the nav and pause on hover. Web errors still vanish after ten seconds, and two app screens show form errors as toasts. |
| A11-07 | High | Reduced motion is broken on web (loops keep running) and missing in the app | Resolved | With reduced motion on, web loops now stop and loaders show a still mark. The app reads the setting and stills its loaders, skeletons, card entrances, toasts and apply burst. |
| A11-08 | High | Install banner promises 'Works offline', but there is no service worker or offline state | Partly resolved | The false 'Works offline' promise is gone and the install banner is fixed. Neither the website nor the app tells people when they are offline or seeing saved results. |
| A11-09 | Medium | 404, error and global-error pages are off-brand, lead with emoji and offer little recovery | Partly resolved | 404 and error pages now share one branded screen with search, retry, support link and focus on the heading, and jobs retry keeps filters. The last-resort crash page is still always dark. |
| A11-10 | Medium | Three different loaders, and a /jobs skeleton that doesn't match the page | Resolved | One loader now draws the brand rings, is announced to screen readers and stays still with reduced motion, and the jobs skeleton is labelled. The app loader matches. |
| A11-11 | Medium | The AI match score, the product's core promise, is built but never shown, and is not really personal | Handed to the technical team | No screen shows a job match score, and the app's 'Top match' sort still uses a score based mostly on the job, not the person. A personal score needs a product decision and logic work. |
| A11-12 | Medium | Job card save control is nearly invisible, and the paywall mask is read out as a real company | Partly resolved | Save is now a 44px button named with the job title and its state, the hidden employer says 'Employer name with Pro', and Featured is a text label. The daily-limit button isn't marked disabled. |
| A11-13 | Medium | Web bottom nav relies on colour alone, appears on login and 404, and differs from the app's tabs | Partly resolved | The web tab bar marks the current tab, uses darker 12px labels and is hidden on sign-in screens. The marketing footer still sits under the login form, and web and app tabs still differ. |
| A11-14 | Medium | Auto-scrolling home content has no pause control, and its duplicated links are focusable | Resolved | The auto-scrolling wall, feed and flipping word are gone. The one remaining logo strip has a pause button, pauses on keyboard focus, and hides its duplicate copy. |
| A11-15 | Medium | 10–11px type and up to 8 uppercase pills per job card | Resolved | Web text has a 12px floor, cards show at most three sentence-case chips, and app tab labels and count badges are now 12px. |
| A11-16 | Medium | Text over photography drops to about 3.4:1 in the jobs and home heroes | Resolved | The jobs heroes no longer sit on photos, and where text does cross a photo (landing tools card and final banner) it sits on a strong Navy overlay. |
| A11-17 | Low | Emoji used as UI icons | Resolved | No emoji remain in the web or app interface; toasts, errors and categories use icons and the greetings are text only. |
| A11-18 | Low | Dashboard leads with 'Log out' and has weaker empty states than the app | Resolved | 'Log out' is gone from the dashboard header, which now offers the upgrade action, and the empty states have artwork with a full-size button. |
| A11-19 | Low | Small touch targets, a skipped heading level and faint input focus | Partly resolved | Small web buttons are 44px, footer headings no longer skip levels, and text fields now show a clear focus ring. Some app controls remain small. |

## Critical findings in detail

### BRD-01: Login brand-panel headline renders dark-on-dark and collides with its eyebrow

**Area:** Login page, left brand panel (app/login)

**Problem:** The busiest signed-in entry point shows an unreadable brand statement and an off-identity lockup. The cause is systemic: an element-level colour and margin rule in the Deep Ocean layer silently overrides Tailwind utilities on every .deep-ocean page, so other headings coloured with utilities are also at risk.

**Status:** Resolved. The login brand panel is now a navy panel with white headline text, the approved on-dark logo and no orange glow. The old style rule that darkened headings is gone.

### DSC-01: Scoped .btn classes leave the Pro upsell CTA unstyled on the company pages

**Area:** Companies directory and company hub (/companies, /companies/[slug]): buttons

**Problem:** A button only gets styled if the page happens to sit inside the right CSS scope. Two pages use the documented class names and get no button at all, so the one conversion action in the paywall block looks like a caption. Nothing in the build catches this, and any new page that copies the pattern will break the same way.

**Status:** Resolved. The company pages' 'View Pro plans' is now a proper styled button from the shared button set, and the old page-scoped button styles are deleted.

### LND-01: The 'AI' in RiveTalent AI is invisible: no AI CV review, interview prep or matching anywhere on the page

**Area:** Whole landing: value proposition (Hero, Differentiator, Capabilities, Pricing)

**Problem:** A visitor arriving at 'RiveTalent AI' sees a remote-job aggregator whose stated differentiator is 'check the location'. The product's strongest acquisition hook, a free AI CV score and free AI interview prep, is never offered. The brand name over-promises while the page under-sells. Matching and mock-interview scoring are deterministic heuristics (match/page.tsx:4-7, interview/page.tsx:4-6), so the page must claim 'AI' only where an LLM is actually used.

**Status:** Partly resolved. Career tools follow the hero, Interview Prep is labelled AI and plan cards state the daily AI limits. The AI CV review is still not offered as a tool on the landing page.

### LND-02: Social proof and key claims contradict the page's own honest copy, and none of it is verifiable

**Area:** Testimonials, Pricing headline, CTA band, LiveWall/LiveFeed, Featured, Categories

**Problem:** Nigerian job seekers are routinely targeted by fake-job and pay-to-apply scams, so trust is the conversion. The page alternates between legally hedged product copy and hype that the hedged copy disproves. Its proof (round numbers, uniform 5-star ratings, portrait crops, 'Live' badges that are always on) is the pattern sceptical visitors read as fabricated. 'Apply free' on a paywalled apply flow reads as bait.

**Status:** Partly resolved. Testimonials, round numbers, star ratings, 'Live' badges and 'Apply free' are gone, and the pricing headline is honest. The 'Latest roles' section still lists featured roles first, so it isn't strictly the newest.

### NAV-01: AI career tools are unreachable on mobile and missing from public navigation

**Area:** Navigation model: member sidebar, BottomNav, header, mobile dashboard

**Problem:** The product is being repositioned as RiveTalent AI, yet the AI tools have no home in the navigation. On a phone, a signed-in member has no path to CV Builder, Cover Letters or Job Match, and the code comment saying otherwise is wrong. That blocks core paid features for mobile members. Visitors never see the AI tools in the header. The entry points that do exist are buried in a content hub, with inconsistent names and routes: there are two interview products, and 'AI CV Review' opens Profile.

**Status:** Partly resolved. Career tools are now in the header, the phone Tools sheet, the dashboard and the footer. The two interview tools remain separate, and AI CV review still lives only on Profile, not with the tools.

### NAV-02: Paywalled Companies pages are dead ends with a CTA that renders as plain text

**Area:** Companies directory (/companies) and company page (/companies/[slug]), gated state

**Problem:** A visitor who follows 'Companies Hiring' gets no companies, no preview of what Pro unlocks, no other route onward (jobs, salary guide), and a CTA that doesn't look clickable. This is the Pro upsell on a monetised surface, and indexed or shared company URLs land on the same dead end. The broken CTA also shows a wider risk: shared class names silently do nothing outside the scoped CSS layers.

**Status:** Partly resolved. The locked page now has a real button, a 'Browse jobs' route and a blurred preview. It still lacks a breadcrumb, a company count and a list of Pro benefits, and is titled 'Employer directory'.

### NAV-03: Compare page shows broken data and marks our own advantages with a warning icon

**Area:** Board comparison detail (/compare/[slug])

**Problem:** A comparison page only works if readers trust it. Here one cell is visibly broken, the strengths/weaknesses card is semantically inverted, and the headline number is one the team has already judged inflated. These are search-acquisition pages, so many first-time visitors meet the brand through a broken or misleading table.

**Status:** Resolved. The broken cell and inflated number are gone, our column is highlighted, the shortcomings card is neutral and clearly about the competitor, and phones get stacked cards.

### JOB-01: Job descriptions print raw markdown and lose their bullets

**Area:** Job details: description ('About the role')

**Problem:** The description is the main content of the page that converts. Visible markdown syntax and lists without markers make every structured posting look broken and unfinished, at the exact moment the user decides whether to pay or apply. Long text without hierarchy is hard to scan, especially on mobile, and benefits and requirements appear twice.

**Status:** Partly resolved. Descriptions now show real headings, bullet points and links instead of raw markdown. Requirements and benefits still repeat when the description already lists them.

### MEM-01: Alerts feed and bell badge show invented events to every member

**Area:** Alerts page, top-bar bell, sidebar Alerts badge

**Problem:** Every signed-in member, paid or free, gets the same six invented events. They include a job offer with a reply deadline, an interview 'in 1 hour' and a move to the final round at companies the member never applied to. Three are unread, so the bell and sidebar show 3 on first login. On a recruitment product a false offer or interview reminder can cause real stress or prompt real action. Once members notice alerts contradicting their own tracker, they stop trusting every number in the workspace.

**Status:** Resolved. The invented alerts and the bell and sidebar counts are gone. Alerts now shows the member's real job alerts and says honestly that in-app notifications are not available yet.

### MEM-02: Tools presented as AI or ATS are scripts hard-coded for one frontend-engineer persona

**Area:** AI Interview, CV Builder, Cover Letters, Job Match

**Problem:** Four of the visible Tools are fixed templates or keyword counters, and all are tuned to a React engineer. A marketer, accountant or nurse gets a frontend mock interview, a match score that cannot recognise their skills, and a 94 'Excellent' score for a CV that is not theirs. Under an 'AI recruitment' brand this is misleading, and it blocks most of the African professional audience from getting value. A countdown that starts on its own with a red dot also looks like recording without consent. The two real AI features sit elsewhere, so the visible tools are the weakest.

**Status:** Partly resolved. The mock interview now starts only after set-up, the fake voice control is gone, and the CV starts blank. Job Match still only knows tech skills, and 'AI Interview' is not AI-scored.

### MEM-03: On phones, the AI tools, Interview Prep and the dashboard have no navigation path

**Area:** Mobile member shell (767px and below), bottom navigation, sidebar

**Problem:** RiveTalent AI is positioned around AI career tools and its audience is mostly on phones. Yet on a phone the only way to reach CV Builder, Cover Letters, AI Interview, Job Match or Interview Prep is to type the URL. The dashboard can only be reached through the logo, and the Home tab takes members out of the workspace. Interview Prep, one of only two real AI features, is missing from the member navigation at every screen width.

**Status:** Resolved. Phones now get a member tab bar: Home opens the dashboard and a Tools sheet lists every career tool, including Interview Prep, which is also in the sidebar and a dashboard tools row.

### AUP-01: Auth brand-panel headline is invisible in light mode, and its spacing collapses

**Area:** Login and register: left brand panel

**Problem:** The most persuasive line on both auth pages is unreadable in the default theme (fails WCAG 1.4.3 at about 1.1:1), and the panel's vertical rhythm collapses because the pill, headline and subhead touch. It is the first thing new and returning users see, and it looks broken.

**Status:** Resolved. The sign-in and sign-up panel headline is now white on solid navy in both themes, and the spacing between label, headline and text is restored.

### AUP-02: Pricing tells signed-out visitors the Free plan is their 'Current Plan', disabling its sign-up button; paid buttons send them to the wrong form

**Area:** Pricing page: Free card button and the signed-out purchase path

**Problem:** The page shows a false state and disables the main sign-up button on the monetisation page. New visitors cannot start free from the Free card, and anyone choosing a paid plan is sent to the wrong form, loses their plan, and then meets an unexplained email-verification wall.

**Status:** Partly resolved. Signed-out visitors no longer see 'Current plan' and can start free. Paid buttons still send them to log in without their chosen plan, and the unconfirmed-email block is only a brief error pop-up.

### AUP-03: Plan features contradict each other across pricing, register, homepage and FAQ, and several promises are false

**Area:** Plan copy across the pricing page, register panel, homepage teaser and FAQ

**Problem:** Four surfaces give four different accounts of what each plan includes, and several promises are false against the server rules. Users will sign up for free alerts they cannot create and buy a Day Pass expecting employer names they cannot see. That leads to refunds, chargebacks and 'scam' reviews, which a new brand cannot afford.

**Status:** Handed to the technical team. Pricing, sign-up, homepage, FAQ and nudges now agree with what each plan really unlocks. The welcome email still lists company profiles as free, which needs the technical team.

### ADM-01: Settings shows device-local defaults instead of live values, and Save can overwrite production kill switches

**Area:** Settings (/admin/settings)

**Problem:** An admin on a second browser, or after clearing storage, sees hard-coded defaults presented as live configuration. Saving any change pushes those defaults to production. That can silently turn maintenance mode off or reopen sign-ups another admin had closed. When saving fails, the UI still reports success. This screen holds the platform's kill switches, so the behaviour is both misleading and unsafe.

**Status:** Partly resolved. Settings now load live values, block editing if loading fails, and no longer report a failed save as success. Maintenance mode and sign-ups are still plain checkboxes saved with everything else, with no confirmation.

### ADM-02: Broadcast composer misstates the audience of an irreversible mass email and sends a literal {{NAME}} under the old brand

**Area:** Broadcasts (/admin/broadcasts)

**Problem:** A mass email cannot be recalled. The number the admin confirms ignores the confirmed-only filter, opt-outs and the 500 cap, and the result card hides the truncation. Choosing a template sends 'Hi {{NAME}},' to every recipient, signed by a brand that no longer exists. The preview does not show the real email, so none of this is visible before sending.

**Status:** Partly resolved. Sends containing {{NAME}} are blocked, templates are rebranded, and results show capping and opt-outs. The count is still an estimate, there's no type-to-confirm, the preview isn't the real email, and the footer says RemoteJobs44.

### ADM-03: Failed or missing data shows as real values: ₦0 revenue, NaN%, 'almost 57 years ago', always-green health

**Area:** Data states across Overview, Payments, Subscriptions, Analytics, Companies, Users

**Problem:** Admins make revenue and incident decisions from these screens. An outage looks the same as 'no customers', a missing timestamp becomes an impossible date, and the health panel is green no matter what. Admins cannot tell real zeros from failures.

**Status:** Partly resolved. Failures now show 'Unavailable' or an error with Retry instead of zeros, and dates, percentages and health checks are honest. Unknown subscription statuses still show red, and Paystack and email services aren't checked.

### ADM-04: VC Boards 'Import' button does nothing even though the copy says 'click Import to pull jobs now', and the page is missing from navigation

**Area:** VC Boards (/admin/vc-boards) and sidebar

**Problem:** A solid blue button that silently does nothing, next to copy promising that it works, undermines confidence in every other button in the console. Because the page is not in the navigation, most admins will never find it.

**Status:** Resolved. The dead Import button is gone, the page honestly explains how to add boards through Sources or Bulk import, and VC boards now appears in the menu.

### A11-01: App dark mode renders selected chips and neutral toasts white-on-white (1.09:1)

**Area:** Expo app: Chip, Toaster and filter chips in the dark theme

**Problem:** The 'inverse' surface is built from the text token fg1 with literal white text on top. That works in light mode, where fg1 is #0f172a. In dark mode fg1 flips to near-white, so selected filters and neutral toasts lose their text completely. Users cannot see which filter is active or read checkout status. This is a token-architecture bug, so any component that copies the pattern will repeat it.

**Status:** Resolved. Selected chips and neutral toasts in the app now use a paired dark-and-light colour set that stays readable in both themes, including the interview-prep level chips.

## Items for the technical team

These findings need work outside the visual redesign (APIs, data, email templates or configuration).

- **JOB-11** (medium): No AI or match signal anywhere in search or details. There is still no match score or 'why you match' panel. Only Interview Prep and CV review are AI on the web, so a match score needs a product decision and a matching service first.
- **LND-05** (high): Pricing CTAs throw away the plan the visitor chose. Paid plan buttons now go to the pricing page instead of a blank signup, but the chosen plan is still lost through signup and login. Carrying it through needs auth and checkout work.
- **BRD-02** (high): The approved Match Link lockup is not implemented; six different logo treatments ship. One shared logo now appears in the header, footer, member area, admin, sign-in pages and share card. Left for the technical team: the install manifest still uses an old navy, and emails type the name.
- **BRD-03** (high): The old RemoteJobs44 brand is still visible, including an 'RJ' monogram on every homepage job card. The 'RJ' tile and old section names are gone from the pages. Remaining: the Terms and Privacy text, the footer social links, search data, AI files and app identifiers still use RemoteJobs44.
- **AUP-03** (critical): Plan features contradict each other across pricing, register, homepage and FAQ, and several promises are false. Pricing, sign-up, homepage, FAQ and nudges now agree with what each plan really unlocks. The welcome email still lists company profiles as free, which needs the technical team.
- **NAV-06** (high): Two brand names across content, legal and metadata, with doubled title suffixes. Visible bylines and lockups now use RiveTalent AI. The legal pages still name RemoteJobs44 as the company, and page titles still double or show the old name; these need legal review and metadata changes.
- **NAV-07** (high): Hard-coded marketing numbers and product facts contradict each other. The '70,000+' and '5,000+' claims are gone from visible page copy and the FAQ now mentions the Android app. They remain in search descriptions and a welcome email, which the technical team owns.
- **MEM-20** (low): Alerts page layout and alert settings need polish. The invented feed, double unread markers and arbitrary icon colours are gone. Choosing alert frequency, pausing alerts and showing when one was last sent need server work.
- **A11-11** (medium): The AI match score, the product's core promise, is built but never shown, and is not really personal. No screen shows a job match score, and the app's 'Top match' sort still uses a score based mostly on the job, not the person. A personal score needs a product decision and logic work.

