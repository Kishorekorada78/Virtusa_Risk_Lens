import { API_BASE, type RiskLensApi } from '@/services/api/client'
import type {
  AuditEntry,
  DatasetSummary,
  DatasetUploadInput,
  DatasetUploadResult,
  DatasetValidationResult,
  EvidenceReport,
  HomeStats,
  MappingResponse,
  MemberDetail,
  OutreachPlan,
  Paged,
  PipelineState,
  Role,
  SessionUser,
  WorklistQuery,
} from '@/types/domain'

export interface StructuredApiErrorPayload {
  message?: string
  error?: string
  code?: string
  status?: number
  fieldErrors?: Record<string, string>
  details?: unknown
}

/** Structured error thrown by HTTP requests; never silently falls back to mock data. */
export class ApiError extends Error {
  readonly status: number
  readonly code?: string
  readonly fieldErrors?: Record<string, string>
  readonly details?: unknown

  constructor(
    message: string,
    options: {
      status: number
      code?: string
      fieldErrors?: Record<string, string>
      details?: unknown
    },
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = options.status
    this.code = options.code
    this.fieldErrors = options.fieldErrors
    this.details = options.details
  }
}

export type QueryParamValue = string | number | boolean | null | undefined

export function buildQuery(params: Record<string, QueryParamValue>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    search.set(key, String(value))
  }
  const qs = search.toString()
  return qs ? `?${qs}` : ''
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null
  const prefix = `${encodeURIComponent(name)}=`
  for (const part of document.cookie.split(';')) {
    const trimmed = part.trim()
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length))
    }
  }
  return null
}

function readCsrfHeader(): Record<string, string> {
  if (typeof document === 'undefined') return {}
  const metaToken = document.querySelector<HTMLMetaElement>('meta[name="_csrf"]')?.content
  const metaHeader = document.querySelector<HTMLMetaElement>('meta[name="_csrf_header"]')?.content
  if (metaToken && metaHeader) {
    return { [metaHeader]: metaToken }
  }
  const xsrfCookie = readCookie('XSRF-TOKEN')
  if (xsrfCookie) {
    return { 'X-XSRF-TOKEN': xsrfCookie }
  }
  return {}
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])
const CSRF_EXEMPT_PATHS = new Set(['/auth/login', '/auth/register'])

async function ensureCsrfHeaders(): Promise<Record<string, string>> {
  const existing = readCsrfHeader()
  if (Object.keys(existing).length > 0) return existing
  try {
    const res = await fetch(`${API_BASE}/auth/csrf`, {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    })
    if (res.ok) {
      const data = (await res.json()) as { token?: string; headerName?: string }
      if (data.token) {
        return { [data.headerName || 'X-XSRF-TOKEN']: data.token }
      }
    }
  } catch {
    // Fall through and let the main request surface any network error.
  }
  return readCsrfHeader()
}

async function parseError(res: Response, method: string, path: string): Promise<ApiError> {
  let payload: StructuredApiErrorPayload | null = null
  let rawText = ''
  try {
    rawText = await res.text()
    if (rawText) {
      payload = JSON.parse(rawText) as StructuredApiErrorPayload
    }
  } catch {
    // Non-JSON error body; fall back to status text / raw excerpt.
  }

  const message =
    payload?.message ||
    payload?.error ||
    (rawText && !payload && rawText.length < 240 ? rawText : '') ||
    `RiskLens API ${method} ${path} failed (${res.status}${res.statusText ? ` ${res.statusText}` : ''})`

  return new ApiError(message, {
    status: res.status,
    code: payload?.code,
    fieldErrors: payload?.fieldErrors,
    details: payload?.details ?? (payload ? undefined : rawText || undefined),
  })
}

export interface HttpRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown
  query?: Record<string, QueryParamValue>
}

async function request<T>(path: string, options: HttpRequestOptions = {}): Promise<T> {
  const { body, query, headers: customHeaders, method = 'GET', ...rest } = options
  const upperMethod = method.toUpperCase()
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData
  const url = `${API_BASE}${path}${query ? buildQuery(query) : ''}`

  const headers = new Headers(customHeaders)
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json')
  }
  if (!isFormData && body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (MUTATING_METHODS.has(upperMethod)) {
    const csrfHeaders = CSRF_EXEMPT_PATHS.has(path) ? readCsrfHeader() : await ensureCsrfHeaders()
    for (const [k, v] of Object.entries(csrfHeaders)) {
      if (!headers.has(k)) headers.set(k, v)
    }
  }

  const resolvedBody: BodyInit | undefined =
    body === undefined ? undefined : isFormData ? body : JSON.stringify(body)

  let res: Response
  try {
    res = await fetch(url, {
      method: upperMethod,
      credentials: 'include',
      headers,
      body: resolvedBody,
      ...rest,
    })
  } catch (err) {
    throw new ApiError(
      err instanceof Error ? `Network error reaching ${path}: ${err.message}` : `Network error reaching ${path}`,
      { status: 0, code: 'NETWORK_ERROR', details: err },
    )
  }

  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/') && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('risklens:unauthorized'))
    }
    throw await parseError(res, upperMethod, path)
  }

  if (res.status === 204 || res.status === 205 || res.headers.get('content-length') === '0') {
    return undefined as T
  }

  const text = await res.text()
  if (!text.trim()) {
    return undefined as T
  }
  return JSON.parse(text) as T
}

