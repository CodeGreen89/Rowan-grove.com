# Google Ads measurement

Tag: AW-18639802404, from the site owner's Google Ads setup email. This is the base Google tag, not Google Tag Manager or Google Analytics.

Basic consent mode: defaults denied for all four consent types; no third-party script or measurement request before acceptance. Accept enables ad_storage and ad_user_data only; analytics_storage and ad_personalization stay denied. Personalisation and Google signals are disabled in config. Choice expires after 180 days. Footer Cookie settings allows withdrawal; withdrawal clears accessible _gcl_* cookies, updates consent, and reloads to unload the tag. Changes propagate to other open tabs via storage events. Without local storage the site remains usable and choices are only held on the current page.

Shared Hugo partials include the banner and assets on homepage, website offer and privacy page. Azure Static Web Apps CSP permits the documented Google Ads origins without adding unsafe-eval or wildcard script hosts.

## Enquiry measurement

The banner now covers successful form submissions and contact clicks. Older opt-ins for visits alone prompt for a new choice. Existing rejections remain in force.

After acceptance, the Google tag queue receives `generate_lead` only when the contact API confirms `sent: true` after Azure reports `Succeeded`. This confirms the send operation. Inbox delivery and lead quality require separate checks. Deploy the API and rebuilt `public/` together. A successful HTTP status alone is insufficient because the spam trap also returns 200.

WhatsApp, telephone and email links emit `contact_click` with a method and a service category. A click cannot confirm that a message was sent or a call connected. The scripts never add form values to events. Keep personal information out of campaign URLs.

After acceptance, links between the homepage, website package and enquiry form carry utm_source, utm_medium, utm_campaign, utm_id, utm_term, utm_content, gclid, gbraid and wbraid where present. This requires no separate attribution store. External links remain unchanged. Use `https://www.rowan-grove.com/websites/` for campaign landings or `https://www.rowan-grove.com/?service=websites#contact` for direct enquiries. Append campaign parameters before the fragment. The old `/contact` 301 drops the query string.

## Before using conversions for bidding

1. Obtain the conversion labels from Google Ads for the existing tag. Use the successful form action as the primary lead and separate secondary actions for contact clicks.
2. Enter only the label section after the slash in the corresponding `[params.ads]` fields in `hugo.toml` and rebuild. Empty labels disable the corresponding Ads conversion. The event queue alone does not configure Ads reporting.
3. Verify the destinations, consent choices and one event per action in Tag Assistant. Use a permitted test submission to check inbox delivery. Keep Google Analytics disabled unless separately configured with appropriate consent.

References:
- https://developers.google.com/tag-platform/security/guides/consent
- https://developers.google.com/tag-platform/security/concepts/consent-mode
- https://developers.google.com/tag-platform/security/guides/csp

## Verification

Run `hugo --cleanDestinationDir --minify --noBuildLock`, then `node --test tests/contact.cjs`, `node tests/seo.cjs` and `node tests/google-ads-consent.cjs` with Playwright installed. Set `SKIP_LIVE_GOOGLE=1` to skip the final external tag check. If Playwright is outside the repository, set PLAYWRIGHT_MODULE to its package directory. The test serves public/ with the actual production CSP on an ephemeral localhost port.

Verified on 19 December 2026: 320/390/1280px layouts, equal Accept/Reject controls, no Google requests before acceptance or after rejection, choice persistence and expiry, withdrawal (including another open tab), removal of accessible Ads cookies, unavailable browser storage, and intercepted successful form submission with measurement rejected. Real Google script returned 200; measurement endpoints returned 200/204 without CSP violations. Real-script test uses a consenting local test browser; it does not submit a business enquiry or create an Ads campaign.
