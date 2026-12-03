# Plus price and concise plan cards

## Acceptance criteria

- The shared plan catalog exposes Plus at R$ 9,90/month with its existing 60-comparison quota.
- The active plans page formats the API price as BRL and shows “Tudo o que está incluso no Free +” followed only by the larger quota and all visual themes.
- Free and Plus keep aligned card boundaries and bottom status/actions at desktop widths, with a single column on narrow screens.
- The academic simulation disclosure and unavailable-payment message remain explicit. No payment provider or checkout is enabled.

## Changes

`PlanCatalog` remains the single price source for `/api/plans` and administrative plan estimates. No real subscription flow exists. The routed component is `frontend/src/app/plans.ts`, imported by `frontend/src/main.ts`. The unused historical `components/plans.ts` is outside this change.

The hypothetical cost model still permits the lower price: maximum variable cost R$ 5,30, margin approximately 46,5% against a minimum 25%, minimum price R$ 7,07. Fixed cost R$ 800 divided by R$ 4,60 contribution requires 174 Plus members. These estimates do not imply customers or actual revenue. `docs/RENTABILIDADE.md` contains the updated examples. The pre-existing pure-rule tests with R$ 19,90 fixtures intentionally retain their independent example inputs.

## Validation

- RED: the new catalog test failed with expected R$ 9,90 versus actual R$ 19,90.
- GREEN: all 29 profitability/catalog tests passed after the catalog change, with no skipped tests.
- Frontend build and browser review are pending coordination because concurrent validation exhausted available RAM. The attempted dependency installation was interrupted to free resources.

Before delivery, build the Angular app and inspect `/planos` at desktop/mobile widths. Check the API-provided R$ 9,90, concise Plus benefits, equal desktop card boundaries and bottom alignment, single-column mobile behavior, and the no-billing disclosures for visitor/Free/Plus states. This document does not claim production or browser verification.
