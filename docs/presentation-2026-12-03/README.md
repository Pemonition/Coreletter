# Coreletter presentation, 2026-12-03

## Acceptance criteria

- Ten Portuguese slides with speaker notes covering product definition, initial audience, community, personalized reading, architecture, Worker, moderation, comparison, quality, and implemented/simulated/future distinctions.
- Match the site's base light/dark color tokens from `frontend/src/styles.css`.
- Ground claims in main `cb9e3ef`, without inventing production verification, individual authorship, real AI comparison, billing, or prior approval of every post.
- Save an editable presentation, render and inspect all ten slides, and provide a rehearsal plan.

## Presentation

[Open the editable deck in Spaces](https://chatgpt.com/space/page_aa3796c63ee0819189d914b73a438af5).

The owner can export a `.pptx` from the viewer before the event. Access uses the owner's current permissions. No public sharing configuration was changed.

`deck.json` contains all slide copy and speaker notes in Portuguese. `build-slides.mjs` adds ordinary content slides inside the connected Artifact Session. The cover is intentionally composed separately. This is source material, not a standalone app or an automatic publishing command. Recreate with the ten-slide order and the reference palette in the JSON, keeping the cover minimal.

## Rehearsal

Use a ten-minute rehearsal. Notes contain timing suggestions and code references. Speaking assignments must be agreed by the team and never used as evidence of implementation authorship.

1. Open this deck and confirm projector readability. Export the viewer's PowerPoint copy before losing connectivity.
2. Fix the exact demo version and check API readiness. Use fictitious reader/admin accounts prepared before the presentation.
3. Demonstrate interests and one story with working references and an already playable video. Do not wait for live video generation.
4. Demonstrate reporting and hiding a fictitious community post. The reference version does not include mandatory pre-publication approval.
5. Open a previously completed Worker execution and explain source allowlisting, triage, grouping, and bounded video batches.
6. Explain a real authorization/quota test that the speaker understands. Avoid old test counts as current evidence.
7. Keep a locally recorded 90–120 second demo as a backup. This change does not supply or claim to have recorded that video.

If the live site fails, continue with the saved deck and explain the architecture and code. The deck does not contain screenshots, credentials, chat history, or private user records. It does not prove that every feature is deployed on the chosen demonstration instance.

## Review performed

All ten saved slides were rendered through Artifact Session, inspected individually at 1280×720 and reviewed in a montage. No text clipping or element overlap was observed. All slides have speaker notes. No application code changed and application tests were not rerun for this documentation delivery.

Known limits: no rehearsal on the physical projector, no authenticated live-site demonstration, and no PowerPoint export/import round-trip test. Facts describe the referenced code; reconcile this material after any new moderation or security delivery.
