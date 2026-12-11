import type {
  CreateSupportRequestInput,
  RequestPriority,
  RequestStatus,
  SupportRequest,
  UpdateSupportRequestInput,
} from '@domain/models/support-request'

export interface ListRequestsParams {
  page: number
  pageSize: number
  search?: string
  status?: RequestStatus
  priority?: RequestPriority
  sortBy?: 'createdAt' | 'priority'
  sortOrder?: 'asc' | 'desc'
}

export interface PaginatedResult<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface SupportRequestPort {
  list(params: ListRequestsParams, signal?: AbortSignal): Promise<PaginatedResult<SupportRequest>>
  getById(id: string, signal?: AbortSignal): Promise<SupportRequest>
  create(
    input: CreateSupportRequestInput,
    idempotencyKey: string,
    signal?: AbortSignal,
  ): Promise<SupportRequest>
  update(
    id: string,
    input: UpdateSupportRequestInput,
    idempotencyKey: string,
    signal?: AbortSignal,
  ): Promise<SupportRequest>
}
