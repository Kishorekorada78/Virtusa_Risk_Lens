import { API_BASE, type RiskLensApi } from '@/services/api/client'
import type { Paged, WorklistQuery } from '@/types/domain'

/**
 * Fetch-based client for the future Spring Boot backend. It is intentionally
 * NOT wired into the UI yet — the mock API implements the same interface.
 * When the backend is ready, implement `HttpRiskLensApi implements RiskLensApi`
 * using these helpers and export it from `services/api/index.ts`.
 */
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  })
  if (!res.ok) {
    throw new Error(`RiskLens API ${init?.method ?? 'GET'} ${path} failed: ${res.status}`)
  }
  return (await res.json()) as T
}

export const http = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'PUT', body: body === undefined ? undefined : JSON.stringify(body) }),
}

/** Example of the shape a paginated Spring response should take. */
export type SpringPaged<T> = Paged<T> & { query: WorklistQuery }
