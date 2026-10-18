# Comprehensive Audit: Acid-Base Titration Simulation Platform

**Date:** October 16, 2026  
**Audited Subsystems:** Three.js WebGL Engine, Chemical Kinetics Engine, UI & Meniscus Optics, Pedagogical Workflow  
**Analyte / Titrant Pair:** $25.00\text{ mL } 0.100\text{ M HCl} + 0.100\text{ M NaOH}$  

---

## 1. Executive Summary
The laboratory platform delivers a high-fidelity, interactive, and pedagogically rigorous acid-base titration simulation. Combining custom Three.js WebGL rendering (PBR materials, dual-pass borosilicate glass shells, and physical fluid volumes) with an analytical equilibrium engine ($\text{HCl} + \text{NaOH}$), the system bridges the gap between theoretical calculations and practical bench technique.

The simulation accurately reproduces quantitative laboratory concepts—including burette parallax avoidance, meniscus tangent reading, dynamic droplet kinetics, magnetic stir bar hydrodynamics, and pH-dependent phenolphthalein ionization transitions.

---

## 2. Pros (Current Strengths)

### 2.1 Physical Glassware & Apparatus Fidelity
- **Proportional Retort Geometry:** Heavy cast-iron retort base ($3.8 \times 2.6\text{ units}$) securely seats the Erlenmeyer flask without overhang in solid black cast iron.
- **Accurate Spatial Clearances:** Vertical support rod ($x = -2.25$) maintains a generous $>0.75\text{ unit}$ air clearance from the flask's conical walls, linked via an authentic swivel bosshead, thumbscrew, and rubber-coated 3-prong extension clamp.
- **Dual-Pass Transmission Glass:** Utilizing independent back-shell (`renderOrder: 1`) and front-shell (`renderOrder: 4`) passes prevents WebGL depth culling, ensuring internal fluids, meniscus discs, and the submerged magnetic stir bar remain 100% visible from all camera angles.
- **Physical Fluid Modeling:** The aqueous solution volume dynamically scales its conical frustum geometry as titrant is added, realistically matching the tapered interior contour of a 250 mL Erlenmeyer flask.

### 2.2 Analytical Chemistry & Indicator Kinetics
- **Thermodynamic pH Engine:** Real-time equilibrium calculations ($K_w = 1.0 \times 10^{-14}$) accurately reproduce the steep sigmoidal titration curve at $V_{\text{eq}} = 25.00\text{ mL}$.
- **Physiochemical Phenolphthalein Kinetics:**
  - **Sub-equivalence ($\text{pH} < 8.2$):** Light aqueous water tint (`#DFEFF9`).
  - **True Endpoint ($\text{pH } 8.2 - 8.6$):** Faint, delicate blush pink (`#f472b6`).
  - **Overshot ($\text{pH } 8.6 - 10.0+$):** Vibrant fuchsia to intense magenta (`#db2777`).
- **Dynamic Surface Kinetics:** Physical teardrop droplets fall from the capillary jet tip, triggering expanding surface wave ripples and audio feedback upon contact with the solution.

### 2.3 Dedicated Meniscus Sight Inspection
- **Square Magnifier Viewfinder:** The 1:1 aspect ratio zoom box with moving millimeter ticks accurately replicates how analytical chemists read burettes at eye level.
- **Meniscus Tangent Sightline:** The dashed orange reference line aligns with the bottom of the concave surface tension dip, training students to avoid parallax error.
- **Dynamic Projection Anchor:** A compact 3D-to-2D tracking reticle on the burette anchors perspective connector lines to the magnifier box.
- **Centered Burette Orientation:** The glass tube and liquid column run directly down the vertical center of the magnifier chamber.

### 2.4 Interactive Protocol & Evaluation Dossier
- **Guided 4-Step Methodology:** Structured navigation guiding students through apparatus preparation, initial reading, titration execution, and stoichiometric calculation.
- **AI / Deterministic Evaluation Dossier:** Audits dispensed volume against theoretical $V_{\text{eq}}$, flags premature or overshot endpoints, and evaluates procedural integrity.

---

## 3. Cons (Current Limitations)

### 3.1 Manual Parallax Error Training
- **Fixed Eye-Level Viewfinder:** The zoom box automatically displays an ideal orthogonal eye-level view. In physical labs, student errors frequently arise from viewing from above (reading too low) or below (reading too high). The simulator does not currently test whether the student can adjust their eye level to eliminate parallax.

### 3.2 Limited Analyte & Indicator Versatility
- **Single Experiment Focus:** The setup is currently focused on strong acid / strong base ($\text{HCl} / \text{NaOH}$) with phenolphthalein. Weak acid titrations ($\text{CH}_3\text{COOH}$ with buffer regions and half-equivalence $pK_a$ points) or alternate indicators (Methyl Orange, Bromothymol Blue) are not yet configurable in the UI.

### 3.3 Direct Stopcock Manipulation
- **Button-Driven Flow:** Flow modes (`CLOSED`, `DROPWISE`, `STREAM`) and volume increments (`+0.1`, `+1.0`, `+5.0 mL`) are triggered via UI buttons. While smooth, students cannot directly click and rotate the 3D stopcock handle with mouse drag or touch gestures to control flow rate analogously.

---

## 4. Prioritized Recommendations & Roadmap

### Phase 1: High-Leverage Bench Enhancements (Immediate)
1. **Transient Dropwise Color Bursts:** ✅ *Implemented* — Dynamic radial pink plumes render at the impact site, swirling and dissipating with magnetic stirring speed and proximity to equivalence.
2. **Burette Half-Drop Technique:** ✅ *Implemented* — "Hang Half-Drop (0.025 mL)" generates a physical micro-droplet suspended on the capillary jet tip, with "Touch-Off to Flask" transfer and commendation tracking.
3. **Direct Click-to-Rotate Stopcock:** ✅ *Implemented* — Attached Three.js raycasting and pointer listeners directly to the PTFE valve handle and invisible collider hitbox, enabling direct canvas clicks to cycle modes (Closed 0°, Dropwise 36°, Stream 90°) and vertical drag throttling, complete with emissive highlight, cursor change, and a floating technical HUD tooltip.
4. **Spatial HUD Optimization & Collapsible Viewport Elements:** ✅ *Implemented* — Relocated live Titration Curve from the bottom of the sidebar to the top-right viewport HUD to guarantee zero-scroll visibility during titration. Repositioned Meniscus Zoom Box to top-left to align with the burette column, implemented dynamic expand/shrink modes ($224\text{px}$ analytical square $\leftrightarrow$ compact reading pill), and updated adaptive SVG perspective lines.

