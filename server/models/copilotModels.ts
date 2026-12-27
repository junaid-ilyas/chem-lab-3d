import { z } from 'zod';

export const CopilotExperimentSchema = z.enum([
  'titration',
  'salt',
  'crystallization',
  'distillation',
]);

export type CopilotExperiment = z.infer<typeof CopilotExperimentSchema>;

export const CopilotHistoryMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(600),
});

export type CopilotHistoryMessage = z.infer<typeof CopilotHistoryMessageSchema>;

export const CopilotAcidTypeSchema = z.enum([
  'hydrochloric_acid',
  'acetic_acid',
  'strong',
  'weak',
  'diprotic',
  'triprotic',
  'redox_oxalate',
]);

export const CopilotIndicatorSchema = z.enum([
  'phenolphthalein',
  'bromothymol_blue',
  'methyl_orange',
  'starch',
  'kmno4',
]);

export const CopilotSaltPresetIdSchema = z.enum([
  'cuso4',
  'nacl',
  'na2co3',
  'bacl2',
  'cacl2',
  'kcl',
  'fecl3',
  'al2so43',
  'znso4',
  'nh4cl',
  'nano3',
  'blank',
]);

export const CopilotSoluteSchema = z.enum([
  'copper_sulfate',
  'benzoic_acid',
  'potassium_nitrate',
  'potassium_alum',
]);

export const CopilotMixtureIdSchema = z.enum([
  'acetone_water',
  'methanol_water',
  'ethanol_water',
  'hexane_toluene',
]);

const BaseTelemetryFields = {
  apparatusMode: z.enum(['pre_assembled', 'build_rig']),
  isRigReady: z.boolean(),
  missingApparatusNames: z.array(z.string().trim().min(1).max(80)).max(12),
  protocolStep: z.number().int().min(1).max(10),
  integrityScore: z.number().min(0).max(100),
};

export const TitrationTelemetrySnapshotSchema = z.object({
  experiment: z.literal('titration'),
  ...BaseTelemetryFields,
  acidType: CopilotAcidTypeSchema.optional(),
  dispensedVolumeMl: z.number().min(0).max(120),
  apparentVolumeMl: z.number().min(0).max(120),
  viewingAngleDeg: z.number().min(-45).max(45),
  isEyeLevelAligned: z.boolean(),
  currentPh: z.number().min(0).max(14).optional(),
  indicator: CopilotIndicatorSchema,
  flowMode: z.enum(['CLOSED', 'DROPWISE', 'STREAM']),
  isStirring: z.boolean(),
  usedHalfDropTechnique: z.boolean(),
  buretteRefillCount: z.number().int().min(0).max(10).optional(),
  examDifficulty: z.enum(['standard', 'strict_optical']).optional(),
});

export const SaltObservedPrecipitateSchema = z.object({
  colorHex: z.string().trim().min(1).max(24),
  texture: z.string().trim().min(1).max(32),
  label: z.string().trim().min(1).max(80),
});

export const SaltTelemetrySnapshotSchema = z.object({
  experiment: z.literal('salt'),
  ...BaseTelemetryFields,
  activeTubeIndex: z.number().int().min(0).max(3),
  bunsenMode: z.enum(['safety', 'oxidizing', 'off']),
  airVaneAngleDeg: z.number().min(0).max(90).optional(),
  flameObservedLabel: z.string().trim().max(120),
  hasFlameTested: z.boolean().optional(),
  addedReagents: z.array(z.string().trim().min(1).max(40)).max(30),
  observedPrecipitates: z.array(SaltObservedPrecipitateSchema).max(8),
  observedGas: z.string().trim().max(80).optional(),
  activeSaltLabel: z.string().trim().max(100).optional(),
});

export const CrystallizationTelemetrySnapshotSchema = z.object({
  experiment: z.literal('crystallization'),
  ...BaseTelemetryFields,
  solute: CopilotSoluteSchema.optional(),
  temperatureC: z.number().min(-10).max(150),
  solventVolumeMl: z.number().min(0).max(500),
  burnerIntensity: z.enum(['off', 'low', 'high']),
  coolingMode: z.enum(['none', 'slow_bench', 'ice_bath']),
  isHotFiltered: z.boolean(),
  hasSeedCrystal: z.boolean(),
  hasColdWash: z.boolean(),
  undissolvedSoluteG: z.number().min(0).max(200),
  crystallizedMassG: z.number().min(0).max(200),
  filtrationStatus: z.enum(['idle', 'filtering', 'filtered']),
});

export const DistillationReceiverSummarySchema = z.object({
  id: z.enum(['forerun', 'heart', 'tail']),
  label: z.string().trim().min(1).max(40),
  volumeMl: z.number().min(0).max(250),
  refractiveIndex: z.number().min(1).max(2),
  avgHeadTempC: z.number().min(0).max(250),
});

export const DistillationTelemetrySnapshotSchema = z.object({
  experiment: z.literal('distillation'),
  ...BaseTelemetryFields,
  mixtureId: CopilotMixtureIdSchema.optional(),
  distillationMode: z.enum(['simple', 'fractional']),
  refluxRatio: z.number().min(0.5).max(10),
  heaterPowerPct: z.number().min(0).max(100),
  potTempC: z.number().min(0).max(250),
  headTempC: z.number().min(0).max(250),
  isCondenserWaterOn: z.boolean(),
  hasBoilingChips: z.boolean(),
  bumpingEvents: z.number().int().min(0).max(500),
  uncondensedVaporLossMl: z.number().min(0).max(500),
  activeReceiver: z.enum(['forerun', 'heart', 'tail']),
  totalDistilledMl: z.number().min(0).max(500).optional(),
  receiversSummary: z.array(DistillationReceiverSummarySchema).max(3),
});

