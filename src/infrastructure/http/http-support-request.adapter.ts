import type {
  ListRequestsParams,
  PaginatedResult,
  SupportRequestPort,
} from '@application/ports/support-request.port'
import { DomainError } from '@domain/errors/domain-errors'
import type {
  CreateSupportRequestInput,
  SupportRequest,
  UpdateSupportRequestInput,
} from '@domain/models/support-request'

export class HttpSupportRequestAdapter implements SupportRequestPort {
  private readonly baseUrl: string

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/$/, '')
  }

  async list(
    params: ListRequestsParams,
    signal?: AbortSignal,
  ): Promise<PaginatedResult<SupportRequest>> {
    const query = new URLSearchParams({
      page: String(params.page),
      pageSize: String(params.pageSize),
      ...(params.search ? { search: params.search } : {}),
      ...(params.status ? { status: params.status } : {}),
      ...(params.priority ? { priority: params.priority } : {}),
      ...(params.sortBy ? { sortBy: params.sortBy } : {}),
      ...(params.sortOrder ? { sortOrder: params.sortOrder } : {}),
    })

    const response = await this.safeFetch(
      `${this.baseUrl}/support-requests?${query.toString()}`,
      {
        method: 'GET',
        ...(signal ? { signal } : {}),
      },
    )

    return this.parseJson<PaginatedResult<SupportRequest>>(response)
  }

  async getById(id: string, signal?: AbortSignal): Promise<SupportRequest> {
    const response = await this.safeFetch(
      `${this.baseUrl}/support-requests/${encodeURIComponent(id)}`,
      {
        method: 'GET',
        ...(signal ? { signal } : {}),
      },
    )

    return this.parseJson<SupportRequest>(response)
  }

  async create(
    input: CreateSupportRequestInput,
    idempotencyKey: string,
    signal?: AbortSignal,
  ): Promise<SupportRequest> {
    const response = await this.safeFetch(`${this.baseUrl}/support-requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(input),
      ...(signal ? { signal } : {}),
    })

    return this.parseJson<SupportRequest>(response)
  }

  async update(
    id: string,
    input: UpdateSupportRequestInput,
    idempotencyKey: string,
    signal?: AbortSignal,
  ): Promise<SupportRequest> {
    const response = await this.safeFetch(
      `${this.baseUrl}/support-requests/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify(input),
        ...(signal ? { signal } : {}),
      },
    )

    return this.parseJson<SupportRequest>(response)
  }

  private async safeFetch(url: string, init: RequestInit): Promise<Response> {
    let response: Response
    try {
      response = await fetch(url, init)
    } catch (error: unknown) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw error
      }
      throw new DomainError(
        'No fue posible conectar con el servidor. Tus cambios locales se conservaron.',
        'NETWORK_FAILURE',
        503,
      )
    }

    if (!response.ok) {
      throw this.mapHttpError(response)
    }
    return response
  }

  private async parseJson<T>(response: Response): Promise<T> {
    try {
      return (await response.json()) as T
    } catch {
      throw new DomainError(
        'La respuesta del servidor no tiene formato JSON válido.',
        'NETWORK_FAILURE',
        502,
      )
    }
  }

  private mapHttpError(response: Response): DomainError {
    if (response.status === 400) {
      return new DomainError('Datos inválidos enviados al servidor (400).', 'VALIDATION_ERROR', 400)
    }
    if (response.status === 404) {
      return new DomainError('La solicitud de soporte no existe (404).', 'NOT_FOUND', 404)
    }
    if (response.status === 409) {
      return new DomainError(
        'Conflicto de concurrencia: otro agente modificó esta solicitud (409).',
        'CONFLICT',
        409,
      )
    }
    return new DomainError(
      `Error del servidor (${String(response.status)}). Tus cambios locales se conservaron.`,
      'NETWORK_FAILURE',
      response.status,
    )
  }
}
