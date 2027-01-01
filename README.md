# ChemLab 3D

Interactive 3D virtual chemistry laboratory built with React, Three.js, Vite 8 (Rolldown), Express, and Node.js.

## Experiments & Apparatus Builder

All four experiments share a **Dual-Mode Live 3D Apparatus Builder** (`Pre-Assembled` vs. `Build Rig`) with drag-and-drop or click-to-mount 3D socket snapping, dependency DAG validation (prerequisite & reverse-unmount safety checks), Auto-Assemble Next Step, and cross-lab rig-readiness gating.

1. **01 Titration** — Acid-base neutralization (`0.100 M HCl` and `0.100 M CH₃COOH` with `0.100 M NaOH`) in Guided Practice and Unknown Challenge modes (`Sample A`, `Sample B`, `Sample C`). Powered by a 25 °C charge-balance equilibrium solver with Davies activity correction, 5 indicators (`Phenolphthalein`, `Bromothymol Blue`, `Methyl Orange`, plus educational redox-only visuals `Starch` and `KMnO₄`), signed optical meniscus parallax simulation, half-drop fractionation (`0.025 mL`), real-time `pH` and `dpH/dV` plotting, formula-safe CSV export, and AI-assisted evaluation (`/api/ai/evaluate-titration`).
2. **02 Salt Analysis** — Qualitative inorganic analysis on a 4-tube rack with **10 curated binary salt presets**, a distilled-water negative control, and Unknown Salt forensic exams (`SAMPLE-X01` to `SAMPLE-X05`). Supports interactive nichrome-wire flame spectroscopy, Bunsen air-vane control, dropwise/excess wet reagent tests (`NaOH`, `NH₄OH`, `Dil. HCl`, `Dil. H₂SO₄`, `BaCl₂`, `AgNO₃`), precipitate and gas-effervescence macro views, solubility matrix reference, and `.txt` forensic report export.
3. **03 Crystallization** — Recrystallization of **4 solutes** (`CuSO₄·5H₂O`, `Benzoic Acid`, `KNO₃`, and `Potassium Alum`) plus **Unknown Impure Sample** practical exams (`CRYST-X1` to `CRYST-X3`). Simulates mass-conserving thermal dissolution and boil-off, hot gravity filtration, slow-bench vs. ice-bath cooling, seed nucleation, Buchner vacuum filtration, 0 °C cold solvent washing, watch-glass weighing, melting-point purity verification, solubility curves, crystal morphology views, and `.txt` Certificate of Analysis export.
4. **04 Distillation** — Simple (`N = 1`) and Vigreux fractional (`N = 5`) distillation of 4 binary mixtures (`Acetone–Water`, `Methanol–Water`, `Ethanol–Water` with 3-suffix Margules azeotrope at ~78.15 °C, `Hexane–Toluene`) plus Unknown Blend challenges (`DIST-X1` to `DIST-X3`). Uses mole-weighted Rayleigh pot/receiver composition conservation, Antoine + Margules VLE with overhead vapor dew-point thermometry, condenser cooling-water & dry-boil interlocks, boiling chips, `Forerun`/`Heart`/`Tail` receiver cuts, refractive index (`n_D^20`), VLE phase curves, and formula-safe CSV/forensic report export.

## Zero-RAG Socratic Lab Copilot & Experiment Orchestrator

Every laboratory workbench connects to a context-aware Socratic Lab Copilot backed by deterministic diagnostics rather than external vector RAG:

- **Structured Live Telemetry (`LabTelemetrySnapshot`):** Captures active experiment parameters (dispensed volume, pH, viewing angle, flame state, cooling rate, vapor temperature, apparatus readiness) for real-time diagnosis.
- **Static Per-Lab Knowledge Cards (`server/knowledge/labKnowledgeCards.ts`):** Compact, curated chemistry references and safety checks injected deterministically into prompts.
- **Deterministic Bench Alerts (`server/services/copilotDiagnostics.ts`):** Pure rule checks flag parallax offset, missing apparatus, safety interlocks, and approach to equivalence points.
- **Natural-Language Experiment Orchestrator (`src/hooks/useCopilotOrchestrator.ts`):** Parses launch intents into structured workflow plans offering **Build Rig & Start** (animated step-by-step assembly) or **Just Start (Pre-Assembled)**.
- **Exam Safe Mode & Live Status:** Enforces answer-redaction and lockout rules during Unknown Challenge exams, exposes live Gemini readiness at `GET /api/ai/status` (displaying an `Online` badge only when configured and reachable), and falls back cleanly to deterministic Socratic guidance when offline.

## Authentication & Security

- **Dual `HttpOnly` JWT Cookies (`jose` HS256):** Issues a short-lived `chemlab_access` cookie (15m, `Path=/`) and a rotating `chemlab_refresh` cookie (7d sliding / 30d absolute family cap, `Path=/api/auth`) with single-role (`user`) identity.
- **Stateful Rotation & Reuse Detection:** Stores SHA-256 refresh token hashes in `refresh_tokens`; `POST /api/auth/refresh` rotates tokens on each refresh and revokes the entire token family if replay reuse is detected.
- **Password & Abuse Hardening:** Async `scrypt` (`N=32768, r=8, p=1`) password hashing with lazy rehashing, strong password policy (`10+ chars` with letter + digit/symbol, or `8–9 chars` with 3 of 4 classes) plus common-password denylist, constant-time login checks, and progressive per-account lockout.
- **CSRF & Cascading Deletion:** Double-submit CSRF cookie + Origin enforcement (`server/middleware/csrfMiddleware.ts`), strict security headers (`CSP`, `HSTS`, `Permissions-Policy`, `no-store`), single-flight frontend `401` auto-refresh in `apiClient.ts`, and cascading account deletion (`DELETE /api/auth/me`).

## Workspace UI

- **Landing Page (`/`):** Warm-stone (`#e8e2d4`) and matte-charcoal (`#141416`) editorial layout featuring an asymmetric studio-glassware hero and a 12-column Bento grid with **autonomous, staggered faux-UI demos** (Titration Kinetics, Flame Emission Spectroscopy, Optical Meniscus Reading, Socratic Lab Copilot, and Study & Exam Modes) that pause instantly for manual interaction and respect `prefers-reduced-motion`.
- **Auth (`/login`, `/register`):** Full-viewport 50/50 split layout pairing a bespoke dark-studio titration glassware photograph with a lifted warm-ivory rounded form, inline field validation, live password strength feedback, and guest entry.
- **Laboratory Workspace (`/dashboard`):** Dedicated left-sidebar console with **Overview** (summary metrics + 4 workbench launch cards), searchable/filterable **Run Archive** ledger with formatted key-value snapshot inspection (plus optional raw JSON toggle and certificate downloads), and **Saved Rigs** library.
- **Account Settings (`/account`):** Harmonized left-sidebar settings workspace split into **Profile**, **Security** (with show/hide toggles and live strength meter), and **Data & Privacy** (CSV archive export and confirmed account deletion modal).
- **Typography & Accessibility:** `Space Grotesk` display headings paired with `IBM Plex Sans` body/UI copy (`DM Mono` reserved for code blocks), WCAG AA (`>= 4.5:1`) contrast across light and dark surfaces, and keyboard/focus-visible support.

## Requirements

- Node.js `>= 20.19.0`
- npm (included with Node.js)

## Install and Run

```sh
npm install
npm run dev
```

The development server runs at `http://localhost:3000`. Routes include `/` (overview), `/login`, `/register`, `/dashboard`, `/account`, and `/labs/:experimentId` (`/labs/titration`, `/labs/salt`, `/labs/crystallization`, `/labs/distillation`).

Copy `.env.example` to `.env` to configure optional integrations:

- `GEMINI_API_KEY` & `GEMINI_MODEL` — enables Gemini AI evaluation in the Titration Evaluation Dossier and Lab Copilot (`.env.example` defaults to `gemini-2.5-flash`; falls back to deterministic grading and offline Socratic guidance when omitted).
- `MONGODB_URI` & `MONGODB_DB_NAME` — connects persistent `users`, `refresh_tokens`, `lab_runs`, and `saved_rigs` collections to MongoDB (defaults to `chemlab3d`, includes a DNS SRV fallback for restricted local resolvers, and falls back to `MemoryLabStore` when omitted or unreachable for local dev and Guest Mode).
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` — distinct HS256 signing secrets (min 32 bytes / 64 hex chars recommended). Optional in local dev/tests (ephemeral random secrets generated per process when unset).
- `COOKIE_SECURE` — optional override for the `Secure` attribute on HTTP-only cookies (defaults to `true` when `NODE_ENV=production` and `false` in local development).
- `APP_URL` — optional deployment base URL used for self-referential links and API endpoints.

## Build and Production

```sh
npm run build
npm start
```

Set `NODE_ENV=production` when starting the server to serve the built app from `dist`. For example, in PowerShell:

```powershell
$env:NODE_ENV = "production"
npm start
```

## Verification & Utility Scripts

- `npm run lint` — Strict TypeScript type-check across split client (`tsconfig.app.json`) and server (`tsconfig.server.json`) configs
- `npm test` — Cross-platform auto-discovery runner executing all `*.test.ts` unit & integration suites under `src/` and `server/` via Node's test runner + `tsx`
- `npm run build` — Production client bundle into `dist/` with Rolldown vendor chunk splitting (`vendor-three`, `vendor-three-core`, `vendor-react`, `vendor-motion`)
- `npm run clean` — Removes `dist/`

## Project Structure

```text
server.ts                             # Entry point (dotenv + Express bootstrap)
server/                               # Backend MVC + MongoDB persistence
  app.ts                              # Express app, DB init, security headers, rate limiting, CSRF, auth middleware, /api mount, Vite dev / dist SPA fallback
  app.test.ts                         # HTTP API integration tests (health, CSRF, JWT lifecycle/rotation/reuse, lockout, runs/IDOR, AI evaluation)
  config/database.ts                  # MongoDB connection (with DNS SRV fallback) & MemoryLabStore fallback
  knowledge/labKnowledgeCards.ts      # Static Zero-RAG per-lab chemistry knowledge cards
  middleware/                         # authMiddleware.ts, csrfMiddleware.ts, errorHandler.ts, rateLimit.ts, rateLimit.test.ts
  routes/                             # aiRoutes.ts, authRoutes.ts, labRunRoutes.ts, savedRigRoutes.ts
  controllers/                        # aiController.ts, authController.ts, labRunController.ts, savedRigController.ts
  services/                           # copilotDiagnostics.ts, copilotService.ts (+ .test.ts), geminiEvaluationService.ts, storeService.ts (+ .test.ts)
  models/
    authModels.ts                     # Zod schemas, strong password policy, async scrypt hashing, JWT helpers
    copilotModels.ts                  # Telemetry snapshot, bench alert, and workflow plan models
    labRunModels.ts                   # Lab run Zod schema & TypeScript record interface
    savedRigModels.ts                 # Saved Apparatus Rig Zod schema & TypeScript record interface
    titrationEvaluation.ts            # Request schema & deterministic evaluation fallback (+ .test.ts)