export const LabTelemetrySnapshotSchema = z.discriminatedUnion('experiment', [
  TitrationTelemetrySnapshotSchema,
  SaltTelemetrySnapshotSchema,
  CrystallizationTelemetrySnapshotSchema,
  DistillationTelemetrySnapshotSchema,
]);

export type LabTelemetrySnapshot = z.infer<typeof LabTelemetrySnapshotSchema>;
export type TitrationTelemetrySnapshot = z.infer<typeof TitrationTelemetrySnapshotSchema>;
export type SaltTelemetrySnapshot = z.infer<typeof SaltTelemetrySnapshotSchema>;
export type CrystallizationTelemetrySnapshot = z.infer<typeof CrystallizationTelemetrySnapshotSchema>;
export type DistillationTelemetrySnapshot = z.infer<typeof DistillationTelemetrySnapshotSchema>;

export const BenchAlertSchema = z.object({
  id: z.string().trim().min(1).max(64),
  severity: z.enum(['info', 'warning', 'hazard']),
  summary: z.string().trim().min(1).max(180),
  socraticHint: z.string().trim().min(1).max(340),
  suggestedUiAction: z.string().trim().min(1).max(120).optional(),
});

export type BenchAlert = z.infer<typeof BenchAlertSchema>;

export const TitrationWorkflowConfigSchema = z.object({
  acidType: CopilotAcidTypeSchema.optional(),
  indicator: CopilotIndicatorSchema.optional(),
  startFlowMode: z.enum(['CLOSED', 'DROPWISE']).optional(),
  isStirring: z.boolean().optional(),
});

export const SaltWorkflowConfigSchema = z.object({
  presetId: CopilotSaltPresetIdSchema.optional(),
  bunsenMode: z.enum(['oxidizing', 'safety']).optional(),
  runFlameTest: z.boolean().optional(),
});

export const CrystallizationWorkflowConfigSchema = z.object({
  solute: CopilotSoluteSchema.optional(),
  burnerIntensity: z.enum(['off', 'low', 'high']).optional(),
});

export const DistillationWorkflowConfigSchema = z.object({
  mixtureId: CopilotMixtureIdSchema.optional(),
  apparatusMode: z.enum(['simple', 'fractional']).optional(),
  refluxRatio: z.number().min(0.5).max(10).optional(),
  addBoilingChips: z.boolean().optional(),
  condenserWaterOn: z.boolean().optional(),
  heaterPowerPct: z.number().min(0).max(80).optional(),
});

export const CopilotWorkflowConfigSchema = z.union([
  TitrationWorkflowConfigSchema,
  SaltWorkflowConfigSchema,
  CrystallizationWorkflowConfigSchema,
  DistillationWorkflowConfigSchema,
]);

export const CopilotWorkflowPlanSchema = z.object({
  targetExperiment: CopilotExperimentSchema,
  defaultMode: z.enum(['build_and_start', 'quick_start']),
  resetFirst: z.boolean(),
  examSafeAssemblyOnly: z.boolean().optional(),
  config: z
    .object({
      // Titration
      acidType: CopilotAcidTypeSchema.optional(),
      indicator: CopilotIndicatorSchema.optional(),
      startFlowMode: z.enum(['CLOSED', 'DROPWISE']).optional(),
      isStirring: z.boolean().optional(),
      // Salt
      presetId: CopilotSaltPresetIdSchema.optional(),
      bunsenMode: z.enum(['oxidizing', 'safety']).optional(),
      runFlameTest: z.boolean().optional(),
      // Crystallization
      solute: CopilotSoluteSchema.optional(),
      burnerIntensity: z.enum(['off', 'low', 'high']).optional(),
      // Distillation
      mixtureId: CopilotMixtureIdSchema.optional(),
      apparatusMode: z.enum(['simple', 'fractional']).optional(),
      refluxRatio: z.number().min(0.5).max(10).optional(),
      addBoilingChips: z.boolean().optional(),
      condenserWaterOn: z.boolean().optional(),
      heaterPowerPct: z.number().min(0).max(80).optional(),
    })
    .strict(),
  summary: z.string().trim().min(1).max(300),
});

export type CopilotWorkflowPlan = z.infer<typeof CopilotWorkflowPlanSchema>;

export const CopilotRequestSchema = z.object({
  experiment: CopilotExperimentSchema,
  question: z.string().trim().min(1).max(600),
  isUnknownExam: z.boolean(),
  telemetrySummary: z.string().trim().max(800).optional(),
  telemetrySnapshot: LabTelemetrySnapshotSchema.optional(),
  history: z.array(CopilotHistoryMessageSchema).max(8).optional(),
});

export type CopilotRequest = z.infer<typeof CopilotRequestSchema>;

export const CopilotResponseSchema = z.object({
  reply: z.string().trim().min(1).max(2000),
  followUpPrompts: z.array(z.string().trim().min(1).max(160)).min(1).max(4),
  examSafeMode: z.boolean(),
  source: z.enum(['gemini', 'offline_socratic']),
  detectedAlerts: z.array(BenchAlertSchema).max(6).optional(),
  proposedWorkflow: CopilotWorkflowPlanSchema.optional(),
});

export type CopilotResponse = z.infer<typeof CopilotResponseSchema>;