export const http = {
  get: <T>(path: string, query?: Record<string, QueryParamValue>) =>
    request<T>(path, { method: 'GET', query }),
  post: <T>(path: string, body?: unknown, query?: Record<string, QueryParamValue>) =>
    request<T>(path, { method: 'POST', body, query }),
  put: <T>(path: string, body?: unknown, query?: Record<string, QueryParamValue>) =>
    request<T>(path, { method: 'PUT', body, query }),
  patch: <T>(path: string, body?: unknown, query?: Record<string, QueryParamValue>) =>
    request<T>(path, { method: 'PATCH', body, query }),
  delete: <T = void>(path: string, query?: Record<string, QueryParamValue>) =>
    request<T>(path, { method: 'DELETE', query }),
}

/**
 * Typed HTTP implementation of RiskLensApi for the Java Spring Boot backend.
 * Enabled explicitly via `VITE_API_MODE=http`.
 */
export class HttpRiskLensApi implements RiskLensApi {
  getHomeStats(): Promise<HomeStats> {
    return http.get<HomeStats>('/home')
  }

  getPipeline(): Promise<PipelineState> {
    return http.get<PipelineState>('/pipeline')
  }

  listMembers(query: WorklistQuery): Promise<Paged<MemberDetail>> {
    return http.get<Paged<MemberDetail>>('/members', {
      tier: query.tier && query.tier !== 'all' ? query.tier : undefined,
      status: query.status && query.status !== 'all' ? query.status : undefined,
      q: query.q?.trim() || undefined,
      sort: query.sort,
      page: query.page,
      pageSize: query.pageSize,
    })
  }

  getMember(id: string): Promise<MemberDetail> {
    return http.get<MemberDetail>(`/members/${encodeURIComponent(id)}`)
  }

  markReviewed(id: string): Promise<MemberDetail> {
    return http.post<MemberDetail>(`/members/${encodeURIComponent(id)}/review`)
  }

  assignOutreach(id: string, plan: OutreachPlan): Promise<MemberDetail> {
    return http.post<MemberDetail>(`/members/${encodeURIComponent(id)}/outreach`, plan)
  }

  addNote(id: string, body: string): Promise<MemberDetail> {
    return http.post<MemberDetail>(`/members/${encodeURIComponent(id)}/notes`, { body })
  }

  listCareManagers(): Promise<string[]> {
    return http.get<string[]>('/care-managers')
  }

  getMapping(): Promise<MappingResponse> {
    return http.get<MappingResponse>('/mapping')
  }

  updateMappingField(fieldId: string, patch: { target?: string; approved?: boolean }): Promise<MappingResponse> {
    return http.patch<MappingResponse>(`/mapping/${encodeURIComponent(fieldId)}`, patch)
  }

  approveMappingField(fieldId: string, approved: boolean): Promise<MappingResponse> {
    return http.post<MappingResponse>(`/mapping/${encodeURIComponent(fieldId)}/approve`, { approved })
  }

  updateValueRule(ruleId: string, targetValue: string): Promise<MappingResponse> {
    return http.patch<MappingResponse>(`/mapping/value-rules/${encodeURIComponent(ruleId)}`, { targetValue })
  }

  approveMapping(): Promise<PipelineState> {
    return http.post<PipelineState>('/mapping/approve')
  }

  validateDataset(file: File): Promise<DatasetValidationResult> {
    const formData = new FormData()
    formData.append('file', file)
    return http.post<DatasetValidationResult>('/datasets/validate', formData)
  }

  uploadDataset(input: DatasetUploadInput): Promise<DatasetUploadResult> {
    const formData = new FormData()
    formData.append('file', input.file)
    formData.append('name', input.name)
    formData.append('managerId', input.managerId)
    if (input.customer) formData.append('customer', input.customer)
    if (input.description) formData.append('description', input.description)
    if (input.effectiveDate) formData.append('effectiveDate', input.effectiveDate)
    return http.post<DatasetUploadResult>('/datasets', formData)
  }

  async getCurrentDataset(): Promise<DatasetSummary | null> {
    return (await http.get<DatasetSummary | null>('/datasets/current')) ?? null
  }

  getEvidence(): Promise<EvidenceReport> {
    return http.get<EvidenceReport>('/evidence')
  }

  listAudit(): Promise<AuditEntry[]> {
    return http.get<AuditEntry[]>('/audit')
  }

  setCapacity(value: number): Promise<number> {
    return http.put<number>('/settings/capacity', { value })
  }
}

export const httpApi: RiskLensApi = new HttpRiskLensApi()

export const httpPublic = {
  evidence: (): Promise<EvidenceReport> => http.get<EvidenceReport>('/public/evidence'),
}

export const httpAuth = {
  me: (): Promise<SessionUser> => http.get<SessionUser>('/auth/me'),
  csrf: (): Promise<{ token: string; headerName: string }> => http.get('/auth/csrf'),
  login: (payload: { role: Role; email: string; password: string; keepSignedIn?: boolean }): Promise<SessionUser> =>
    http.post<SessionUser>('/auth/login', payload),
  register: (payload: {
    fullName: string
    email: string
    organisation: string
    password: string
    role?: Role
  }): Promise<SessionUser> => http.post<SessionUser>('/auth/register', payload),
  logout: (): Promise<void> => http.post<void>('/auth/logout'),
}

export interface CareManagerAccessRequest {
  id: string
  fullName: string
  email: string
  createdAt: string
}

export const httpAccessRequests = {
  list: (): Promise<CareManagerAccessRequest[]> => http.get('/access-requests'),
  decide: (id: string, decision: 'approve' | 'reject', ward?: number): Promise<{ status: string }> =>
    http.post(`/access-requests/${id}/${decision}${ward ? `?ward=${ward}` : ""}`, {}),
}

/** Example of the shape a paginated Spring response should take. */
export type SpringPaged<T> = Paged<T> & { query: WorklistQuery }
