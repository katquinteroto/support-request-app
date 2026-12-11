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

  it('reporta fieldErrors específicos por cada campo inválido en validateCreateRequest', () => {
    try {
      validateCreateRequest({
        title: 'Bug',
        description: 'Muy corto',
        customer: '',
        priority: 'high',
      })
      expect.fail('Debió lanzar DomainError')
    } catch (error: unknown) {
      expect(error).toBeInstanceOf(DomainError)
      if (error instanceof DomainError) {
        expect(error.code).toBe('VALIDATION_ERROR')
        expect(error.fieldErrors?.title).toBeDefined()
        expect(error.fieldErrors?.description).toBeDefined()
        expect(error.fieldErrors?.customer).toBeDefined()
      }
    }
  })
})