### Phase 2: Advanced Chemical Systems (Medium-Term)
1. **Multi-Acid System & Weak Acid Equilibrium:** ✅ *Implemented* — Analytical equilibrium support for both Strong Acid ($\text{HCl}$) and Weak Carboxylic Acid ($\text{CH}_3\text{COOH}$, $K_a = 1.75 \times 10^{-5}$). Interactive sidebar system selector, quadratic buffer region calculations, half-equivalence inflection marker ($12.50\text{ mL at pH } 4.76$), basic equivalence point ($25.00\text{ mL at pH } 8.73$), and tailored stoichiometric dossier evaluation.
2. **Indicator Selection Tray & Indicator Transition Error Dynamics:** ✅ *Implemented* — Interactive reagent dropper tray for laboratory indicators (Phenolphthalein, Bromothymol Blue, Methyl Orange) with Henderson-Hasselbalch indicator ionization kinetics, real-time 3D fluid and burst plume shading, dynamic transition interval overlays on the Titration Curve HUD to demonstrate endpoint mismatch error, and analytical diagnostic evaluation in the evaluation dossier.
3. **Parallax Simulator & Eye-Level Alignment Training:** ✅ *Implemented* — Interactive viewing angle tilt in the Magnifier Zoom Box ($\pm 5.0^\circ$) to visually demonstrate parallax error against front and rear graduation marks, with dual-plane optical splitting, apparent volume calculation, and alignment reticle.
4. **Deionized Water Wash Bottle:** ⏸️ *Deprioritized* — Evaluated and pruned in PM review; physical wall-rinsing adds micro-interaction friction without advancing core analytical learning outcomes.

### Phase 3: Quantitative Practical Examination & Advanced Instrumentation (Completed)
1. **Unknown Sample Practical Exam ("The Unknown Challenge"):** ✅ *Implemented* — Practical quantitative examination where analyte molarity is hidden under simplified laboratory naming (**Sample A**, **Sample B**, **Sample C**). Theoretical graph projection is obscured, and students calculate unknown concentration from experimental titre volume and submit to an automated Class A statistical grading terminal.
2. **Digital Benchtop pH Meter & Potentiometric First Derivative Curve ($dpH/dV$):** ✅ *Implemented* — Physical 3D benchtop digital pH meter unit on the laboratory table with live-updating backlit LCD display ($0.01\text{ pH}$ precision, ATC $25.0^\circ\text{C}$, calibration indicator, and membrane keypad), borosilicate glass combination pH electrode immersed in the analyte solution, shielded BNC coaxial cable, and dual HUD curve mode plotting the mathematical first derivative ($dpH/dV$) inflection peak.
3. **Lab Notebook CSV Data Export & Formatted Certification Dossier:** ✅ *Implemented* — Interactive `LabNotebookModal` with complete time-series data table, central difference first derivatives, one-click raw CSV dataset download (`downloadTitrationCsv`), clipboard TSV copying for Excel/Sheets, and formal printable Certificate of Volumetric Analysis.

### Phase 4: Self-Directed Apparatus Builder & Snap-to-Fit Error Correction Mode (Planned)
1. **Interactive Glassware & Hardware Staging:**
   - Once core experimental chemistry procedures are validated, students assemble the physical workstation from scratch.
   - Select and drag equipment from the 3D model catalog: Retort Stand Base, Stainless Rod, Cast-Iron Bosshead & Clamp, Class A 50 mL Burette, 250 mL Erlenmeyer Flask, and Magnetic Stirring Plate.
2. **Placement & Clearance Validation:**
   - Real-time bounding box and axis alignment checking (e.g. verifying burette is clamped vertically, tip clearance is within 1.5–3.0 cm above the flask mouth, and flask is centered on the stir plate).
3. **"Auto-Align / Fix Alignment" Mode (Snap-to-Fit Error Correction):**
   - An intelligent error-correction assistant mode that identifies misaligned, offset, or improperly distanced components (e.g. flask placed too far to the right, burette clamped at improper height).
   - Shows interactive visual correction cues (spatial distance offset $\Delta x, \Delta y, \Delta z$) and provides a one-click "Fix Alignment & Snap-to-Fit" trigger that smoothly animates and locks all apparatus components into the safe, certified operating geometry.

---

## 5. Development Progress Log: Issues Encountered & Engineering Resolutions

### 5.1 Issue: Flask Base Embedded Inside Stand Plate
- **Observed Behavior:** The lower rim of the Erlenmeyer flask was sinking into and clipping through the top of the retort stand base, creating an unphysical visual intersection.
- **Root Cause:** The stand base used an extruded shape rotated by $90^\circ$ whose bevel offsets elevated the upper boundary to $y = 0.210$, while `flaskGroup` was anchored at $y = 0.180$ with local bottom vertices at $y = 0.020 - 0.030$. Consequently, the flask bottom was submerged up to $0.030\text{ units}$ beneath the base plate surface.
- **Resolution:**
  - Standardized the stand base geometry to a clean BoxGeometry with its top surface strictly at $y = 0.170$ (resting on 4 rubber feet spanning $y \in [0.00, 0.03]$).
  - Re-anchored the flask outer lathe geometry so its exterior base profile starts strictly at local $y = 0.000$.
  - Positioned `flaskGroup` at $y = 0.170$, ensuring the flask sits 100% flush on top of the black base with zero clipping.
  - Re-calibrated the fluid frustum ($y = 0.035 + h/2$), liquid surface ($y = 0.035 + h$), submerged stir bar ($y = 0.080$), and droplet impact detector ($y = 0.170 + 0.035 + h$).

---

### 5.2 Issue: Harsh Specular Glare & Highlight Washout at Default Angles
- **Observed Behavior:** From the default front-facing camera angle, the scene appeared overly harsh and washed out. Intense specular reflections on the glassware front face obscured the liquid body and hid the newly implemented localized pink droplet plumes.
- **Root Cause:**
  - The key directional light had an aggressive intensity ($1.80$) positioned directly forward at $z = 6.20$, projecting straight into the front face of the flask and bouncing directly into the camera lens ($z = 7.80$).
  - Renderer exposure was elevated at $1.15$, clipping highlight dynamic range.
  - The glassware front material had an opacity of $0.30$ and a maximum clearcoat of $1.00$ with $0.02$ roughness, acting as a milky, glaring mirror.
