import { ExperimentType } from '../types/lab';

export type ApparatusCategory = 'Hardware' | 'Glassware' | 'Sensors' | 'Heating';
export type ApparatusMode = 'pre_assembled' | 'build_rig';

export interface ApparatusSlot {
  id: string;
  name: string;
  category: ApparatusCategory;
  spec: string;
  material: string;
  requires: string[];
  isBaseAnchor?: boolean;
  requiredForRun: boolean;
}

const EXPERIMENT_RIGS: Record<ExperimentType, ApparatusSlot[]> = {
  titration: [
    {
      id: 'retort_stand',
      name: 'Cast-Iron Retort Stand',
      category: 'Hardware',
      spec: 'Wide base · Vertical stainless support rod',
      material: 'Cast Iron & Stainless Steel',
      requires: [],
      isBaseAnchor: true,
      requiredForRun: true,
    },
    {
      id: 'burette_clamp',
      name: '3-Prong Burette Clamp',
      category: 'Hardware',
      spec: 'Bosshead screw mount · Vinyl-coated jaws',
      material: 'Cast Iron & Brass',
      requires: ['retort_stand'],
      requiredForRun: true,
    },
    {
      id: 'burette',
      name: '50 mL Volumetric Burette',
      category: 'Glassware',
      spec: '0.05 mL graduations · PTFE stopcock valve',
      material: 'Borosilicate Glass 3.3',
      requires: ['burette_clamp'],
      requiredForRun: true,
    },
    {
      id: 'erlenmeyer',
      name: '250 mL Flask & Stir Plate',
      category: 'Glassware',
      spec: 'Conical flask · 350 RPM magnetic stir base',
      material: 'Borosilicate Glass & PTFE',
      requires: ['retort_stand'],
      requiredForRun: true,
    },
    {
      id: 'ph_electrode',
      name: 'Simulated pH Electrode',
      category: 'Sensors',
      spec: 'Glass-bulb probe immersed in analyte flask',
      material: 'Glass Membrane & Epoxy Body',
      requires: ['erlenmeyer'],
      requiredForRun: true,
    },
    {
      id: 'ph_meter',
      name: 'Calculated pH Meter Unit',
      category: 'Sensors',
      spec: '25.0 °C Davies activity readout console',
      material: 'Polymer Housing & BNC Lead',
      requires: ['ph_electrode'],
      requiredForRun: true,
    },
  ],

  salt: [
    {
      id: 'tube_rack',
      name: '4-Slot Test Tube Rack',
      category: 'Glassware',
      spec: 'Holds 4 borosilicate tubes + aqueous salt aliquots',
      material: 'Hardwood Frame & Borosilicate',
      requires: [],
      isBaseAnchor: true,
      requiredForRun: true,
    },
    {
      id: 'watch_glass',
      name: 'Reagent Watch Glass',
      category: 'Glassware',
      spec: 'Holds solid salt & dil. HCl wash well',
      material: 'Borosilicate Watch Glass',
      requires: ['tube_rack'],
      requiredForRun: true,
    },
    {
      id: 'bunsen_burner',
      name: 'Bunsen Gas Burner',
      category: 'Heating',
      spec: 'Adjustable air collar (yellow -> roaring blue)',
      material: 'Solid Brass & Cast Base',
      requires: [],
      requiredForRun: true,
    },
    {
      id: 'nichrome_wand',
      name: 'Nichrome Flame Loop Wand',
      category: 'Sensors',
      spec: 'Platinum-nichrome wire loop for flame emission',
      material: 'Nichrome Alloy & Insulated Grip',
      requires: ['watch_glass', 'bunsen_burner'],
      requiredForRun: true,
    },
    {
      id: 'reagent_dropper',
      name: 'Precision Dropper Pipette',
      category: 'Glassware',
      spec: 'Delivers controlled drops & excess wet reagents',
      material: 'Glass Capillary & Silicone Bulb',
      requires: ['tube_rack'],
      requiredForRun: true,
    },
  ],

  crystallization: [
    {
      id: 'bunsen_burner',
      name: 'Laboratory Gas Burner',
      category: 'Heating',
      spec: '350 W / 750 W controlled dissolution heat source',
      material: 'Brass Nozzle & Cast Base',
      requires: [],
      isBaseAnchor: true,
      requiredForRun: true,
    },
    {
      id: 'tripod_gauze',
      name: 'Tripod & Ceramic Wire Gauze',
      category: 'Hardware',
      spec: 'Diffuses burner heat evenly under dissolution beaker',
      material: 'Stainless Tripod & Ceramic Mesh',
      requires: ['bunsen_burner'],
      requiredForRun: true,
    },
    {
      id: 'dissolution_beaker',
      name: '250 mL Dissolution Beaker',
      category: 'Glassware',
      spec: 'Graduated crystallization vessel + mother liquor',
      material: 'Borosilicate Glass 3.3',
      requires: ['tripod_gauze'],
      requiredForRun: true,
    },
    {
      id: 'ice_bath',
      name: 'Ice-Water Cooling Bath',
      category: 'Hardware',
      spec: 'Rapid quench jacket to drive supersaturation',
      material: 'Insulated Pan & Crushed Ice',
      requires: ['dissolution_beaker'],
      requiredForRun: false,
    },
    {
      id: 'buchner_funnel',
      name: 'Büchner Vacuum Filter Flask',
      category: 'Glassware',
      spec: 'Perforated porcelain plate & vacuum sidearm',
      material: 'Glazed Porcelain & Heavy Glass',
      requires: ['dissolution_beaker'],
      requiredForRun: true,
    },
    {
      id: 'analytical_balance',
      name: 'Analytical Crop Balance',
      category: 'Sensors',
      spec: 'Tare watch glass & weigh purified dry crystal crop',
      material: 'Draft-Shield Aluminum Chassis',
      requires: ['buchner_funnel'],
      requiredForRun: true,
    },
  ],

  distillation: [
    {
      id: 'heating_mantle',
      name: 'Electric Heating Mantle',
      category: 'Heating',
      spec: '0–100% power regulator for round-bottom flask',
      material: 'Spun Aluminum & Fiberglass Knitted Core',
      requires: [],
      isBaseAnchor: true,
      requiredForRun: true,
    },
    {
      id: 'boiling_flask',
      name: '250 mL Boiling Flask & Clamp',
      category: 'Glassware',
      spec: 'Binary charge pot + porcelain boiling chips',
      material: 'Borosilicate 3.3 · 24/40 Joint',
      requires: ['heating_mantle'],
      requiredForRun: true,
    },
    {
      id: 'column_assembly',
      name: 'Fractionating Column Neck',
      category: 'Glassware',
      spec: 'Simple vapor neck or Vigreux N=5 stage column',
      material: 'Borosilicate Glass with Keck Clip',
      requires: ['boiling_flask'],
      requiredForRun: true,
    },
    {
      id: 'still_head_thermometer',
      name: 'Still Head & Vapor Thermometer',
      category: 'Sensors',
      spec: 'Sidearm vapor tee with overhead head-temp probe',
      material: 'Borosilicate Tee & Alcohol Stem',
      requires: ['column_assembly'],
      requiredForRun: true,
    },
    {
      id: 'liebig_condenser',
      name: 'Liebig Condenser & Water Hoses',
      category: 'Glassware',
      spec: 'Counter-current cooling jacket + chiller manifold',
      material: 'Borosilicate Jacket & Vinyl Hoses',
      requires: ['still_head_thermometer'],
      requiredForRun: true,
    },
    {
      id: 'receiver_manifold',
      name: 'Cow Receiver & Cut Flasks',
      category: 'Glassware',
      spec: '3-port indexing cuts: Forerun / Heart / Tail',
      material: 'Borosilicate Adapter & 3 Flasks',
      requires: ['liebig_condenser'],
      requiredForRun: true,
    },
  ],
};

