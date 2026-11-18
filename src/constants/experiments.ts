import { ExperimentType } from '../types/lab';

export interface ExperimentDescriptor {
  id: ExperimentType;
  code: string;
  title: string;
  shortTitle: string;
  summary: string;
  modelScope: string;
  route: string;
}

export const EXPERIMENT_CATALOG: ExperimentDescriptor[] = [
  {
    id: 'titration',
    code: '01',
    title: 'Acid-Base Titration',
    shortTitle: '01 Titration',
    summary:
      'Burette-to-flask volumetric titration with live pH probe, indicator color transitions, derivative endpoint detection, and Unknown Challenge grading.',
    modelScope: '25 C activity-corrected equilibrium (Davies) + Henderson-Hasselbalch solver',
    route: '/labs/titration',
  },
  {
    id: 'salt',
    code: '02',
    title: 'Qualitative Salt Analysis',
    shortTitle: '02 Salt Analysis',
    summary:
      'Systematic wet-chemistry bench: flame tests, H2SO4 acidification, BaCl2/AgNO3 halide checks, and cation hydroxide/sulfide precipitation.',
    modelScope: 'Curated dry- & wet-test qualitative matrix for 6 binary salts',
    route: '/labs/salt',
  },
  {
    id: 'crystallization',
    code: '03',
    title: 'Fractional Crystallization',
    shortTitle: '03 Crystallization',
    summary:
      'Thermal dissolution, controlled cooling supersaturation, seed crystal nucleation, and Buchner vacuum filtration of CuSO4.5H2O.',
    modelScope: 'Piecewise solubility curve + empirical seeding kinetics (simulated crystal yield)',
    route: '/labs/crystallization',
  },
  {
    id: 'distillation',
    code: '04',
    title: 'Fractional Distillation',
    shortTitle: '04 Distillation',
    summary:
      'Multi-component boiling flask with Vigreux column, overhead vapor thermometry, Liebig condenser, and fraction receiver switching.',
    modelScope: 'Binary Raoult + Antoine vapor-liquid equilibrium with column stage separation',
    route: '/labs/distillation',
  },
];

export function isExperimentType(value: string | undefined): value is ExperimentType {
  return (
    value === 'titration' ||
    value === 'salt' ||
    value === 'crystallization' ||
    value === 'distillation'
  );
}