- **Resolution:**
  - Repositioned the key light to an elevated $45^\circ$ side-angle at `(4.5, 7.5, 3.0)` and reduced intensity from $1.80$ to $1.05$, directing specular reflections away from the default front view.
  - Balanced exposure to $0.98$ and reduced ambient hemisphere light to $0.52$.
  - Added a rear rim light at `(-1.2, 6.2, -4.5)` (intensity $0.70$) that cleanly outlines the borosilicate glass contours and fluid levels without frontal glare.
  - Refined the front glass material to high-clarity borosilicate (`opacity: 0.16`, `clearcoat: 0.50`, `roughness: 0.02`, `ior: 1.48`), completely eliminating milky washout and allowing internal fluids and bursts to pop vibrantly.

---

### 5.3 Issue: Unwanted White Patch on Base Plate
- **Observed Behavior:** A white rectangular contrast tile appeared on top of the base beneath the flask, breaking the requested pure black aesthetic.
- **Root Cause:** A porcelain titration contrast plate was introduced during base re-leveling.
- **Resolution:**
  - Removed the `ceramicTileMesh`, `ceramicTileGeo`, and `ceramicTileMat` entirely.
  - Re-anchored `flaskBaseY` directly to `baseTopY = 0.170`.
  - Maintained the entire retort base as an authentic, solid dark cast-iron slab with a pitch-black table underneath (`color: 0x000000`).

---

### 5.4 Issue: Instantaneous Color Shift vs. Realistic Mixing Kinetics
- **Observed Behavior:** Adding titrant caused the entire bulk solution to change color uniformly across the flask, failing to simulate real laboratory fluid kinetics.
- **Root Cause:** Color evaluation updated the entire solution material based purely on global thermodynamic pH.
- **Resolution:**
  - Implemented **Transient Localized Alkaline Pink Plumes** (Roadmap Phase 1.1).
  - Created a pooled system of localized surface meshes with a high-resolution radial phenolphthalein gradient (`#db2777` core transitioning to `#ec4899` and feathered edges).
  - When an $\text{NaOH}$ droplet strikes the acidic liquid before equivalence ($\text{pH} < 8.2$), a localized pink flash blossoms at the impact coordinates.
  - **With Magnetic Stirrer ON:** The plume swirls along the vortex lines, expands, and neutralizes with a lifespan that increases progressively as the titration nears $V_{\text{eq}} = 25.00\text{ mL}$.
  - **With Stirrer OFF:** The localized alkaline burst lingers on the surface, clearly demonstrating diffusion limitations and the necessity of continuous stirring.

---

### 5.5 Issue: Stand Base Undersized & Vertical Rod Merging with Flask
- **Observed Behavior:** The retort stand base was smaller than the flask's footprint, and the vertical steel rod merged into the conical glass body.
- **Root Cause:** The base dimensions ($2.5 \times 1.45$) were insufficient for a 250 mL flask (diameter $1.84$), and the vertical rod was positioned at $x = -1.0$ (less than $0.1$ units from the flask wall).
- **Resolution:**
  - Enlarged the heavy cast-iron base to a wide laboratory footprint of $3.8 \times 2.6\text{ units}$, fully supporting the flask with ample margin on all sides.
  - Shifted the mounting collar and vertical stainless-steel rod to $x = -2.25$, establishing $>0.75\text{ units}$ of visible air clearance from the flask wall.
  - Extended the horizontal clamp arm to $1.62\text{ units}$ to bridge securely from the spaced rod to the burette at $x = -0.55$.
  - Re-centered the Three.js camera and orbit control targets to maintain visual framing of the widened apparatus.

---

### 5.6 Issue: Magnifier Zoom Box Shape & Color Inconsistencies
- **Observed Behavior:** The burette meniscus zoom box was rectangular, the fluid indicator had an inconsistent shade, and an unnecessary text badge was cluttering the optical chamber.
- **Root Cause:** Aspect ratio was set to $200 \times 240\text{ px}$, liquid styling used legacy blue colors, and a static "Meniscus Sight · 5x" header overlay was present.
- **Resolution:**
  - Rebuilt the zoom box as a strict 1:1 square viewport (`aspect-square` across all breakpoints).
  - Centered the burette cylinder horizontally within the viewport.
  - Applied the lighter water blue `#DFEFF9` consistently across both the liquid body and the concave meniscus cap.
  - Removed the cluttering header badge, leaving a clean, distraction-free meniscus reading sightline.

---

### 5.7 Feature: Burette Half-Drop Technique (Micro-Drop Fractionation)
- **Observed Need:** Standard full droplets ($\approx 0.05\text{ mL}$) near the equivalence point ($24.80 - 25.20\text{ mL}$) often cause students to jump directly past the stoichiometric inflection point into deep overshot magenta ($\text{pH} > 9$). In physical bench practice, chemists crack the stopcock to hang a $0.025\text{ mL}$ micro-droplet on the tip and touch it off against the flask wall to hit the exact faint blush pink endpoint.
- **Implementation & Physics Integration:**
  - **"Hang Half-Drop (0.025 mL)" Control:** Dispenses fractional titrant from the burette column and displays a dedicated physical `hangingDropMesh` clinging to the capillary nozzle tip at $(-0.55, 1.395, 0)$.
  - **Surface Tension Simulation:** The suspended micro-droplet exhibits a subtle periodic surface-tension quiver animation while clinging to the tip.
  - **Stopcock Key Partial Turn:** The PTFE valve handle rotates to an authentic partial crack angle ($22.5^\circ$) when hanging a half-drop.
  - **"Touch-Off to Flask" Action:** Clicking the animated action button detaches the suspended droplet, launching a physical droplet trajectory downward into the flask solution that triggers impact ripples and a localized alkaline pink plume.
  - **Evaluation Dossier Commendation:** The analytical evaluation dossier records `usedHalfDropTechnique` and awards a dedicated commendation banner for mastering micro-drop fractionation.

---

