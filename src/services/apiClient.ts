import { AIReportData, AcidType, ExperimentType, FlowMode, IndicatorType } from '../types/lab';
import { CrystallizationSolute, CoolingMode, FiltrationStatus } from '../types/crystallization';
import { BinaryMixtureId, DistillationApparatusMode, ReceiverCutId } from '../types/distillation';
import { BunsenAirMode } from '../types/salt';

export type StorageMode = 'mongodb' | 'memory';
export type UserRole = 'user';

export interface UserPublic {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
  emailVerifiedAt?: string | null;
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
  needsRefresh?: boolean;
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

const CSRF_COOKIE_NAME = 'chemlab_csrf';
const MUTATING_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);
const AUTH_REFRESH_SKIP_PATHS = new Set([
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/refresh',
  '/api/auth/logout',
  '/api/auth/change-password',
]);

let csrfInFlight: Promise<string | null> | null = null;
let refreshInFlight: Promise<AuthSessionResponse> | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(cb: (() => void) | null): void {
  unauthorizedHandler = cb;
}

function shouldSkipAuthRefresh(url: string, method: string): boolean {
  const pathname = url.split('?')[0];
  if (AUTH_REFRESH_SKIP_PATHS.has(pathname)) return true;
  if (pathname === '/api/auth/me' && method === 'DELETE') return true;
  return false;
}

function isCsrfTokenError(status: number, message: string): boolean {
  return status === 403 && /csrf token/i.test(message);
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined' || !document.cookie) return null;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      const val = part.slice(idx + 1).trim();
      try {
        return decodeURIComponent(val);
      } catch {
        return val;
      }
    }
  }
  return null;
}

function fetchCsrfToken(): Promise<string | null> {
  if (!csrfInFlight) {
    csrfInFlight = (async () => {
      try {
        const res = await fetch('/api/auth/csrf', {
          method: 'GET',
          credentials: 'same-origin',
        });
        if (!res.ok) return null;
        const data = (await res.json().catch(() => ({}))) as { csrfToken?: string };
        return typeof data.csrfToken === 'string' ? data.csrfToken : readCookie(CSRF_COOKIE_NAME);
      } catch {
        return null;
      } finally {
        csrfInFlight = null;
      }
    })();
  }
  return csrfInFlight;
}

async function getCsrfToken(forceRefresh = false): Promise<string | null> {
  if (!forceRefresh) {
    const existing = readCookie(CSRF_COOKIE_NAME);
    if (existing && /^[a-f0-9]{64}$/i.test(existing)) {
      return existing;
    }
  }
  return fetchCsrfToken();
}

interface RequestOptions {
  skipAuthRefresh?: boolean;
  hasRetriedCsrf?: boolean;
  hasRetriedAuth?: boolean;
}

async function requestJson<T>(
  url: string,
  init?: RequestInit,
  options: RequestOptions = {}
): Promise<T> {
  const method = (init?.method ?? 'GET').toUpperCase();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init?.headers as Record<string, string> | undefined) ?? {}),
  };

  if (MUTATING_METHODS.has(method)) {
    const csrfToken = await getCsrfToken(false);
    if (csrfToken) {
      headers['X-CSRF-Token'] = csrfToken;
    }
  }

  const res = await fetch(url, {
    ...init,
    credentials: 'same-origin',
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed with status ${res.status}`;

    if (
      MUTATING_METHODS.has(method) &&
      !options.hasRetriedCsrf &&
      isCsrfTokenError(res.status, message)
    ) {
      const refreshedCsrf = await getCsrfToken(true);
      if (refreshedCsrf) {
        return requestJson<T>(url, init, { ...options, hasRetriedCsrf: true });
      }
    }

    if (
      res.status === 401 &&
      !options.skipAuthRefresh &&
      !options.hasRetriedAuth &&
      !shouldSkipAuthRefresh(url, method)
    ) {
      let refreshSucceeded = false;
      try {
        const refreshed = await apiClient.refreshTokens();
        refreshSucceeded = Boolean(refreshed.user);
      } catch {
        refreshSucceeded = false;
      }

      if (refreshSucceeded) {
        return requestJson<T>(url, init, { ...options, hasRetriedAuth: true });
      }
      unauthorizedHandler?.();
    }

    throw new Error(message);
  }
  return data as T;
}

export const apiClient = {
  getMe(): Promise<AuthSessionResponse> {
    return requestJson<AuthSessionResponse>('/api/auth/me', { method: 'GET' });
  },

  refreshTokens(): Promise<AuthSessionResponse> {
    if (!refreshInFlight) {
      refreshInFlight = requestJson<AuthSessionResponse>(
        '/api/auth/refresh',
        { method: 'POST' },
        { skipAuthRefresh: true }
      ).finally(() => {
        refreshInFlight = null;
      });
    }
    return refreshInFlight;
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

  deleteAccount(currentPassword: string): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>('/api/auth/me', {
      method: 'DELETE',
      body: JSON.stringify({ currentPassword }),
    });
  },

  evaluateTitration(payload: Record<string, unknown>): Promise<AIReportData> {
    return requestJson<AIReportData>('/api/ai/evaluate-titration', {
      method: 'POST',
      body: JSON.stringify(payload),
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
