# Agent guide

This repository builds **Pip**, a Manifest V3 Chrome extension that replaces the new tab with a pixel-art bird fed by answering tiny learning cards.

## Source of truth

- **[`docs/BUILD_PLAN.md`](docs/BUILD_PLAN.md)** is the working build plan. Its **Status and next up** section says where to pick up. The plan holds the vision, design pillars, architecture, the trait catalogue and the five stages with their deliverables. Read it before starting any task.
- [`docs/build-plan.pdf`](docs/build-plan.pdf) is the original plan as written by the user. Do not edit it; if the two ever disagree, flag it to the user.
- The **design pillars** override any stage brief. When a stage brief and a pillar conflict, the pillar wins.

## Tracking progress

- Work stage by stage, in order. Don't start a later stage's deliverables until the current stage's are done, unless the user asks.
- When a deliverable is complete (merged, tested, usable), tick its checkbox (`- [ ]` → `- [x]`) in `docs/BUILD_PLAN.md` in the same change that completes it.
- Tick a research item only once its findings are written up in `docs/research/stage-N.md` (with links).
- Never tick a "Stage N accepted by the user" box yourself; only the user accepts a stage. That box does not block the next stage: once a stage's deliverables are done, the next stage can start.
- Keep the **Status and next up** section at the top of `docs/BUILD_PLAN.md` current: what's done, what's next, user decisions, and known loose ends.
- Partially done work stays unticked. Note what remains in the PR or changelog instead.

## How to work (from the plan)

- Each stage starts with a short research note answering that stage's research questions, with links, before code.
- Propose departures from the plan in writing, with the reason, rather than drifting quietly. Don't rewrite plan text without the user's agreement.
- Keep the simulator and trait tests green; a change that breaks balance needs a note on why.
- End each stage with a build the user can install and a short plain-language changelog.
- Follow the card content rules in the plan's "Content guidelines" section for every card, whoever writes it.
