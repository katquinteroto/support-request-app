import { beforeEach, describe, expect, it } from 'vitest'
import { CreateSupportRequestUseCase } from '@application/use-cases/create-support-request.use-case'
import { GetSupportRequestUseCase } from '@application/use-cases/get-support-request.use-case'
import { ListSupportRequestsUseCase } from '@application/use-cases/list-support-requests.use-case'
import { UpdateSupportRequestUseCase } from '@application/use-cases/update-support-request.use-case'
import { DomainError } from '@domain/errors/domain-errors'
import type { CreateSupportRequestInput } from '@domain/models/support-request'
import { InMemorySupportRequestAdapter } from '@infrastructure/mock/in-memory-support-request.adapter'

describe('Casos de uso de SupportRequest + InMemoryAdapter', () => {
  let adapter: InMemorySupportRequestAdapter
  let listUseCase: ListSupportRequestsUseCase
  let getUseCase: GetSupportRequestUseCase
  let createUseCase: CreateSupportRequestUseCase
  let updateUseCase: UpdateSupportRequestUseCase

  beforeEach(() => {
    adapter = new InMemorySupportRequestAdapter({ latencyMs: 10 })
    listUseCase = new ListSupportRequestsUseCase(adapter)
    getUseCase = new GetSupportRequestUseCase(adapter)
    createUseCase = new CreateSupportRequestUseCase(adapter)
    updateUseCase = new UpdateSupportRequestUseCase(adapter)
  })

  it('filtra por estado, prioridad y término de búsqueda con paginación', async () => {
    const result = await listUseCase.execute({
      page: 1,
      pageSize: 10,
      status: 'open',
      priority: 'high',
      search: 'CSV',
    })

    expect(result.total).toBe(1)
    expect(result.items[0]?.id).toBe('req-1002')
  })

  it('garantiza idempotencia al reintentar create con la misma X-Idempotency-Key', async () => {
    const key = 'idem-key-create-001'
    const payload: CreateSupportRequestInput = {
      title: 'Falla de sincronización en módulo contable',
      description: 'Al cerrar el mes se duplican los comprobantes de egreso.',
      customer: 'Grupo Empresarial Sur',
      priority: 'high',
    }

    const first = await createUseCase.execute(payload, key)
    const retry = await createUseCase.execute(payload, key)
    const all = await listUseCase.execute({ page: 1, pageSize: 20 })

    expect(first.id).toBe(retry.id)
    expect(all.total).toBe(6) // 5 initial records + 1 created (not duplicated)
  })

  it('rechaza actualización si la transición de estado viola reglas de negocio', async () => {
    const current = await getUseCase.execute('req-1004') // status: closed

    await expect(
      updateUseCase.execute(current, { status: 'open' }, 'idem-key-upd-001'),
    ).rejects.toMatchObject({
      code: 'INVALID_TRANSITION',
      statusCode: 400,
    })
  })

  it('propaga errores simulados 500, 404 y 400 sin corromper el estado', async () => {
    adapter.simulateNextError(500)
    await expect(listUseCase.execute({ page: 1, pageSize: 10 })).rejects.toMatchObject({
      statusCode: 500,
    })

    adapter.simulateNextError(404)
    await expect(getUseCase.execute('req-1001')).rejects.toMatchObject({
      statusCode: 404,
    })

    const current = await getUseCase.execute('req-1001')
    adapter.simulateNextError(400)
    await expect(
      updateUseCase.execute(current, { priority: 'low' }, 'idem-key-upd-002'),
    ).rejects.toBeInstanceOf(DomainError)

    const unchanged = await getUseCase.execute('req-1001')
    expect(unchanged.priority).toBe(current.priority)
  })

  it('cancela peticiones en vuelo cuando se dispara AbortController', async () => {
    adapter.setLatency(150)
    const controller = new AbortController()

    const promise = listUseCase.execute({ page: 1, pageSize: 10 }, controller.signal)
    controller.abort()

    await expect(promise).rejects.toThrow(/cancelada/i)
  })
})
