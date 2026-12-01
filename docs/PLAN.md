# Plan: "SAP AI-Agent Journey" 3D explainer (built on Inkworks)

Status: DRAFT, awaiting approval. Nothing has been built yet.

## 1. Goal
A 3D, interactive, engineering-drawing-style explainer showing how a business request travels
through **Joule -> SAP BTP -> S/4HANA** via an AI agent, as a customer journey, with a view
of what happens inside each component. Outputs:
- Interactive page (primary asset)
- LinkedIn clips (1:1, 4:5, 16:9) + still carousel
- Technical write-up (markdown) with a TOGAF-style Mermaid view

## 2. Decisions already made
| Item | Decision |
|---|---|
| Flagship journey | AI-agent flow through Joule, BTP and S/4HANA |
| Channel | LinkedIn first; clip or carousel chosen per scenario |
| Visual style | Generic SAP: component names, no client-specific details |
| Repo | New repo under `monarch7977`, original Inkworks (MIT) credited in README/NOTICE |
| Use | Personal use, no standalone app/SaaS |
| Input-driven | The 3D scene is generated from an **input architecture** you provide, not hard-coded (see 4a) |

## 3. Proposed journey (to confirm in review)
Scenario: *a user asks Joule, in plain language, to find blocked sales orders and release one.*

| Stage | Component | What happens inside (cutaway) |
|---|---|---|
| 1. Ask | Joule (UI / copilot) | Intent captured, context and user identity attached |
| 2. Reason | Joule agent / orchestration on BTP | Intent -> skill selection -> plan; grounding on business context |
| 3. Authorise | BTP: Identity (IAS/XSUAA) + Destination | Token exchange, principal propagation |
| 4. Route | BTP: Integration Suite / API Management | Policy chain (auth, quota, transform), routing |
| 5. Execute | S/4HANA | OData/API call, business logic, authorisation checks, DB write |
| 6. Signal | Event Mesh | Business event published, subscribers notified |
| 7. Learn | Business Data Cloud | Event/data lands in data product for analytics |
| 8. Answer | Back to Joule | Result summarised in natural language |

Packets: request (one colour), identity/token (second), event (third), data (fourth).
Component names/flows will be checked by you before publishing; I will not invent product
capabilities, and will mark anything uncertain for your review.

## 4. Technical approach
1. **Fork structure**: copy Inkworks kit into a new repo; keep MIT LICENSE, add NOTICE crediting
   Moh4696/inkworks-skill and the upstream contributors.
2. **Journey driver**: reuse the single-driver model but map it to progress 0..1 (loopable),
   so stepping, scrubbing and slow motion stay exact.
3. **New kit module** `journey.js`: component blocks, pipes (curves), packets moving on pipes,
   openable cutaway per component, branch/merge support.
4. **Mechanism file** `sap-agent-journey.js`: geometry, stage timings, labels, phase text.
5. **Layouts**: `sheet` (explore) and `figure` (social). Add a vertical 4:5 / 1:1 framing.
6. **Export tooling**: extend `record.py` plans for 1:1, 4:5, 16:9 clips + captions; `shoot.py`
   for carousel stills (one per stage).
7. **Write-up**: `docs/sap-agent-journey.md` (architecture explanation per stage) +
   Mermaid Business/Data/Application/Technology views.
8. **Publish**: GitHub Pages for the interactive page; LinkedIn *draft* via Supergrow
   (no publishing without your explicit approval).

## 4a. Input-driven generation (added)
Instead of one hand-written mechanism, the journey is built from an architecture spec:
- **Spec format**: a small YAML/JSON schema: `components` (id, name, layer, internals[]),
  `flows` (from, to, type: request/identity/event/data, label, order), `stages` (journey steps).
- **Accepted inputs** (converted to the spec by a script, with a review step):
  1. The YAML/JSON spec directly (primary, most reliable)
  2. Mermaid diagrams, such as those from the architecture-diagram skill (BoM/TOGAF views)
  3. A markdown/table description, interpreted by me, then shown to you for confirmation
  4. **PDF, PowerPoint (.pptx) or Word (.docx) files**: I extract text, tables, slide
     notes and diagram shapes/images, then draft the spec. For diagrams that exist only as
     pictures I read them visually, so confidence is lower. Every draft spec is shown to you
     (components, flows, stages, plus a "low confidence / unclear" list) and nothing is
     generated until you confirm it.
- **Generator**: spec -> auto-layout of component blocks by layer (e.g. experience / agent /
  platform / core / data), pipes routed between them, packets per flow type, cutaways from
  `internals`, stage timings from `stages`.
- **Reuse**: the S/4HANA AI-agent journey becomes the first sample spec; any new architecture
  is a new spec file, no new 3D code.
- Ambiguous or missing items in the input are listed as questions, never guessed.
- Limits: scanned or low-resolution diagrams and very large decks may need you to point me to the relevant pages/slides.

## 5. Phases and checkpoints
| Phase | Deliverable | Your checkpoint |
|---|---|---|
| A | Repo set up, credits, CI green, original examples still run | Approve repo name/visibility |
| B | Static storyboard: stage list, component list, labels (markdown) | **Review SAP accuracy** |
| B2 | Spec schema + sample spec for the flagship journey | Approve schema |
| C | Journey layer + spec-driven generator, first 3 stages working | Look at screenshot |
| D | All 8 stages, cutaways, both layouts | Look at page |
| E | Clips + carousel stills exported | Approve visuals |
| F | Technical write-up + Mermaid views | Review text |
| G | Pages deploy + LinkedIn draft | Approve before anything is posted |

## 6. Risks
- Engine assumes cyclic closed-form motion; branching journey needs the new layer (moderate effort).
- SAP accuracy depends on your review at Phase B.
- GitHub login in this session is currently invalid (GH_TOKEN). Creating/pushing to
  `monarch7977` needs a valid token or you creating the empty repo; see Section 7.
- Fonts load from Google at runtime; I would vendor them so pages and recordings work offline.
- Clip recording needs Playwright + ffmpeg in the workspace (to be verified).

## 7. What I need from you to start
1. Approve this plan (or edits).
2. Repo name (suggest `sap-agent-journey`) and Public/Private.
3. Either create the empty repo under monarch7977 and give me a working token, or I
   prepare everything locally and you push.
4. Confirm the Section 3 scenario, or give me your preferred one.
5. Send a sample input architecture (PDF, PPT, Word, Mermaid, diagram or table) so I can test the generator against a real one.
