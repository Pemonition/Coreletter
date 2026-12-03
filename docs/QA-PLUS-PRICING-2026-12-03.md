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
- Angular production build passed using the existing shared dependencies, without reinstalling packages.
- `scripts/Test-PlanCards.mjs` passed in Edge headless against the built app with a fictional API for visitor/Free/Plus at 1280, 390 and 320px. It checked R$ 9,90, concise benefits, no-billing disclosure, current-plan/visitor actions, equal desktop card boundaries and bottom alignment, mobile stacking and no document overflow. Desktop/mobile screenshots were inspected.
- No application runtime errors occurred in that browser fixture.

The browser used synthetic data and does not verify production, real accounts, or live billing. The desktop/mobile screenshots are local ignored artifacts under `artifacts/plan-cards-qa`.
