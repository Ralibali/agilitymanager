# Adtraction partners

## Verified on 2026-12-10

The AgilityManager channel is `2103592373` (`https://agilitymanager.se`).
Adtraction returned **approved** for these three programmes and successfully
generated the ordinary and dog-insurance deep links saved in
`src/content/affiliate-partners.json`.

| Partner | Programme ID | Text advert ID | Tracking host |
| --- | --- | --- | --- |
| Lassie | 1644319678 | 1644319682 | ion.lassie.co |
| Petson | 1911536954 | 1911536957 | on.petson.se |
| Sveland | 1962700513 | 1962700516 | in.sveland.se |

Programme IDs and advert IDs are different. The former Petson value
`1924607512` is an approved banner advert, not the programme ID; its prior link
was not established to be broken. The new text links are used because they do
not request a third-party impression image when the page loads.

## Content and attribution

- The insurance page shows Lassie, Petson, Svedea and Sveland alphabetically.
  Svedea remains a normal source link without compensation or an ad label.
- All compensated links carry an ad disclosure and `rel="sponsored noopener noreferrer"`.
- The September coverage and compensation-limit figures have been removed.
  The page supplies comparison questions and links to current provider terms;
  it does not rank insurance products or imply that particular activities or
  treatments are covered. Lassie's programme rules specifically restrict
  maximum-compensation and highest-Trustpilot claims.
- `epi=agilitymanager` identifies the site. `epi2` identifies a fixed placement:
  `footer`, `shared-course`, `blog-index`, `blog-article`, `competitions` or
  `insurance-comparison`. No person, account, dog or free-text data is included.
- `affiliate_click` in GA4 uses the existing statistics-consent gate. It reports
  only `partner_id`, `program_id` and `placement`. Ad links work without GA4.
- The same link validation is used by React and the insurance prerender through
  `src/lib/affiliatePolicy.mjs`. It checks approval, channel, known programme,
  matching text advert, tracking host, HTTPS and the deep-link brand domain.

## Next review

Seven physical FirstVet products are prepared in the typed
`src/content/affiliate-equipment.ts` catalogue. They remain explicitly disabled
because AgilityManager has not applied to that programme. See
`docs/firstvet-equipment-activation.md` for the application draft, planned article
placements and the steps needed before publishing any product links.

Approval is a verified snapshot, not an automatically refreshed account status.
Before changing partners, check the current channel-specific approval and
programme rules in Adtraction, then generate links for this exact channel. Update
the policy allowlist and manifest together when adding a programme. A pending,
rejected or paused manifest record is not rendered as an advert.

For insurance copy, review current provider information before adding numerical
benefits, prices, rankings or coverage assertions. Sources checked for the
current link destinations:

- https://www.lassie.co/hundforsakring
- https://www.petson.se/hundforsakring
- https://www.petson.se/villkor
- https://www.svedea.se/hundforsakring
- https://sveland.se/hundforsakring
- https://sveland.se/villkor
- EPI reference: https://help.adtraction.com/en/articles/1563109-get-started-with-epi

Regression coverage: `src/lib/affiliate.test.ts`, `src/lib/analytics.test.ts`,
and `e2e/insurance.e2e.ts`. Browser tests check sponsored destinations and
passive-request absence without clicking the real affiliate links.
