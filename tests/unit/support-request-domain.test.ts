import { describe, expect, it } from 'vitest'
import { DomainError } from '@domain/errors/domain-errors'
import { canTransitionStatus } from '@domain/models/support-request'
import { validateCreateRequest } from '@domain/validators/request-validator'

describe('Reglas de dominio de SupportRequest', () => {
  it('permite transiciones válidas del ciclo de vida del ticket', () => {
    expect(canTransitionStatus('open', 'in_progress')).toBe(true)
    expect(canTransitionStatus('in_progress', 'resolved')).toBe(true)
    expect(canTransitionStatus('resolved', 'closed')).toBe(true)
    expect(canTransitionStatus('resolved', 'in_progress')).toBe(true)
  })

  it('bloquea transiciones inválidas como reabrir un ticket cerrado', () => {
    expect(canTransitionStatus('closed', 'open')).toBe(false)
    expect(canTransitionStatus('closed', 'in_progress')).toBe(false)
    expect(canTransitionStatus('open', 'resolved')).toBe(false)
  })

  it('valida campos obligatorios y longitudes mínimas al crear solicitud', () => {
    expect(() => {
      validateCreateRequest({
        title: 'Bug',
        description: 'Muy corto',
        customer: '',
        priority: 'high',
      })
    }).toThrow(DomainError)
  })
})
