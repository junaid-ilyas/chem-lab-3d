import { AcidType, ExperimentType, FlowMode, IndicatorType } from '../types/lab';
import { CrystallizationSolute, CoolingMode, FiltrationStatus } from '../types/crystallization';
import { BinaryMixtureId, DistillationApparatusMode, ReceiverCutId } from '../types/distillation';
import { BunsenAirMode } from '../types/salt';

export type StorageMode = 'mongodb' | 'memory';

export interface UserPublic {
  id: string;
  name: string;
  email: string;
  role: 'student';
  createdAt: string;
}

export interface LabRunPayload {
  experiment: ExperimentType;
  title: string;
  mode: string;
  score?: number;
  grade?: string;
  integrityScore?: number;
  summary: string;
  payload?: Record<string, unknown>;
}

export interface LabRunRecord extends LabRunPayload {
  id: string;
  userId: string;
  createdAt: string;
  payload: Record<string, unknown>;
}

export interface AuthSessionResponse {
  user: UserPublic | null;
  storageMode: StorageMode;
}

export interface SaveRigPayload {
  experiment: ExperimentType;
  name: string;
  mode: 'pre_assembled' | 'build_rig';
  stagedIds: string[];
}

export interface SavedRigRecord extends SaveRigPayload {
  id: string;
  userId: string;
  updatedAt: string;
}

export interface CopilotMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface BaseLabTelemetrySnapshot {
  apparatusMode: 'pre_assembled' | 'build_rig';
  isRigReady: boolean;
  missingApparatusNames: string[];
  protocolStep: number;
  integrityScore: number;
}

export interface TitrationTelemetrySnapshot extends BaseLabTelemetrySnapshot {
  experiment: 'titration';
  acidType?: AcidType;
  dispensedVolumeMl: number;
  apparentVolumeMl: number;
  viewingAngleDeg: number;
  isEyeLevelAligned: boolean;
  currentPh?: number;
  indicator: IndicatorType;
  flowMode: FlowMode;
  isStirring: boolean;
  usedHalfDropTechnique: boolean;
  buretteRefillCount?: number;
  examDifficulty?: 'standard' | 'strict_optical';
}

export interface SaltObservedPrecipitate {
  colorHex: string;
  texture: string;
  label: string;
}

export interface SaltTelemetrySnapshot extends BaseLabTelemetrySnapshot {
  experiment: 'salt';
  activeTubeIndex: number;
  bunsenMode: BunsenAirMode;
  airVaneAngleDeg?: number;
  flameObservedLabel: string;
  hasFlameTested?: boolean;
  addedReagents: string[];
  observedPrecipitates: SaltObservedPrecipitate[];
  observedGas?: string;
  activeSaltLabel?: string;
}

export interface CrystallizationTelemetrySnapshot extends BaseLabTelemetrySnapshot {
  experiment: 'crystallization';
  solute?: CrystallizationSolute;
  temperatureC: number;
  solventVolumeMl: number;
  burnerIntensity: 'off' | 'low' | 'high';
  coolingMode: CoolingMode;
  isHotFiltered: boolean;
  hasSeedCrystal: boolean;
  hasColdWash: boolean;
  undissolvedSoluteG: number;
  crystallizedMassG: number;
  filtrationStatus: FiltrationStatus;
}

export interface DistillationReceiverSummary {
  id: ReceiverCutId;
  label: string;
  volumeMl: number;
  refractiveIndex: number;
  avgHeadTempC: number;
}

export interface DistillationTelemetrySnapshot extends BaseLabTelemetrySnapshot {
  experiment: 'distillation';
  mixtureId?: BinaryMixtureId;
  distillationMode: DistillationApparatusMode;
  refluxRatio: number;
  heaterPowerPct: number;
  potTempC: number;
  headTempC: number;
  isCondenserWaterOn: boolean;
  hasBoilingChips: boolean;
  bumpingEvents: number;
  uncondensedVaporLossMl: number;
  activeReceiver: ReceiverCutId;
  totalDistilledMl?: number;
  receiversSummary: DistillationReceiverSummary[];
}

export type LabTelemetrySnapshot =
  | TitrationTelemetrySnapshot
  | SaltTelemetrySnapshot
  | CrystallizationTelemetrySnapshot
  | DistillationTelemetrySnapshot;

export interface BenchAlert {
  id: string;
  severity: 'info' | 'warning' | 'hazard';
  summary: string;
  socraticHint: string;
  suggestedUiAction?: string;
}

