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
      'Burette-to-flask volumetric titration with live pH probe, optical meniscus parallax, indicator transitions, derivative endpoint detection, and Unknown Challenge grading.',
    modelScope: '25 °C charge-balance & acid-base equilibrium with Davies activity correction',
    route: '/labs/titration',
  },
  {
    id: 'salt',
    code: '02',
    title: 'Qualitative Salt Analysis',
    shortTitle: '02 Salt Analysis',
    summary:
      'Systematic wet-chemistry bench: flame spectroscopy, Dil. H2SO4 & Dil. HCl acidification, BaCl2/AgNO3 anion checks, and dropwise/excess NaOH & NH4OH cation precipitation.',
    modelScope: 'Curated dry- & wet-test qualitative matrix for 10 binary salt presets + Unknown exams',
    route: '/labs/salt',
  },
  {
    id: 'crystallization',
    code: '03',
    title: 'Fractional Crystallization',
    shortTitle: '03 Crystallization',
    summary:
      'Thermal dissolution, hot gravity filtration, controlled cooling supersaturation, seed nucleation, Buchner vacuum filtration, and Unknown Impure Sample exams across 4 solutes.',
    modelScope: 'Mass-conserving piecewise solubility curves + empirical seeding & melting-point purity model',
    route: '/labs/crystallization',
  },
  {
    id: 'distillation',
    code: '04',
    title: 'Fractional Distillation',
    shortTitle: '04 Distillation',
    summary:
      'Boiling flask with simple or Vigreux column, overhead vapor dew-point thermometry, Liebig condenser, fraction receiver switching, and Unknown Blend exams.',
    modelScope: 'Antoine + 3-suffix Margules VLE (EtOH-H2O azeotrope) with mole-weighted Rayleigh distillation',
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
