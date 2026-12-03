# Coreletter presentation, 2026-12-03

## Acceptance criteria

- Ten Portuguese slides with speaker notes covering product definition, initial audience, community, personalized reading, architecture, Worker, moderation, comparison, quality, and implemented/simulated/future distinctions.
- Match the site's base light/dark color tokens from `frontend/src/styles.css`.
- Ground claims in main `42b049d`, without inventing production verification, individual authorship, real AI comparison or billing. Community submissions require administrative approval in this code reference.
- Save an editable presentation, render and inspect all ten slides, and provide a rehearsal plan.

## Presentation

[Open the editable deck in Spaces](https://chatgpt.com/space/page_aa3796c63ee0819189d914b73a438af5).

The owner can export a `.pptx` from the viewer before the event. Access uses the owner's current permissions. No public sharing configuration was changed.

### Standalone offline companion

Open `coreletter-presentation.html` directly in a browser. This single file needs no network, install, web server, CDN, font download or account. Send the file itself to teammates. Arrow keys and Page Up/Down navigate, Home/End jump to the beginning/end, and N toggles speaker notes. Buttons expose the same actions. The print command includes all ten slides and their notes. The offline file and the linked Spaces deck reflect the same release facts: administrative approval, Plus at R$ 9,90 and ABNT reference drafts requiring review. Code integration does not prove the presentation instance has deployed successfully.

Regenerate after editing copy with `node docs/presentation-2026-12-03/build-offline.mjs`. Validate locally with `node scripts/Test-OfflinePresentation.mjs` and an existing Playwright installation (`PLAYWRIGHT_MODULE_PATH` may point to its `index.mjs`). No dependency installation is required by the HTML itself.

`deck.json` contains all slide copy and speaker notes in Portuguese. `build-slides.mjs` adds ordinary content slides inside the connected Artifact Session. The cover is intentionally composed separately. This is source material, not a standalone app or an automatic publishing command. Recreate with the ten-slide order and the reference palette in the JSON, keeping the cover minimal.

## Rehearsal

Use a ten-minute rehearsal. Notes contain timing suggestions and code references. Speaking assignments must be agreed by the team and never used as evidence of implementation authorship.

1. Open this deck and confirm projector readability. Export the viewer's PowerPoint copy before losing connectivity.
2. Fix the exact demo version and check API readiness. Use fictitious reader/admin accounts prepared before the presentation.
3. Demonstrate interests and one story with working references and an already playable video. Do not wait for live video generation.
4. Submit a fictitious community link, inspect its pending status as the author, approve/reject as administrator, and show that only an approved publication appears publicly. Reporting and hiding remain available.
5. Open a previously completed Worker execution and explain source allowlisting, triage, grouping, and bounded video batches.
6. Explain a real authorization/quota test that the speaker understands. Avoid old test counts as current evidence.
7. Keep a locally recorded 90–120 second demo as a backup. This change does not supply or claim to have recorded that video.

If the live site fails, continue with the saved deck and explain the architecture and code. The deck does not contain screenshots, credentials, chat history, or private user records. It does not prove that every feature is deployed on the chosen demonstration instance.

## Review performed

All ten saved slides were rendered through Artifact Session, inspected individually at 1280×720 and reviewed in a montage. No text clipping or element overlap was observed. All slides have speaker notes. No application code changed and application tests were not rerun for this documentation delivery.

Known limits: no rehearsal on the physical projector, no authenticated live-site demonstration, and no PowerPoint export/import round-trip test. Facts describe code reference `42b049d`. The Spaces presentation was synchronized and saved (state version 7), all ten slides rendered again, and changed slides 7/8/10 visually inspected without clipping or overlap. Reference drafts require original-source checks and are not an automatic guarantee of full ABNT compliance.

The offline companion passed Edge headless checks for all ten slides at 1280/390px, keyboard navigation, boundaries, notes, button focus, print visibility, reduced-motion preference, no horizontal overflow, zero external requests and no runtime errors. Cover/closing screenshots were inspected. Print rendering was generated as local QA output, not a separately delivered PDF. Live-site behavior and actual projector output remain unverified by this check.
