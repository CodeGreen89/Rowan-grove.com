# Google Ads measurement

Tag: AW-18639802404, from the site owner's Google Ads setup email. This is the base Google tag, not Google Tag Manager or Google Analytics.

Basic consent mode: defaults denied for all four consent types; no third-party script or measurement request before acceptance. Accept enables ad_storage and ad_user_data only; analytics_storage and ad_personalization stay denied. Personalisation and Google signals are disabled in config. Choice expires after 180 days. Footer Cookie settings allows withdrawal; withdrawal clears accessible _gcl_* cookies, updates consent, and reloads to unload the tag. Changes propagate to other open tabs via storage events. Without local storage the site remains usable and choices are only held on the current page.

Shared Hugo partials include the banner and assets on homepage, website offer and privacy page. Azure Static Web Apps CSP permits the documented Google Ads origins without adding unsafe-eval or wildcard script hosts.

## Before the first campaign

The base installation alone does not measure submitted enquiries or contact clicks as Google Ads conversions. Create conversion actions in Google Ads and obtain the real AW-ID/CONVERSION_LABEL destinations; none were provided by the setup email. Do not invent labels or count page visits as enquiries. Configure successful form submissions as leads, and WhatsApp/email/phone clicks as separate secondary contact-click actions. Do not send name, email, phone, message or business form fields to the tag. Verify consent and each event with Tag Assistant before using conversions for bidding. No campaigns, budgets or billing are changed by installing this tag.

References:
- https://developers.google.com/tag-platform/security/guides/consent
- https://developers.google.com/tag-platform/security/concepts/consent-mode
- https://developers.google.com/tag-platform/security/guides/csp

## Verification

Run `hugo --cleanDestinationDir --minify --noBuildLock`, then `node tests/google-ads-consent.cjs` with Playwright installed. If Playwright is outside the repository, set PLAYWRIGHT_MODULE to its package directory. The test serves public/ with the actual production CSP on an ephemeral localhost port.

Verified on 19 December 2026: 320/390/1280px layouts, equal Accept/Reject controls, no Google requests before acceptance or after rejection, choice persistence and expiry, withdrawal (including another open tab), removal of accessible Ads cookies, unavailable browser storage, and intercepted successful form submission with measurement rejected. Real Google script returned 200; measurement endpoints returned 200/204 without CSP violations. Real-script test uses a consenting local test browser; it does not submit a business enquiry or create an Ads campaign.