export function getExperimentRigSlots(experiment: ExperimentType): ApparatusSlot[] {
  return EXPERIMENT_RIGS[experiment];
}

export function getAllSlotIds(experiment: ExperimentType): string[] {
  return EXPERIMENT_RIGS[experiment].map((slot) => slot.id);
}

export function getBaseAnchorIds(experiment: ExperimentType): string[] {
  const anchors = EXPERIMENT_RIGS[experiment]
    .filter((slot) => slot.isBaseAnchor)
    .map((slot) => slot.id);
  if (anchors.length > 0) return anchors;
  const first = EXPERIMENT_RIGS[experiment][0];
  return first ? [first.id] : [];
}

export function canStageItem(
  experiment: ExperimentType,
  stagedIds: string[],
  itemId: string
): { allowed: boolean; missingIds: string[]; missingNames: string[]; reason?: string } {
  const slots = EXPERIMENT_RIGS[experiment];
  const target = slots.find((s) => s.id === itemId);
  if (!target) {
    return {
      allowed: false,
      missingIds: [],
      missingNames: [],
      reason: 'Unknown apparatus piece for this practical.',
    };
  }
  const stagedSet = new Set(stagedIds);
  const missingIds = target.requires.filter((reqId) => !stagedSet.has(reqId));
  if (missingIds.length === 0) {
    return { allowed: true, missingIds: [], missingNames: [] };
  }
  const missingNames = missingIds.map(
    (id) => slots.find((s) => s.id === id)?.name ?? id
  );
  return {
    allowed: false,
    missingIds,
    missingNames,
    reason: `Mount ${missingNames.join(' & ')} before placing ${target.name}.`,
  };
}