### 5.8 Feature: Direct 3D Click-and-Drag Stopcock Manipulation
- **Observed Need:** Previously, controlling the burette flow mode required glancing down and clicking 2D UI buttons in the bottom control strip. In a real laboratory, chemists keep their eyes locked on the dripping jet tip and Erlenmeyer swirl vortex while their hand directly grasps and manipulates the PTFE valve key.
- **Implementation & Physics Integration:**
  - **Raycasting & Spatial Hitbox:** Embedded a generous cylindrical hitbox (`0.55 × 0.40 × 0.40`) around the stopcock key and glass barrel assembly, ensuring responsive interaction even under varying camera angles and on touch devices.
  - **Dynamic Hover Affordance:** Hovering over the valve switches the cursor to `pointer`, applies a warm amber emissive highlight (`0x662200`) to the rotating PTFE wings, and projects an interactive floating HUD badge showing:
    - Current flow state (`CLOSED`, `DROPWISE`, `STREAM`).
    - Interaction guidance (*"Click to cycle · Drag to throttle"*).
  - **Dual Interaction Modes:**
    - **Single-Click / Tap:** Instantly cycles flow state in sequence: `CLOSED (0°)` $\rightarrow$ `DROPWISE (36°)` $\rightarrow$ `STREAM (90°)` $\rightarrow$ `CLOSED (0°)`.
    - **Vertical Dragging:** Clicking and dragging vertically temporarily freezes camera orbit controls and allows continuous throttling between CLOSED, DROPWISE, and STREAM.
  - **Acoustic & UI Synchronization:** Direct stopcock manipulation triggers authentic acoustic valve clicks and is bidirectional with the bottom control strip buttons.

---

### 5.9 Feature: Multi-Acid System & Weak Acid Buffer Equilibrium (CH3COOH vs HCl)
- **Observed Need:** Educational acid-base platforms frequently oversimplify titrations by only implementing strong acid / strong base ($\text{HCl} + \text{NaOH}$) scenarios. In undergraduate curricula, the single most critical learning outcome is understanding the difference between strong acids and weak acids—specifically how conjugate base hydrolysis causes weak acid equivalence to occur in the basic region ($\text{pH } 8.73$), and how the buffer plateau exhibits half-equivalence inflection where $\text{pH} = \text{p}K_a$.
- **Implementation & Chemical Thermodynamics:**
  - **Interactive Analyte Selector:** Created an interactive system switcher in the sidebar allowing instant toggling between:
    - **$0.100\text{ M HCl}$ (Strong Acid):** Full dissociation ($\alpha = 1.0$), initial $\text{pH } 1.00$, steep cliff transition, stoichiometric neutral equivalence at $\text{pH } 7.00$.
    - **$0.100\text{ M CH}_3\text{COOH}$ (Weak Carboxylic Acid):** $K_a = 1.75 \times 10^{-5}$, $\text{p}K_a = 4.76$.
  - **Rigorous Equilibrium Engine:**
    - **Initial State:** Solves quadratic weak-acid dissociation $[H^+]^2 + K_a[H^+] - K_a C_a = 0$ yielding initial $\text{pH } 2.88$ (in sharp contrast to $\text{HCl}$ at $\text{pH } 1.00$).
    - **Buffer Region ($0 < V_{\text{NaOH}} < 25.00\text{ mL}$):** Solves exact quadratic buffer equilibrium $[H^+]^2 + (C_A + K_a)[H^+] - K_a C_{HA} = 0$, accurately modeling the resistance to $\text{pH}$ change across the buffer plateau.
    - **Half-Equivalence Milestone:** At $V_b = 12.50\text{ mL}$, $[\text{HA}] = [\text{A}^-]$, exactly yielding $\text{pH} = \text{p}K_a = 4.76$.
    - **Basic Equivalence Point:** At $V_{\text{eq}} = 25.00\text{ mL}$, complete neutralization leaves an acetate solution ($0.050\text{ M } \text{CH}_3\text{COO}^-$). Acetate ion base hydrolysis ($K_b = K_w / K_a = 5.71 \times 10^{-10}$) drives the solution to $\text{pH } 8.73$.
    - **Post-Equivalence:** Excess strong base $[OH^-]$ takes over identical to standard alkali curves.
  - **Dynamic Cartesian Graph Overlay:**
    - Switching acid systems dynamically recalculates and animates both the reference theoretical curve and the student's real-time trace.
    - For $\text{CH}_3\text{COOH}$, renders a dedicated dashed purple guideline at $12.50\text{ mL}$ annotated with $\frac{1}{2}V_{\text{eq}} (\text{p}K_a = 4.76)$ and updates the equivalence marker to $V_{\text{eq}} = 25.0\text{ mL (pH 8.73)}$.
  - **Evaluation Dossier Customization:**
    - Automatically updates analyte stoichiometry: $\text{CH}_3\text{COOH (aq)} + \text{NaOH (aq)} \rightarrow \text{CH}_3\text{COONa (aq)} + \text{H}_2\text{O (l)}$.
    - Explains why phenolphthalein (color transition range $8.2 - 10.0$) is the ideal indicator for acetic acid because its transition window envelops $\text{pH } 8.73$.

---

### 5.10 Spatial Restructuring: Viewport HUD Titration Curve & Shrinkable/Expandable Left Zoom Box
- **Problem Encountered:**
  - **Hidden Titration Curve:** The live Cartesian graph was pinned to the bottom of the right-hand protocol sidebar. Because the sidebar housed step instructions, acid selectors, the state ledger, and indicator status cards, the graph was frequently pushed below the fold on standard displays ($< 900\text{px}$ vertical height), forcing students to constantly scroll to observe the titration curve and pH derivative inflection.
  - **Cross-Viewport Sightline Clutter:** The Meniscus Zoom Box was fixed in the top-right corner of the 3D canvas, forcing the dashed perspective projection lines to traverse the entire canvas from the physical burette on the left ($x = -0.55$) to the right, visually intersecting the retort stand clamps and upper tube.
