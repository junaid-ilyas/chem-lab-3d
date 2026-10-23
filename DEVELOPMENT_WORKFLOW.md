# ChemLab 3D development workflow

## Single source of truth

Use `D:\Desktop\V5` as the canonical working project. Do not continue by
keeping several exported folders as parallel versions. Older exports should be
treated as references only and should never be copied over the canonical
project wholesale.

## Division of responsibilities

### Google AI Studio

Use Google AI Studio for:

- UI layout, visual design, and interaction ideas.
- New educational flows and user-facing functionality.
- Initial prototypes of components or screens.

When exporting from AI Studio, copy the export into a temporary comparison
folder. Review the changed files before moving anything into V5. Do not copy
`bun.lock`, `node_modules`, `dist`, `.aistudio`, `.env`, or generated metadata
into the canonical source.

### VS Code and Copilot

Use VS Code/Copilot for:

- Chemistry equations, pH behavior, titration logic, and activity models.
- CSV/report correctness and data-history behavior.
- Type-checking, regression tests, builds, and production checks.
- Code review, security review, documentation, and release preparation.

The verified chemistry and reporting files in V5 are protected surfaces. Any
AI Studio change touching them must be reviewed against the technical paper and
tests before it is accepted.

## Safe import procedure for each AI Studio export

1. Keep the current V5 project unchanged.
2. Put the new export in a separate folder such as `D:\Desktop\exports\YYYY-MM-DD`.
3. Compare the file list and `package.json` with V5.
4. Identify UI-only or feature-only files that can be ported independently.
5. Merge selected changes into V5; do not replace the whole `src` directory.
6. Keep Node.js/npm configuration from V5. Run `npm install` only if the
   dependency manifest changed.
7. Run `npm run lint`, `npm test`, and `npm run build`.
8. Test the affected workflow manually, especially pH, chart, CSV, and report
   behavior.
9. Update the technical paper or project handoff when scientific scope changes.
10. Commit the accepted change with a descriptive message before importing the
    next export.

## Protected behavior

The following must remain true unless a deliberate, tested change is approved:

- pH uses the documented activity-corrected equilibrium model.
- Chart reference curves use the actual acid/base inputs.
- CSV and notebook data contain recorded simulated readings only.
- Outputs are labelled simulated model output, not instrument measurements.
- No practical accuracy or departmental approval claim is made without
  supervised experimental validation.

## GitHub structure

Use GitHub as the history and review system for the canonical project. Keep
separate commits or branches for UI changes, chemistry/model changes, and
validation/documentation changes. Never commit API keys, `.env` files,
`node_modules`, `dist`, AI Studio metadata, or exported temporary folders.
