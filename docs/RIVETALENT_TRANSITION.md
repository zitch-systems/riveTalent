# RiveTalent AI technical transition

Canonical web origin: https://www.rivetalent.com (Vercel already redirects the apex to www). Existing Supabase project gnyilmahiyddplsrrhoq is active in Gymflow and retains its project ref. No database migration or new project is needed.

This branch changes technical metadata, canonical URLs, sitemap/robots defaults, PWA/native display name, and email branding. It intentionally preserves the legacy email addresses, existing app bundle/package ID and deep link scheme, existing Vercel/GitHub project names, job ingestion endpoints, and existing payment callbacks until the external provider cutover is coordinated. UI layouts, CSS, images, fonts and logos are left for the design pass.

Before production cutover:
- Set Supabase Auth Site URL to https://www.rivetalent.com and allow exact required new callback/reset URLs based on the app routes; retain existing URLs and native schemes during transition. Verify OAuth provider callbacks and templates.
- Set Vercel NEXT_PUBLIC_APP_URL to https://www.rivetalent.com on production/preview as appropriate. Preserve Supabase URL/keys. Review alternate origin checks and environment-dependent callback construction.
- Verify new sender domain in email provider and create working support mailboxes before changing sender/reply-to addresses. Update Auth SMTP/templates and payment/webhook endpoints only after provider verification; preserve legacy webhook routes until confirmed.
- Confirm old-domain redirects preserve paths and query strings and do not redirect webhooks or legacy auth callbacks. The old www-to-apex rule remains during transition; do not create a new www-to-apex rule as Vercel redirects the new apex to www.
- Coordinate mobile API origin, universal links/app links and payment callbacks with the mobile release. Do not change bundle/package ID or native scheme blindly.
- Update social URLs only after new accounts exist. Remove inactive old accounts from public content; no invented handles.
- Review remaining old-brand display text, OG artwork, logos, icons, landing and member UI in the design pass. Audit legal business identity separately before replacing legal terms.
- Review build and functional flows (auth, payments, job ingestion, email and mobile) before merging/deploying. No production deployment is part of this branch.

## Brand asset update

The supplied Match Link brand sheet provides navy #0F1E38 and blue #2563EB. New web favicons, PWA icons, mail icon and mobile app/splash icons retain existing filenames; light/dark wordmarks and reusable SVG mark are under public/brand/. Web and native loader marks, authentication templates, social OG card, and app display names are updated. The native bundle identifier and URL scheme remain stable for compatibility. Claude should use these assets in the visual redesign. The new Resend sender domain is registered; DNS verification and working support mailboxes must precede switching sender/contact addresses.
