import { ExperimentType } from '../types/lab';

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

export interface CopilotRequestPayload {
  experiment: ExperimentType;
  question: string;
  isUnknownExam: boolean;
  telemetrySummary?: string;
  history?: CopilotMessage[];
}

export interface CopilotResponsePayload {
  reply: string;
  followUpPrompts: string[];
  examSafeMode: boolean;
  source: 'gemini' | 'offline_socratic';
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

  askLabCopilot(input: CopilotRequestPayload): Promise<CopilotResponsePayload> {
    return requestJson<CopilotResponsePayload>('/api/ai/copilot', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
};