- **Engineering Resolution & Implementation:**
  1. **Top-Right Viewport HUD Curve:** Relocated `TitrationChart` to the top-right overlay of the 3D canvas (`top-4 right-4 sm:right-6 md:right-8`). Styled as a laboratory glass card (`bg-[#f5f2e9]/95 backdrop-blur-md shadow-2xl`) featuring real-time pH badges, acid system notation, theoretical vs. student traces, and an integrated minimize/maximize toggle.
  2. **Top-Left Meniscus Alignment:** Moved `MeniscusZoomBox` to the top-left quadrant (`top-4 left-4 sm:left-6`), placing it directly adjacent to the 3D burette column.
  3. **Shrinkable / Expandable Zoom Architecture:**
     - **Expanded State:** Full $224\text{px}$ square 10X magnified chamber displaying the concave water meniscus dip, moving millimeter graduation ticks, center sightline, and numeric volume badge, along with a top header minimize toggle.
     - **Compact / Shrunk State:** Sleek technical pill badge (`ZOOM: [Vol] mL`) with magnifying icon and quick-expand button, allowing students to reclaim full canvas real estate whenever desired.
  4. **Reversible Adaptive SVG Perspective Projection:** Re-engineered the SVG line mapping equations (`line1Start`, `line1End`, `line2Start`, `line2End`) to dynamically calculate departure edges based on relative horizontal coordinate offsets (`cardRight < vfLeft`), preventing line inversion and crossing artifacts.
  5. **Zero-Scroll Sidebar:** Removing the chart from the right-hand sidebar freed up vertical space entirely; all protocol instructions, acid selectors, verification ledger items, and indicator cards now fit comfortably within any standard viewport without vertical scrolling.
  6. **Left-Aligned Chamber Glass Tube:** Shifted the 10X magnified glass cylinder from the center to the left portion of the zoom chamber (`justify-start pl-3 sm:pl-4`). This reserves the right portion of the chamber for the dashed tangent sightline and numeric readout label, preventing label occlusion and providing maximum legibility for the millimeter graduation ticks.

---

### 5.11 Feature Plan & Architecture: Indicator Selection Tray & Transition Error Dynamics
- **PM Assessment & Educational Rationale:**
  - In physical quantitative chemistry, indicator selection is not merely aesthetic—it determines volumetric accuracy. Indicators are weak organic acids/bases whose protonated ($\text{HIn}$) and deprotonated ($\text{In}^-$) species exhibit distinct light absorption spectra.
  - Henderson-Hasselbalch indicator ionization governs color ratio:
    $$\text{pH} = \text{p}K_{In} + \log_{10}\left(\frac{[\text{In}^-]}{[\text{HIn}]}\right) \implies \alpha_{\text{In}^-} = \frac{1}{1 + 10^{\text{p}K_{In} - \text{pH}}}$$
  - The human eye perceives color transition primarily between $10\% \le \alpha \le 90\%$, yielding the classic empirical transition interval $\Delta \text{pH} = \text{p}K_{In} \pm 1$.
- **Reagent Profiles Supported:**
  1. **Phenolphthalein ($pK_{In} \approx 9.30$):**
     - Transition interval: $\text{pH } 8.2 - 10.0$ (Colorless aqueous $\rightarrow$ faint blush pink $\rightarrow$ vibrant magenta).
     - Suitability: **Optimal** for weak acid $\text{CH}_3\text{COOH}$ ($\text{pH}_{\text{eq}} = 8.73$) and strong acid $\text{HCl}$ ($\text{pH}_{\text{eq}} = 7.00$ with steep jump through $\text{pH } 4 - 10$).
  2. **Bromothymol Blue ($pK_{In} \approx 7.00$):**
     - Transition interval: $\text{pH } 6.0 - 7.6$ (Golden yellow $\rightarrow$ emerald green [neutral endpoint] $\rightarrow$ royal cobalt blue).
     - Suitability: **Optimal** for strong acid $\text{HCl} + \text{NaOH}$ ($\text{pH}_{\text{eq}} = 7.00$); turns green at exactly $25.00\text{ mL}$. When used with weak acid $\text{CH}_3\text{COOH}$, transitions slightly early ($\approx 24.6\text{ mL}$, $\sim 1.6\%$ error).
  3. **Methyl Orange ($pK_{In} \approx 3.70$):**
     - Transition interval: $\text{pH } 3.1 - 4.4$ (Crimson red-orange $\rightarrow$ intermediate peach $\rightarrow$ golden yellow).
     - Suitability: **Severe Mismatch Error** for weak acid $\text{CH}_3\text{COOH}$! Because acetic acid initial $\text{pH}$ is $2.88$, Methyl Orange begins turning yellow at only $V_b \approx 0.5 - 2.0\text{ mL}$, signaling an apparent endpoint with $>90\%$ volumetric error. For $\text{HCl}$, it marks the start of the equivalence cliff ($\approx 24.8\text{ mL}$, small $\approx 0.8\%$ error).
- **Architecture & Implementation Plan:**
  1. **State:** Expand `TitrationState` to support `IndicatorType` (`'phenolphthalein' | 'bromothymol_blue' | 'methyl_orange'`).
  2. **Kinetics:** Add `getIndicatorProfile()` and `getIndicatorColor(indicator, ph, isLocalBurst)` in `chemistryKinetics.ts` with continuous sRGB interpolation for Three.js shaders and DOM elements.
  3. **3D Canvas:** Dynamically bind fluid body, top surface, wetting rim, and localized stirring plumes to active indicator color profiles.
  4. **Sidebar UI:** Dedicated reagent dropper bottles with real-time suitability pills (`Optimal Match`, `Acceptable`, `Severe Error`) and transition bounds.
  5. **HUD Graph:** Render a horizontal shaded band over the titration curve representing the active indicator's $\text{pH}$ transition zone, visually teaching students why curve inflection alignment is mandatory.
- **Completed Engineering Deliverables:**
  - `src/types/lab.ts`: Exported `IndicatorType` and `IndicatorProfile` interface; integrated `indicator: IndicatorType` into `TitrationState`.
  - `src/services/chemistryKinetics.ts`: Built `INDICATOR_PROFILES` with exact chemical ionization $pK_{In}$ constants ($9.30$, $7.00$, $3.70$), multi-stop sRGB color ramps, and `getIndicatorColor()`.
  - `src/components/ThreeLabCanvas.tsx`: Upgraded localized plume canvas generator to neutral alpha masks with dynamic Three.js material tinting; bound bulk fluid, top meniscus surface, and radial droplet plume vortex physics to the active indicator.
  - `src/components/IndicatorSelector.tsx`: Built interactive 3-bottle reagent shelf with live solution swatch, active indicator $pK_{In}$, and diagnostic suitability pills (`Ideal Analytical Match`, `Acceptable Precision`, `Severe Mismatch Error`).
  - `src/components/TitrationChart.tsx`: Added shaded horizontal transition band and dashed boundary lines with text label over the Cartesian curve HUD.
  - `src/components/EvaluationDossierModal.tsx`: Updated both AI evaluation payload and deterministic scoring rubric to assess indicator suitability and penalize mismatch errors.
  - Verification: Clean TypeScript check (`tsc --noEmit`) and Vite production build verified without errors.