src/
  App.tsx                             # React Router shell (/, /login, /register, /dashboard, /account, /labs/:experimentId)
  main.tsx                            # React entry point
  index.css                           # Tailwind v4 theme (Space Grotesk, IBM Plex Sans, DM Mono), top-layer <dialog>
  constants/experiments.ts            # Shared experiment metadata & route catalog
  context/AuthContext.tsx             # Auth session provider, single-flight refresh, Guest Mode state
  hooks/                              # useApparatusBuilder.ts, useCopilotOrchestrator.ts (+ .test.ts), useDraggablePill.ts
  pages/                              # LandingPage.tsx, AuthPage.tsx, DashboardPage.tsx, AccountPage.tsx, LabWorkbenchPage.tsx
  experiments/                        # Lazy-loaded experiment modules & custom hooks
    titration/                        # useTitrationLab.ts, TitrationWorkspace.tsx
    salt/                             # useSaltAnalysisLab.ts, SaltWorkspace.tsx
    crystallization/                  # useCrystallizationLab.ts, CrystallizationWorkspace.tsx
    distillation/                     # useDistillationLab.ts, DistillationWorkspace.tsx
  components/                         # Shared shell (SiteNavbar, SiteFooter), modals, Copilot drawer, Apparatus Builder, 3D/HUD components
    salt/, crystallization/, distillation/
  services/                           # apiClient.ts, chemistry models, apparatus DAG, exports, audio, visibility, tests
  types/                              # lab.ts, salt.ts, crystallization.ts, distillation.ts

.github/workflows/ci.yml              # GitHub Actions CI (lint, test, build, audit)
tsconfig.app.json                     # Strict TypeScript config for browser client (src/)
tsconfig.server.json                  # Strict TypeScript config for Node backend (server/, server.ts, vite.config.ts)
public/assets/auth-lab-hero.jpg       # Bespoke studio titration glassware photography for Hero & Auth
public/assets/aistudio/               # Additional static image assets
ROADMAP.md                            # 6-phase architecture & feature roadmap
DEVELOPMENT_WORKFLOW.md               # Canonical repo & verification rules
```

## Titration pH Model

The titration simulation calculates pH from charge balance and acid/base equilibrium for monoprotic HCl or acetic acid titrated with NaOH. It reports pH as hydrogen-ion activity and uses the Davies equation to estimate monovalent-ion activity coefficients:

```text
pH = -log10(a_H+)
I = 0.5 * sum(c_i * z_i^2)
log10(gamma) = -0.509 * (sqrt(I) / (1 + sqrt(I)) - 0.3 * I)
```

The current model assumes 25 °C, `Kw = 1.0e-14`, an acetic-acid `Ka = 1.75e-5`, and an activity coefficient of 1 for neutral acetic acid. It solves charge balance and iterates the ionic strength with the activity coefficient. It rejects ionic strengths above `0.5 mol/L`, outside the intended range of this approximation.

For HCl, charge balance is `[H+] + [Na+] = [OH-] + [Cl-]`. For acetic acid, the model also applies `Ka = a_H+ * a_Ac- / [HAc]` and acid mass balance `[HAc] + [Ac-] = C_acid,total`. Water uses `Kw = a_H+ * a_OH-`. The model solves these relationships numerically and uses the resulting hydrogen-ion activity for pH.

Useful reference outputs from the current model at 25 °C:

| System | Titrant added | Model pH |
| --- | ---: | ---: |
| 25.00 mL 0.100 M HCl + 0.100 M NaOH | 0.00 mL | 1.107 |
| Same HCl titration | 24.90 mL | 3.784 |
| Same HCl titration | 25.00 mL | 7.000 |
| Same HCl titration | 25.10 mL | 10.215 |
| 25.00 mL 0.100 M acetic acid + 0.100 M NaOH | 0.00 mL | 2.881 |
| Same acetic acid titration | 12.50 mL | 4.684 |
| Same acetic acid titration | 25.00 mL | 8.643 |

These are software reference points for regression tests, not independently measured validation results.

This is a theoretical educational model, not a calibrated pH meter or an experimentally validated accuracy claim. The Davies correction improves on ideal-concentration calculations at moderate dilution, but does not model temperature changes, electrode calibration and junction potentials, or uncertainty in prepared solutions and delivered volumes. The reference tests check implementation values for this model; they do not establish experimental accuracy. Practical accuracy claims require comparison with calibrated experimental measurements.