export type SaltPresetId =
  | 'cuso4'
  | 'nacl'
  | 'na2co3'
  | 'bacl2'
  | 'cacl2'
  | 'kcl'
  | 'fecl3'
  | 'al2so43'
  | 'znso4'
  | 'nh4cl'
  | 'nano3'
  | 'blank';

export interface CopilotWorkflowConfig {
  // Titration
  acidType?: AcidType;
  indicator?: IndicatorType;
  startFlowMode?: 'CLOSED' | 'DROPWISE';
  isStirring?: boolean;
  // Salt
  presetId?: SaltPresetId;
  bunsenMode?: 'oxidizing' | 'safety';
  runFlameTest?: boolean;
  // Crystallization
  solute?: CrystallizationSolute;
  burnerIntensity?: 'off' | 'low' | 'high';
  // Distillation
  mixtureId?: BinaryMixtureId;
  apparatusMode?: DistillationApparatusMode;
  refluxRatio?: number;
  addBoilingChips?: boolean;
  condenserWaterOn?: boolean;
  heaterPowerPct?: number;
}

export type CopilotLaunchMode = 'build_and_start' | 'quick_start';

export interface CopilotWorkflowPlan {
  targetExperiment: ExperimentType;
  defaultMode: CopilotLaunchMode;
  resetFirst: boolean;
  examSafeAssemblyOnly?: boolean;
  config: CopilotWorkflowConfig;
  summary: string;
}

export interface CopilotRequestPayload {
  experiment: ExperimentType;
  question: string;
  isUnknownExam: boolean;
  telemetrySummary?: string;
  telemetrySnapshot?: LabTelemetrySnapshot;
  history?: CopilotMessage[];
}

export interface CopilotResponsePayload {
  reply: string;
  followUpPrompts: string[];
  examSafeMode: boolean;
  source: 'gemini' | 'offline_socratic';
  detectedAlerts?: BenchAlert[];
  proposedWorkflow?: CopilotWorkflowPlan;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed with status ${res.status}`;
    throw new Error(message);
  }
  return data as T;
}

export const apiClient = {
  getMe(): Promise<AuthSessionResponse> {
    return requestJson<AuthSessionResponse>('/api/auth/me', { method: 'GET' });
  },

  register(input: { name: string; email: string; password: string }): Promise<AuthSessionResponse> {
    return requestJson<AuthSessionResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  login(input: { email: string; password: string }): Promise<AuthSessionResponse> {
    return requestJson<AuthSessionResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  logout(): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  },

  updateProfile(name: string): Promise<AuthSessionResponse> {
    return requestJson<AuthSessionResponse>('/api/auth/me', {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    });
  },

  changePassword(currentPassword: string, newPassword: string): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  listLabRuns(): Promise<{ runs: LabRunRecord[]; storageMode: StorageMode }> {
    return requestJson<{ runs: LabRunRecord[]; storageMode: StorageMode }>('/api/runs', {
      method: 'GET',
    });
  },

  createLabRun(run: LabRunPayload): Promise<{ run: LabRunRecord }> {
    return requestJson<{ run: LabRunRecord }>('/api/runs', {
      method: 'POST',
      body: JSON.stringify(run),
    });
  },

  deleteLabRun(runId: string): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>(`/api/runs/${encodeURIComponent(runId)}`, {
      method: 'DELETE',
    });
  },

  getRunCertificateUrl(runId: string): string {
    return `/api/runs/${encodeURIComponent(runId)}/certificate`;
  },

  listSavedRigs(
    experiment?: ExperimentType
  ): Promise<{ rigs: SavedRigRecord[]; storageMode: StorageMode }> {
    const query = experiment ? `?experiment=${encodeURIComponent(experiment)}` : '';
    return requestJson<{ rigs: SavedRigRecord[]; storageMode: StorageMode }>(
      `/api/rigs${query}`,
      { method: 'GET' }
    );
  },

  createSavedRig(rig: SaveRigPayload): Promise<{ rig: SavedRigRecord }> {
    return requestJson<{ rig: SavedRigRecord }>('/api/rigs', {
      method: 'POST',
      body: JSON.stringify(rig),
    });
  },

  deleteSavedRig(rigId: string): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>(`/api/rigs/${encodeURIComponent(rigId)}`, {
      method: 'DELETE',
    });
  },

  getAiStatus(): Promise<{ online: boolean }> {
    return requestJson<{ online: boolean }>('/api/ai/status', {
      method: 'GET',
    });
  },

  askLabCopilot(input: CopilotRequestPayload): Promise<CopilotResponsePayload> {
    return requestJson<CopilotResponsePayload>('/api/ai/copilot', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
};