---

### 5.12 Feature Plan & Architecture: Interactive Parallax Error Simulator & Viewfinder Eye-Level Alignment
- **Problem Encountered & Educational Rationale:**
  - In wet chemistry analytical titrations, parallax error is a pervasive systematic blunder. When reading a liquid meniscus against a graduated glass cylinder, light rays passing through the front glass, liquid core, and rear wall create apparent vertical displacements if the student's eye level deviates from the true normal plane ($\theta \ne 0^\circ$).
  - When looking **downward** ($\theta > 0^\circ$), the rear graduation line appears lower than the front line, and the bottom of the meniscus is projected against a lower point on the volumetric scale, recording an apparent volume that is artificially low ($V_{\text{apparent}} < V_{\text{true}}$).
  - When looking **upward** ($\theta < 0^\circ$), the opposite occurs: the apparent meniscus position shifts upward, recording an apparent volume that is artificially high ($V_{\text{apparent}} > V_{\text{true}}$).
  - Previously, `MeniscusZoomBox` presented a fixed orthogonal view, preventing students from understanding why physical laboratory protocols insist on lowering one's gaze until the front graduation line and rear graduation ring superimpose seamlessly into a single line.
- **Engineering Resolution & Architecture:**
  1. **Trigonometric Parallax Engine (`src/services/opticalParallax.ts`):**
     - Optical model calculating front-to-rear graduation displacement:
       $$\Delta y_{\text{split}} = d_{\text{tube}} \cdot \tan(\theta) \cdot k_{\text{scale}}$$
     - Apparent volumetric reading calculation:
       $$V_{\text{apparent}} = V_{\text{true}} - \beta \cdot \theta$$
       where $\beta \approx 0.03\text{ mL/degree}$, producing realistic $\pm 0.15\text{ mL}$ systematic parallax deviations across $\theta \in [-5.0^\circ, +5.0^\circ]$.
  2. **Dual-Plane Graduation Rulers in `MeniscusZoomBox.tsx`:**
     - **Front Graduation Marks:** Solid, high-contrast black ticks with numeric milliliter markers on the front glass face.
     - **Rear Graduation Marks:** Subtly tinted, dashed/translucent marks positioned on the rear cylinder wall that shift vertically in the counter direction as $\theta$ departs from $0.0^\circ$.
     - When aligned at $\theta = 0.0^\circ$, front and rear marks merge into a single crisp line.
  3. **Interactive Eye-Level Tilt Control:**
     - Added fine angle adjustment controls ($\Delta \theta = \pm 0.5^\circ$, interactive range slider, and drag handle) directly in the zoom box chamber.
     - Real-time diagnostic badge displaying eye level status:
       - $\theta = 0^\circ$: 🟢 **Aligned Eye Level (0.0°)** — Parallax $\Delta V = 0.00\text{ mL}$.
       - $\theta > 0^\circ$: 🟡 **Gazing Downward (+θ°)** — Apparent volume reading too low ($-\Delta V$).
       - $\theta < 0^\circ$: 🟡 **Gazing Upward (-θ°)** — Apparent volume reading too high ($+\Delta V$).
  4. **One-Click Calibrate / Level Eye Action:**
     - Provided a precision "Level Eyes (0.0°)" button that animates the viewing angle back to the orthogonal tangent.
  5. **Analytical Dossier Integration:**
     - Included eye alignment verification and parallax error monitoring in student technique scores and laboratory commendations.
- **Completed Engineering Deliverables:**
  - `src/services/opticalParallax.ts`: Implemented trigonometric displacement equations, apparent volume error model ($\approx 0.024\text{ mL/degree}$), and alignment tolerances ($\pm 0.35^\circ$).
  - `src/types/lab.ts`: Added `viewingAngle?: number` and `isEyeLevelAligned?: boolean` to `TitrationState`.
  - `src/components/MeniscusZoomBox.tsx`: Added dual-plane graduation rulers (solid front ticks, dashed rear marks that diverge vertically under non-zero viewing angles), oblique elliptical meniscus distortion under tilt, interactive range slider ($\pm 5.0^\circ$), real-time alignment reticle, and one-click "Level Eye (0°)" reset button. Standardized container geometry to an exact 1:1 square aspect ratio (`aspect-square w-56 h-56 sm:w-64 sm:h-64 md:w-72 md:h-72`) for symmetrical framing.
  - `src/App.tsx`: Wired `onEyeLevelChange` callback updating `titrationState` with live eye angle and alignment status.
  - `src/components/EvaluationDossierModal.tsx`: Updated dossier payload with optical alignment status and integrated parallax error penalties/bonuses into technique evaluation.
  - **State Stabilization & Re-render Loop Fix:** Memoized `handleEyeLevelChange` and `handleBuretteAnchorUpdate` with strict equality thresholds, stabilized `onEyeLevelChangeRef` inside `MeniscusZoomBox`, initialized `titrationState` with default `viewingAngle: 0.0` and `isEyeLevelAligned: true`, and added spatial delta throttling ($\Delta > 0.5\text{px}$) in `ThreeLabCanvas`'s render loop to eliminate redundant 60 FPS state dispatches.
  - Verification: Clean TypeScript check (`tsc --noEmit`) and production build verified.

---

### 5.13 Feature: Unknown Sample Practical Challenge ("Unknown Sample Mode")
- **Educational Objective:**
  Transition the virtual lab from a guided demonstration where analyte molarity is pre-announced ($0.100\text{ M}$) into an authentic quantitative practical examination. Students receive an unknown acid sample, visually identify the equivalence endpoint, compute unknown concentration ($C_{\text{acid}} = \frac{C_{\text{base}} \times V_{\text{titre}}}{V_{\text{aliquot}}}$), and submit their result to an automated statistical evaluation ledger.
