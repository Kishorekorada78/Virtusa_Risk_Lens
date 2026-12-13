import type { RiskLensApi } from '@/services/api/client'
import { httpApi } from '@/services/api/http'

export type ApiMode = 'http'

/**
 * Live Spring Boot REST API client backed by Neon Postgres and FastAPI ML scoring.
 */
export const API_MODE: ApiMode = 'http'
export const IS_MOCK_MODE = false

export const api: RiskLensApi = httpApi
