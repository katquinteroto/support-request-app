import type {
  ListRequestsParams,
  PaginatedResult,
  SupportRequestPort,
} from '@application/ports/support-request.port'
import { DomainError } from '@domain/errors/domain-errors'
import {
  PRIORITY_WEIGHT,
  type CreateSupportRequestInput,
  type SupportRequest,
  type UpdateSupportRequestInput,
} from '@domain/models/support-request'
import { INITIAL_SUPPORT_REQUESTS } from './seed-data'

export type SimulatedErrorStatus = 400 | 404 | 500 | null

export interface InMemoryAdapterOptions {
  readonly latencyMs?: number
  readonly initialData?: readonly SupportRequest[]
  readonly nextErrorStatus?: SimulatedErrorStatus
}

export class InMemorySupportRequestAdapter implements SupportRequestPort {
  private store: SupportRequest[]
  private latencyMs: number
  private nextErrorStatus: SimulatedErrorStatus
  private readonly idempotencyCache = new Map<string, SupportRequest>()
  private readonly inFlight = new Map<string, Promise<SupportRequest>>()

  constructor(options: InMemoryAdapterOptions = {}) {
    this.store = [...(options.initialData ?? INITIAL_SUPPORT_REQUESTS)]
    this.latencyMs = options.latencyMs ?? 250
    this.nextErrorStatus = options.nextErrorStatus ?? null
  }

  public setLatency(ms: number): void {
    this.latencyMs = Math.max(0, ms)
  }

  public simulateNextError(status: SimulatedErrorStatus): void {
    this.nextErrorStatus = status
  }

  async list(
    params: ListRequestsParams,
    signal?: AbortSignal,
  ): Promise<PaginatedResult<SupportRequest>> {
    await this.delay(signal)
    this.consumeSimulatedError()

    const filtered = this.applyFilters(this.store, params)
    const sorted = this.applySorting(filtered, params.sortBy, params.sortOrder)

    const total = sorted.length
    const totalPages = Math.max(1, Math.ceil(total / params.pageSize))
    const safePage = Math.min(params.page, totalPages)
    const start = (safePage - 1) * params.pageSize
    const items = sorted.slice(start, start + params.pageSize).map((item) => ({ ...item }))

    return {
      items,
      total,
      page: safePage,
      pageSize: params.pageSize,
      totalPages,
    }
  }

  async getById(id: string, signal?: AbortSignal): Promise<SupportRequest> {
    await this.delay(signal)
    this.consumeSimulatedError()

    const found = this.store.find((item) => item.id === id)
    if (!found) {
      throw new DomainError(`No se encontró la solicitud con ID "${id}".`, 'NOT_FOUND', 404)
    }
    return { ...found }
  }

  async create(
    input: CreateSupportRequestInput,
    idempotencyKey: string,
    signal?: AbortSignal,
  ): Promise<SupportRequest> {
    return this.runIdempotent(`create:${idempotencyKey}`, async () => {
      await this.delay(signal)

      if (input.title.includes('[SIMULATE_500]')) {
        throw new DomainError('Fallo interno simulado en el servidor.', 'NETWORK_FAILURE', 500)
      }
      if (input.title.includes('[SIMULATE_400]')) {
        throw new DomainError(
          'Rechazo de validación simulado en el servidor.',
          'VALIDATION_ERROR',
          400,
        )
      }
      this.consumeSimulatedError()

      const now = new Date().toISOString()
      const created: SupportRequest = {
        id: `req-${String(1000 + this.store.length + 1)}`,
        title: input.title,
        description: input.description,
        customer: input.customer,
        priority: input.priority,
        status: 'open',
        ...(input.assignedTo !== undefined ? { assignedTo: input.assignedTo } : {}),
        createdAt: now,
        updatedAt: now,
      }

      this.store = [created, ...this.store]
      return created
    })
  }

  async update(
    id: string,
    input: UpdateSupportRequestInput,
    idempotencyKey: string,
    signal?: AbortSignal,
  ): Promise<SupportRequest> {
    return this.runIdempotent(`update:${id}:${idempotencyKey}`, async () => {
      await this.delay(signal)
      this.consumeSimulatedError()

      const index = this.store.findIndex((item) => item.id === id)
      const existing = index >= 0 ? this.store[index] : undefined
      if (!existing) {
        throw new DomainError(`No se encontró la solicitud con ID "${id}".`, 'NOT_FOUND', 404)
      }

      const updated: SupportRequest = {
        ...existing,
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        ...(input.assignedTo !== undefined ? { assignedTo: input.assignedTo } : {}),
        updatedAt: new Date().toISOString(),
      }

      this.store[index] = updated
      return updated
    })
  }

  private async runIdempotent(
    cacheKey: string,
    work: () => Promise<SupportRequest>,
  ): Promise<SupportRequest> {
    const cached = this.idempotencyCache.get(cacheKey)
    if (cached) {
      return { ...cached }
    }

    const pending = this.inFlight.get(cacheKey)
    if (pending) {
      const result = await pending
      return { ...result }
    }

    const promise = work()
      .then((result) => {
        this.idempotencyCache.set(cacheKey, result)
        return result
      })
      .finally(() => {
        this.inFlight.delete(cacheKey)
      })

    this.inFlight.set(cacheKey, promise)
    const completed = await promise
    return { ...completed }
  }

  private applyFilters(
    source: readonly SupportRequest[],
    params: ListRequestsParams,
  ): SupportRequest[] {
    let filtered = [...source]

    if (params.search && params.search.length > 0) {
      const term = params.search.toLowerCase()
      filtered = filtered.filter(
        (item) =>
          item.title.toLowerCase().includes(term) ||
          item.customer.toLowerCase().includes(term) ||
          item.id.toLowerCase().includes(term),
      )
    }

    if (params.status) {
      filtered = filtered.filter((item) => item.status === params.status)
    }

    if (params.priority) {
      filtered = filtered.filter((item) => item.priority === params.priority)
    }

    return filtered
  }

  private applySorting(
    source: readonly SupportRequest[],
    sortBy: ListRequestsParams['sortBy'] = 'createdAt',
    sortOrder: ListRequestsParams['sortOrder'] = 'desc',
  ): SupportRequest[] {
    const multiplier = sortOrder === 'asc' ? 1 : -1
    return [...source].sort((a, b) => {
      if (sortBy === 'priority') {
        return (PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]) * multiplier
      }
      return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * multiplier
    })
  }

  private consumeSimulatedError(): void {
    if (this.nextErrorStatus === null) {
      return
    }

    const status = this.nextErrorStatus
    this.nextErrorStatus = null

    if (status === 400) {
      throw new DomainError(
        'Solicitud malformada o datos rechazados por el servidor (400).',
        'VALIDATION_ERROR',
        400,
      )
    }
    if (status === 404) {
      throw new DomainError(
        'El recurso solicitado no existe o fue eliminado (404).',
        'NOT_FOUND',
        404,
      )
    }
    throw new DomainError(
      'Error interno del servidor (500). Tus cambios locales se conservaron.',
      'NETWORK_FAILURE',
      500,
    )
  }

  private delay(signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) {
      return Promise.reject(new DOMException('La operación fue cancelada.', 'AbortError'))
    }

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        signal?.removeEventListener('abort', onAbort)
        resolve()
      }, this.latencyMs)

      const onAbort = (): void => {
        clearTimeout(timer)
        reject(new DOMException('La operación fue cancelada.', 'AbortError'))
      }

      signal?.addEventListener('abort', onAbort, { once: true })
    })
  }
}