- **Simplified Sample Nomenclature:**
  - Standardized on clean, intuitive laboratory designations rather than cryptic serial codes:
    - 🟢 **Unknown Sample A:** Strong Acid ($\text{HCl}$), True $C = 0.0840\text{ M}$, Theoretical $V_{\text{eq}} = 21.00\text{ mL}$, neutral equivalence at $\text{pH } 7.00$.
    - 🟡 **Unknown Sample B:** Strong Acid ($\text{HCl}$), True $C = 0.1160\text{ M}$, Theoretical $V_{\text{eq}} = 29.00\text{ mL}$, neutral equivalence at $\text{pH } 7.00$.
    - 🔵 **Unknown Sample C:** Weak Acid ($\text{CH}_3\text{COOH}$), True $C = 0.0920\text{ M}$, Theoretical $V_{\text{eq}} = 23.00\text{ mL}$, basic equivalence at $\text{pH } 8.71$.
- **Anti-Cheating HUD Obfuscation:**
  - When in Unknown Challenge Mode, `TitrationChart.tsx` obscures the red theoretical projection curve and suppresses the vertical equivalence line marker ($V_{\text{eq}}$) so students cannot visually inspect the inflection point.
- **Quantitative Calculation & Submission Terminal:**
  - Implemented `UnknownSampleModal.tsx`:
    - Clean sample switcher with real-time aliquot ($25.00\text{ mL}$) and titrant ($0.100\text{ M NaOH}$) stoichiometry reminders.
    - Numerical input box for calculated molarity ($M$) with "Fill from Current Titre" quick assistant.
    - Automated statistical audit: relative error percentage ($\% \text{Error} = \frac{|\text{Calculated} - \text{True}|}{\text{True}} \times 100\%$), letter grade bands (A+ to F), Class A volumetric tolerance verification ($\le 1.0\%$), and arithmetic vs. experimental error disambiguation.
- **Dynamic Equivalence Detection:**
  - Upgraded equivalence chime and AI dossier payload to calculate theoretical equivalence dynamically:
    $$V_{\text{eq}} = \frac{V_{\text{acid}} \times C_{\text{acid}}}{C_{\text{base}}}$$
    Supporting any unknown concentration with exact stoichiometric fidelity.
- **Completed Engineering Deliverables:**
  - `src/services/unknownSamples.ts`: Sample definitions, stoichiometric calculations, and analytical grading algorithms.
  - `src/types/lab.ts`: Added `LabMode` and unknown sample properties to `TitrationState`.
  - `src/components/TitrationChart.tsx`: Added `isUnknownMode` and `unknownSampleName` props with HUD curve obfuscation.
  - `src/components/UnknownSampleModal.tsx`: Interactive calculation terminal, error percentage computation, and letter grade results card.
  - `src/App.tsx`: Wired top bar mode switcher (`[Guided Practice]` vs `[Unknown Challenge]`), sidebar challenge card, and dynamic endpoint chime.
  - `src/components/EvaluationDossierModal.tsx`: Updated to dynamic theoretical equivalence calculation.
  - Verification: Clean TypeScript check (`tsc --noEmit`) and production build verified.

---

### 5.14 Feature: 3D Benchtop Digital pH Meter & Potentiometric First Derivative Curve ($dpH/dV$)
- **Problem Encountered & Educational Rationale:**
  - Standard titrations rely heavily on subjective optical indicator color changes. However, colored, turbid, or polyprotic solutions require potentiometric titration using an indicator electrode.
  - Furthermore, locating the exact equivalence point on a sigmoidal curve by eye can introduce $\pm 0.1 - 0.2\text{ mL}$ interpolation uncertainty. In instrumental analytical chemistry, students plot the mathematical first derivative $\frac{d\text{pH}}{dV}$; the equivalence point corresponds mathematically to the peak of the derivative curve ($\left[\frac{d^2\text{pH}}{dV^2} = 0\right]$).
- **Implementation & 3D Integration:**
  1. **Benchtop Digital pH Meter (`ThreeLabCanvas.tsx`):**
     - Modeled an authentic slanted benchtop laboratory console (`1.65, 0.03, -0.20`) resting directly on the tabletop surface.
     - Slanted faceplate with a real-time $512 \times 256$ digital LCD screen (`updateMeterDisplay`) showing:
       - Large sky-blue digital readout (`pH 1.00` to $0.01$ precision).
       - Temperature compensation badge (`ATC ON · 25.0°C`).
       - Calibration slope status (`CAL 100% [OK]`).
       - Instantaneous Nernst cell potential in millivolts: $E_{\text{cell}} \approx (7.0 - \text{pH}) \times 59.16\text{ mV}$.
     - Membrane tactile keypad buttons (`CAL`, `MODE`, `READ`, `SETUP`).
     - Rear nickel-plated BNC connector socket.
  2. **Combination pH Glass Electrode:**
     - Dark slate epoxy composite body tube held securely by a retort clamp collar.
     - Lower porous ceramic liquid junction ring and sensitive submerged thin-membrane glass bulb ($r = 0.032$) immersed directly into the Erlenmeyer flask solution.
     - Flexible black coaxial BNC cable arching smoothly across 3D space from the electrode cap into the rear meter socket.
  3. **Real-Time First Derivative HUD Graph (`TitrationChart.tsx`):**
     - Added an instant mode switcher: `[pH]` vs `[dpH/dV]`.
     - In `dpH/dV` mode, the Cartesian HUD transforms into a potentiometric derivative spectrum ($0 - 45\text{ pH/mL}$), highlighting the sharp spike at equivalence.
     - Includes instantaneous numerical derivative readout (`instDerivative`) next to the current pH.

---

### 5.15 Feature: Laboratory Notebook, Time-Series CSV Export & Official Certification Dossier
- **Problem Encountered & Educational Rationale:**
  - Modern analytical science mandates exportable raw time-series data for audit verification, error propagation analysis, and plotting in computational tools (Python, NumPy, Excel).
  - Previously, experimental data was confined to transient in-app memory.
- **Implementation & Deliverables (`src/components/LabNotebookModal.tsx` & `src/services/dataExport.ts`):**
  1. **Interactive Data Ledger Table:**
     - Live searchable and scrollable record of all dispensed titration steps.
     - Columns: Step index, Volume Dispensed ($V\text{ mL}$), pH, First Derivative ($dpH/dV$), and Volumetric Phase (`Buffer / Excess Acid`, `★ Equivalence Inflection`, `Post-Equivalence Base`).
     - Summary KPI indicators: Total Titre Dispensed, Current pH, Peak Inflection Derivative, and Equivalence Target.
  2. **Multi-Channel Data Export:**
     - **Download Raw CSV:** Generates RFC 4180 compliant CSV file (`chemlab_titration_data.csv`) with full metadata header block (sample name, acid type, aliquot, molarities, indicator, timestamps) and complete comma-separated data arrays.
     - **Copy to Clipboard (TSV):** Copies tab-delimited records for instant 1-click paste into Microsoft Excel or Google Sheets.
  3. **Official Certificate of Volumetric Analysis:**
     - Formal Class A Volumetric Certificate with institutional department header, sample aliquot specifications, Class A tolerance verification ($\le \pm 0.05\text{ mL}$), and student/examiner affirmation lines.
     - Print-ready CSS (`window.print` compatible) for saving as formatted laboratory PDF.

