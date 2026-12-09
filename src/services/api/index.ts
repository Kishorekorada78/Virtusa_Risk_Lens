import type { RiskLensApi } from '@/services/api/client'
import { mockApi } from '@/services/api/mock'

/**
 * Single swap point. Today: in-memory mock with fake latency.
 * Tomorrow: an `HttpRiskLensApi` implemented with `services/api/http.ts`
 * against the Java Spring Boot REST API — same interface, no UI changes.
 */
export const api: RiskLensApi = mockApi
