# ChemLab 3D

## Requirements

- Node.js 20.19.0 or later
- npm (included with Node.js)

## Install and run

```sh
npm install
npm run dev
```

The development server runs at `http://localhost:3000`. To enable AI evaluation,
copy `.env.example` to `.env` and set `GEMINI_API_KEY`.
ctivity-based equilibrium model for your current scope—HCl or acetic acid titrated by NaOH at 25 °C—and add reference tests. This improves realism, 
## Build and production

```sh
npm run build
npm start
```

Set `NODE_ENV=production` when starting the server to serve the built app from
`dist`. For example, in PowerShell:

```powershell
$env:NODE_ENV = "production"
npm start
```

`npm run lint` type-checks the project, `npm test` runs pH reference tests, and
`npm run clean` removes the build output.

## Titration pH model

The titration simulation calculates pH from charge balance and acid/base
equilibrium for monoprotic HCl or acetic acid titrated with NaOH. It reports pH
as hydrogen-ion activity and uses the Davies equation to estimate monovalent-ion
activity coefficients:

```text
pH = -log10(a_H+)
I = 0.5 * sum(c_i * z_i^2)
log10(gamma) = -0.509 * (sqrt(I) / (1 + sqrt(I)) - 0.3 * I)
```

The current model assumes 25 °C, `Kw = 1.0e-14`, an acetic-acid
`Ka = 1.75e-5`, and an activity coefficient of 1 for neutral acetic acid. It
solves charge balance and iterates the ionic strength with the activity
coefficient. It rejects ionic strengths above 0.5 mol/L, outside the intended
range of this approximation.

For HCl, charge balance is
`[H+] + [Na+] = [OH-] + [Cl-]`. For acetic acid, the model also applies
`Ka = a_H+ * a_Ac- / [HAc]` and acid mass balance
`[HAc] + [Ac-] = C_acid,total`. Water uses `Kw = a_H+ * a_OH-`.
The model solves these relationships numerically and uses the resulting
hydrogen-ion activity for pH.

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

These are software reference points for regression tests, not independently
measured validation results.

This is a theoretical educational model, not a calibrated pH meter or an
experimentally validated accuracy claim. The Davies correction improves on
ideal-concentration calculations at moderate dilution, but does not model
temperature changes, electrode calibration and junction potentials, or
uncertainty in prepared solutions and delivered volumes. The reference tests
check implementation values for this model; they do not establish experimental
accuracy. Practical accuracy claims require comparison with calibrated
experimental measurements.