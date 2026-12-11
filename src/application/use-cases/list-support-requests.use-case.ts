import type { SupportRequest } from '@domain/models/support-request'
import type {
  ListRequestsParams,
  PaginatedResult,
  SupportRequestPort,
} from '../ports/support-request.port'

export class ListSupportRequestsUseCase {
  private readonly repository: SupportRequestPort

  constructor(repository: SupportRequestPort) {
    this.repository = repository
  }

  async execute(
    params: ListRequestsParams,
    signal?: AbortSignal,
  ): Promise<PaginatedResult<SupportRequest>> {
    const normalizedParams: ListRequestsParams = {
      ...params,
      page: Math.max(1, Math.floor(params.page)),
      pageSize: Math.min(50, Math.max(1, Math.floor(params.pageSize))),
      ...(params.search !== undefined ? { search: params.search.trim() } : {}),
    }

    return this.repository.list(normalizedParams, signal)
  }
}