---

### 5.16 Feature: Apparatus Builder Drawer & Snap-to-Fit Error Correction Mode
- **Problem Encountered & Educational Rationale:**
  - The user requested restoring and expanding the Apparatus Builder capabilities so students can inspect 3D glassware models, while planning ahead for Phase 4 where students self-assemble the rig and have an intelligent "Auto-Align / Fix Alignment" error correction mode.
- **Implementation & Deliverables (`src/components/ApparatusCatalog.tsx`):**
  1. **Top Bar Apparatus Builder Trigger:** Dedicated persistent button in the main application header with active state indicator dot.
  2. **Equipment Catalog Specification View:** Complete inventory of 3D apparatus components:
     - Cast-Iron Retort Stand & Stainless Rod
     - Class A 50 mL Burette with PTFE Stopcock
     - 250 mL Borosilicate Erlenmeyer Flask
     - Combination pH Electrode with BNC Cable
     - Magnetic Stirrer with PTFE Vortex Bar
     - Benchtop Digital pH Meter Console
  3. **Interactive Snap-to-Fit Error Correction Mode:**
     - Spatial tolerance inspection panel monitoring:
       - **Burette Tip Clearance:** Safe Class A target $1.5 - 3.0\text{ cm}$.
       - **Flask Radial Offset:** Centering on magnetic stir plate.
       - **Burette Plumb Angle:** $0.0^\circ$ true vertical alignment.
     - **"Simulate Student Assembly Offset" Button:** Simulates realistic assembly blunders ($7.8\text{ cm}$ clearance, $+2.8\text{ cm}$ flask offset, $4.6^\circ$ clamp tilt) with animated warning badges.
     - **"Fix Alignment & Snap-to-Fit" Button:** One-click precision snap action that animates all components back to $0.0$, plays acoustic alignment chimes, and certifies the rig for experimental safety.




---

### 5.17 Visual & Spatial Instrumentation Refinements: Submerged pH Electrode, Upright Vertical Meter & Drawer Cleanup
- **Feedback Addressed:**
  1. *pH Rod Deep Immersion:* The pH electrode previously hovered in the upper neck above the liquid. Extended the composite probe stem to $1.83\text{ units}$, routing it through the flask mouth with its sensitive glass bulb and ceramic liquid junction submerged deep near the base ($y = 0.32$), well below the initial liquid meniscus ($y = 0.585$) with safe radial clearance from the rotating magnetic stir bar.
  2. *Upright Vertical pH Meter:* Replaced the flat-lying console with a sturdy upright vertical instrument body ($1.12\text{ units}$ tall) standing on a weighted pedestal with an authentic rear kickstand easel, facing directly forward toward the viewer camera.
  3. *Ultra-Visible Digital pH Readout:* Upgraded the display to an ultra-sharp $1024 \times 800$ canvas texture featuring a giant $210\text{px}$ bold glowing electric cyan digital readout (`#00f0ff` with 32px radial bloom), live Nernst millivolts ($\pm \text{mV}$), automatic temperature compensation ($25.0^\circ\text{C}$), and stability status badges.
  4. *Apparatus Builder Drawer Cleanup:* Removed the Phase 4 informational card container from `ApparatusCatalog.tsx`, leaving a clean, focused Snap-to-Fit alignment inspector and hardware spec catalog.


---

### 5.18 Refinements: Light pH Meter Screen with Black Typography & Apparatus Models Listing
- **Feedback Addressed:**
  1. *Light pH Meter Screen & Black Text:*
     - Upgraded the 3D benchtop digital pH meter LCD texture to a clean, high-contrast light laboratory background (`#edf3eb`).
     - Rendered all typography in solid jet black (`#000000` / `#0f172a`), including the massive $220\text{px}$ bold digital pH value, "pH" unit indicator, automatic temperature compensation (`ATC: 25.0°C`), and Nernst millivolts reading.
     - Styled the lower bezel tactile membrane buttons with matching light backgrounds and crisp black labeling.
  2. *Apparatus Builder Sidebar - Equipment Models Listing:*
     - Removed the "Snap-to-Fit Mode" and "Equipment Specs" tabs from `ApparatusCatalog.tsx`.
     - Streamlined the drawer into a clean catalog listing all 8 physical equipment models (Cast-Iron Retort Stand, Class A 50 mL Burette, 250 mL Erlenmeyer Flask, Glass Combination pH Electrode, Benchtop Digital pH Meter, Magnetic Stirring Plate, Liebig Condenser, and Bunsen Burner).
     - Each card displays component name, category, materials, staging status, and technical blueprint schematic graphic.


---

### 5.19 3D Viewport Framing Calibration to Reference Specifications
- **Observed Behavior:** The lower rim of the Erlenmeyer flask, the black cast-iron base plate, and the benchtop pH meter were cut off at the bottom edge of the 3D viewport canvas.
- **Root Cause:**
  - Camera pitch and target were set too high (`target.y = 2.80`) and too close (`z = 7.8`), clipping lower objects below $y = 0.15$.
  - The pH meter was positioned too far to the right (`x = 1.48`), pushing it outside the comfortable focal boundary.
- **Resolution & Precision Calibration:**
  - Re-anchored camera position to `(-0.55, 3.10, 9.3)` and calibrated OrbitControls target to `(-0.65, 2.30, 0)`.
  - Re-positioned the benchtop digital pH meter to `(1.05, 0.17, 0.12)`, sitting cleanly on the black base plate right beside the flask as shown in the reference image.
  - Adjusted meter proportions (`0.72 × 0.80 × 0.18`) with top BNC socket at `(0.87, 0.98, 0.12)` connected via curved coaxial cable from the electrode head.
  - Entire apparatus—from the black table surface beneath the base plate up to the burette column, and from the left retort stand to the right pH meter—is now 100% in view with generous, clean margins matching the reference image.
