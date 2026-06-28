// Backend API client. Base URL comes from EXPO_PUBLIC_BACKEND_URL (.env).
// All routes are prefixed with /api per ingress rules.

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL;
const API = `${BASE}/api`;

export type UpscaleModel = {
  id: string;
  fal_model: string;
  name: string;
  desc: string;
  scale: number;
  size_mb: number;
  recommended: boolean;
};

export type Job = {
  id: string;
  name: string;
  model_id: string;
  model_name: string;
  scale: number;
  face: boolean;
  status: "queued" | "processing" | "done" | "failed";
  progress: number;
  result_url?: string | null;
  result_width?: number | null;
  result_height?: number | null;
  source_url?: string | null;
  source_width?: number | null;
  source_height?: number | null;
  error?: string | null;
  created_at: string;
  updated_at: string;
};

async function req<T>(path: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  if (!res.ok) {
    let msg = `Erro ${res.status}`;
    try {
      const j = await res.json();
      msg = j.detail || msg;
    } catch {
      // ignore parse error
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export type CreateJobBody = {
  name: string;
  image_base64: string;
  model_id: string;
  scale: number;
  face: boolean;
  source_width?: number;
  source_height?: number;
};

export const api = {
  health: () => req<{ app: string; status: string; fal_configured: boolean }>("/"),
  models: () => req<UpscaleModel[]>("/models"),
  createJob: (body: CreateJobBody) =>
    req<Job>("/jobs", { method: "POST", body: JSON.stringify(body) }),
  listJobs: () => req<Job[]>("/jobs"),
  getJob: (id: string) => req<Job>(`/jobs/${id}`),
  retryJob: (id: string) => req<Job>(`/jobs/${id}/retry`, { method: "POST" }),
  deleteJob: (id: string) => req<{ deleted: boolean }>(`/jobs/${id}`, { method: "DELETE" }),
};