export function canRemoveItem(
  experiment: ExperimentType,
  stagedIds: string[],
  itemId: string
): { allowed: boolean; dependentIds: string[]; dependentNames: string[]; reason?: string } {
  const slots = EXPERIMENT_RIGS[experiment];
  const target = slots.find((s) => s.id === itemId);
  if (!target) {
    return { allowed: false, dependentIds: [], dependentNames: [], reason: 'Unknown item.' };
  }
  if (target.isBaseAnchor) {
    return {
      allowed: false,
      dependentIds: [],
      dependentNames: [],
      reason: `${target.name} is the anchored benchtop base.`,
    };
  }
  const stagedSet = new Set(stagedIds);
  const dependents = slots.filter(
    (slot) => stagedSet.has(slot.id) && slot.requires.includes(itemId)
  );
  if (dependents.length === 0) {
    return { allowed: true, dependentIds: [], dependentNames: [] };
  }
  const dependentNames = dependents.map((d) => d.name);
  return {
    allowed: false,
    dependentIds: dependents.map((d) => d.id),
    dependentNames,
    reason: `Remove ${dependentNames.join(', ')} before unmounting ${target.name}.`,
  };
}

export function getNextAssemblyItem(
  experiment: ExperimentType,
  stagedIds: string[]
): ApparatusSlot | null {
  const slots = EXPERIMENT_RIGS[experiment];
  const stagedSet = new Set(stagedIds);
  for (const slot of slots) {
    if (stagedSet.has(slot.id)) continue;
    const check = canStageItem(experiment, stagedIds, slot.id);
    if (check.allowed) {
      return slot;
    }
  }
  return null;
}

export function isRigReady(
  experiment: ExperimentType,
  stagedIds: string[]
): { ready: boolean; missingIds: string[]; missingNames: string[] } {
  const slots = EXPERIMENT_RIGS[experiment];
  const stagedSet = new Set(stagedIds);
  const missing = slots.filter((slot) => slot.requiredForRun && !stagedSet.has(slot.id));
  return {
    ready: missing.length === 0,
    missingIds: missing.map((m) => m.id),
    missingNames: missing.map((m) => m.name),
  };
}
