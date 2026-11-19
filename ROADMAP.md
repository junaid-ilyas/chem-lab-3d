# ChemLab 3D — Project Roadmap & Architecture Plan

Canonical repository: `D:\Desktop\V5`

This roadmap outlines the 6-phase evolution of ChemLab 3D from a single-page 4-experiment prototype into a modular, multi-page virtual chemistry platform with a dual-mode apparatus builder, AI Lab Copilot, constrained sandbox, and additional experiments.

---

## Phase 1 — Backend MVC & Client Feature Architecture *(Completed)*

Decoupled `server.ts` and `src/App.tsx` into modular backend MVC and lazy-loaded frontend experiment workspaces:
- **Backend (`server/`)**: `app.ts`, `routes/` (`aiRoutes`, `authRoutes`, `labRunRoutes`), `controllers/`, `services/` (`geminiEvaluationService`, `storeService`), `models/` (`authModels`, `labRunModels`, `titrationEvaluation`), and `middleware/` (`authMiddleware`, `rateLimit`).
- **Frontend (`src/`)**: Lazy-loaded experiment workspaces (`titration`, `salt`, `crystallization`, `distillation`) with dedicated custom hooks, shared shell/HUD components, and strict TypeScript split configs (`tsconfig.app.json`, `tsconfig.server.json`).
- **Scientific & UX Upgrades (Phase 0 & Phase 1)**:
  - Davies charge-balance titration solver at 25 °C with signed optical meniscus parallax and blind Unknown Challenge gating.
  - `Dil. H₂SO₄` wet reagent & 10 curated binary salt presets + canonical flame-color exam grading.
  - 4 recrystallization solutes (`CuSO₄·5H₂O`, `Benzoic Acid`, `KNO₃`, `Potassium Alum`) with mass-conserving thermal kinetics + Unknown Impure Sample exams (`CRYST-X1` to `CRYST-X3`).
  - Antoine + 3-suffix Margules VLE (EtOH–H₂O azeotrope ~78.15 °C), overhead vapor dew-point thermometry, and mole-weighted Rayleigh distillation with receiver cut conservation.
  - WebGL resource disposal, context-loss handling, CSV formula-injection sanitization, Vite 8/Rolldown vendor chunk splitting, automated cross-platform test discovery, and GitHub Actions CI.

---

## Phase 2 — Multi-Page Flow (Landing → Auth → Dashboard → Dedicated Lab Pages) *(Completed)*

Converted the top-tab workbench into a routed full-stack web application:
- **Client Routing (`react-router-dom`)**:
  - `/` — **Landing Page**: Project overview, experiment catalog preview, scientific model scope, and instant demo entry.
  - `/login` & `/register` — **Authentication**: Email/password HTTP-only session cookie auth with async `scrypt` hashing, rate limiting, and **Guest / Demo Mode**.
  - `/dashboard` — **Learner / Instructor Dashboard**: Saved lab runs, exam scores, formula-safe downloadable CSV/TXT archives, and quick-launch experiment cards.
  - `/labs/:experimentId` — **Dedicated Lab Pages** (`/labs/titration`, `/labs/salt`, `/labs/crystallization`, `/labs/distillation`).
- **Backend Persistence (`server/config/database.ts`, `server/models/`, `server/middleware/authMiddleware.ts`)**:
  - **MongoDB** (`mongodb` official Node driver) with `users`, `sessions`, and `lab_runs` collections (default DB `chemlab3d`), plus `MemoryLabStore` fallback when `MONGODB_URI` is unset/unreachable for local dev & guest mode.

---

## Phase 3 — Dual-Mode Interactive Apparatus Builder *(Completed)*

Upgraded `ApparatusCatalog.tsx` into a live 3D drag-and-drop & click-to-mount assembly system across all four labs:
- **Two Modes per Experiment**:
  - **`Pre-Assembled` (Default)**: Instant ready-to-run benchtop with all apparatus staged.
  - **`Build Rig` (Step-by-Step / Free Pick)**: Bench starts empty (base stand only); dragging or clicking items from the catalog snaps 3D meshes into sockets with dependency DAG prerequisite & reverse-unmount safety checks and cross-lab rig-readiness gating.
- **Auto-Assemble Next Step**: Guided button that animates the next missing piece into its slot.

---

## Phase 4 — Integrated AI Lab Copilot *(Next)*

Add a persistent, context-aware assistant backed by `POST /api/ai/copilot`:
- **Grounded Telemetry**: Sends a structured `LabTelemetrySnapshot` (step, `pH`, `Veq`, parallax alignment, condenser water state, staged apparatus, verification ledger) so explanations match actual simulation math.
- **Actionable Guidance**: Next-step suggestions, mistake diagnosis (e.g., wrong indicator for weak acid, boiling without chips), and clickable quick-fix suggestions.
- **Exam Guardrails**: Passes `hideAnswers: true` in Unknown Challenges so the copilot coaches technique without leaking hidden identities or molarities.

---

## Phase 5 — Constrained "Free-Will" Chemistry Sandbox (`/labs/sandbox`)

Provide open-ended experimentation without unbounded simulation overhead using a **slot-constrained, property-driven** design:
- **Fixed Benchtop Slots**: Up to 2–3 vessels (Beaker, Flask, Test Tube), 1 Burette/Dropper, 1 Heat/Stir plate, and optional pH/Temperature probes assembled with Phase 3's Apparatus Builder.
- **Curated Reagent Registry (~20–25 Reagents)**: Each reagent defines structured properties (`ions`, `pKa`/`Kb`, `strongness`, `molarity`, `color`, `boilingPointC`, `solubility`).
- **Composable Rules Engine**:
  1. Reuse the Davies charge-balance pH solver for mixed acids/bases and indicators.
  2. Evaluate cation/anion pairs against solubility, complexation, and gas-evolution rules (`CO₂↑`, `NH₃↑`, amphoteric hydroxides).
  3. Apply thermal/safety rules (boiling, evaporation, cooling crystallization, hazard warnings).
  4. Report unreactive combinations honestly as physical dilution/mixing.
- **Save & Analyze**: Persist custom setups to `/dashboard` and let the AI Copilot explain observed outcomes.

---

## Phase 6 — Additional Guided Experiments

Add new modular labs under `src/experiments/` and `/labs/:experimentId`:
- **05 Calorimetry & Enthalpy of Neutralization**
- **06 Redox Titration (`KMnO₄` / Starch–Iodine)** (dedicated stoichiometric redox lab for the existing `kmno4` and `starch` visual indicators)
- **07 Chemical Kinetics (Iodine Clock / Temperature Dependence)**
- **08 Beer–Lambert Spectrophotometry**
