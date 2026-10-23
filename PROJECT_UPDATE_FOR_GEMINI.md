# ChemLab 3D — Project Update for LinkedIn Drafting

**Prepared:** 23 October 2026  
**Purpose:** Context handoff for drafting a truthful LinkedIn project update. This is background material, not a finished post.

## Project overview

ChemLab 3D is an educational virtual chemistry laboratory. This update focuses on improving the implementation and scientific transparency of its acid–base titration simulation. The aim is to make the calculation approach easier to inspect, test, and discuss with the Chemistry Department—not to claim that the simulation is already experimentally accurate or approved.

## What changed

- **Improved the titration pH model.** Replaced ideal concentration-only, piecewise pH calculations with a numerical equilibrium calculation using material balance and electroneutrality. The model covers monoprotic HCl or acetic acid titrated with NaOH, and estimates monovalent-ion activity coefficients using the Davies equation.
- **Made model scope and assumptions explicit.** The documented scope is aqueous solution at 25 °C, with fixed equilibrium constants and an implemented ionic-strength limit of 0.5 mol/L. The calculation does not model electrode behavior, solution-preparation uncertainty, or real glassware delivery error.
- **Aligned chart calculations with the experiment inputs.** The reference curve and related chart calculations now use the selected acid aliquot volume and acid/base concentrations rather than inconsistent defaults.
- **Stopped reports from inventing readings.** CSV/reporting surfaces use recorded simulated additions rather than generating a theoretical dataset before the user has performed titration steps. Exports label these as simulated model output, not instrument measurements.
- **Clarified user-facing language.** The interface and supporting documentation distinguish calculated simulation values from measured pH, avoid presenting displayed decimal places as an accuracy specification, and avoid implying that virtual apparatus is certified laboratory equipment.
- **Prepared a technical review draft.** `TITRATION_MODEL_TECHNICAL_PAPER.md` explains the equations, assumptions, example outputs, software tests, limitations, and a proposed supervised lab-validation plan. It asks the Chemistry Department to review the approach and determine appropriate acceptance criteria.

## Verification completed

The project’s pH regression tests check selected model outputs and invalid/unsupported inputs. The Node/npm migration and code changes were also checked with the project’s lint/type-check and production build commands. These checks provide evidence that the software runs and that selected calculations remain consistent with the implemented equations; they are **not** experimental validation.

Example regression values for 25.00 mL of 0.100 M acid titrated with 0.100 M NaOH at 25 °C:

| System and addition | Model pH |
|---|---:|
| HCl, 0.00 mL NaOH | 1.107 |
| HCl, 25.00 mL NaOH | 7.000 |
| Acetic acid, 0.00 mL NaOH | 2.881 |
| Acetic acid, 12.50 mL NaOH | 4.684 |
| Acetic acid, 25.00 mL NaOH | 8.643 |

These are calculated reference values for software regression tests, not measurements from a laboratory experiment.

## Current status and limitations

- No controlled comparison against a calibrated pH meter has been completed.
- No numerical practical-accuracy claim, uncertainty statement, certification, or Chemistry Department approval is currently supported.
- The Davies correction is an approximation; the implementation rejects ionic strengths above 0.5 mol/L and should not be described as universally accurate.
- The proposed next scientific step is Department-supervised validation using known/standardized solutions, a calibrated pH meter, recorded delivered volumes and temperature, replicates, and agreed error statistics/acceptance thresholds.
- The educational paper previously discussed is about a virtual-lab learning product, not validation of this app’s pH calculation. Verify its publication status before citing it; its listed publication date is later than this handoff date.

## Suggested framing for a public update

Emphasize the engineering and learning process: migrating the stack, making the chemistry model more explicit, adding regression checks, improving consistency between the chart and inputs, and being honest about what remains unvalidated. A suitable message is that the work is **moving toward department-reviewed experimental validation**, not that it has already achieved a stated level of real-world accuracy.

Avoid claims such as “accurate to ±0.01 pH,” “experimentally validated,” “approved by the Chemistry Department,” “certified,” or “matches real laboratory results” unless new evidence supports them.

## Source document

For the detailed equations, references, limitations, and proposed validation procedure, see `TITRATION_MODEL_TECHNICAL_PAPER.md`.
