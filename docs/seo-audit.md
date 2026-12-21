# Rowan Grove IT SEO review, 21 December 2026

The live site was checked with HTTP GET requests. The changes below were verified in the local Hugo build. No deployment or Search Console changes were made.

## Search baseline

The supplied 28-day figures show 4 clicks from 78 impressions, down from 5 clicks from 131 impressions. CTR rose from 3.8% to 5.1% and average position moved from 6.7 to 8. The website package had four impressions and no clicks. This sample is too small to judge the snippet or attribute the sitewide decline to one page. GSC Wizard reported an inactive subscription, so the 21 excluded URLs could not be matched individually.

## Crawl and changes

| Area | Live finding | Local result |
| --- | --- | --- |
| Sitemap and robots | The sitemap listed four URLs including `/posts/`, which returned 404. Robots allowed crawling and linked the correct sitemap. | Hugo excludes the unused starter section. Only `/`, `/websites/` and `/privacy/` remain. All three returned 200 live. Robots unchanged. |
| Redirects and errors | All 14 configured legacy paths returned 301. Both `/contact` and `/contact/` redirect to `/#contact`. HTTP and apex variants tested for `/websites/` redirect to HTTPS www. | Preserved routes, checked destination anchors and retained the error page’s noindex. The reported GSC 404 may be a different URL. |
| Canonicals | The slashless website URL, index.html variant and campaign URLs can serve 200. | Consistent absolute canonicals and clean sitemap URLs. All three pages have unique titles and descriptions, one H1 and ordered headings. |
| Website service | Two homepage links in the same card. The service page repeated general business markup. | Five links across navigation, hero and service cards. Other IT services are sections on the homepage. The package now describes coverage, cost, maintenance and the steps to enquire. Shared Organization and WebSite markup plus Service, Offer and BreadcrumbList on the package. |
| Portfolio | The [Squeeze³ menu](https://www.squeezesqueezesqueeze.co.uk/menu/) credits Rowan Grove IT Ltd. | Verified the menu’s ingredient list, serving size and [North Lane Green destination](https://www.squeezesqueezesqueeze.co.uk/products/freshly-pressed-juices/#product-north-lane-green). Other IT testimonials remain attributed to their original work. No unverified site credits or results added. |
| Enquiries | Only the base Google Ads tag was configured. A spam trap also returns 200. | Only a confirmed Azure send triggers a consented lead. Phone, email and WhatsApp clicks are separate. See [measurement setup](google-ads-measurement.md) for labels and campaign URLs. |

## Verification

The strict minified Hugo build, API syntax check, mocked send test, SEO test and consent suite passed. The live Google tag loaded under the production CSP. Form and contact actions were intercepted. No email or WhatsApp message was sent. Generated JSON-LD was parsed and checked against the [Schema.org vocabulary](https://schema.org/version/latest/schemaorg-current-https.jsonld) for recognised types, property domains and ranges.

Local Chromium checked all three pages at 320, 375, 390, 760, 768, 900, 1024, 1280 and 1440 pixels. No horizontal overflow or initial layout shift was observed. Axe detected undersized testimonial controls before the change and no violations in the selected WCAG A/AA checks at 320, 390 and 1280 afterwards. Automated checks do not establish full accessibility compliance.

| Decoded page resources, advertising rejected | Before | After |
| --- | ---: | ---: |
| Website package | 41,041 B | 35,288 B |
| Homepage, mobile | 60,698 B | 56,768 B |
| Homepage, desktop | 60,698 B | 63,062 B |
| Privacy | 23,817 B | 26,129 B |

Removing unused package styles and the redundant mobile logo request offset the added measurement script on the priority pages. These are local resource sizes. Real-user LCP, INP and CLS remain unverified.

## After deployment

1. Release the API and built site together. Verify live responses and the [sitemap](https://www.rowan-grove.com/sitemap.xml). Resubmit it in Search Console. Inspect the homepage and website package, check Google’s canonical and request recrawling of both.
2. Check the exact excluded URLs, particularly the unidentified 404. Fix any broken internal source. Redirect a retired URL only if a close replacement exists. Leave intentional redirects, duplicates and the noindex error page excluded. Do not request indexing for `/contact`.
3. Use the [Rich Results Test](https://search.google.com/test/rich-results) for live breadcrumbs. Confirm conversion labels and verify a permitted test enquiry end to end. Use the canonical package URL for campaigns because the old contact redirect drops query parameters.
4. Compare the next complete 28 days for `/websites/` against the supplied baseline. Review UK non-brand queries, York and North Yorkshire terms, impressions, clicks and confirmed enquiries. Check field performance when data is available. Prioritise another client-approved example with a public work sample and evidence for any results claimed.
