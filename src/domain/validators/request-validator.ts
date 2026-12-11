import { DomainError, type SupportRequestField } from '../errors/domain-errors'
import type {
  CreateSupportRequestInput,
  RequestPriority,
  RequestStatus,
  UpdateSupportRequestInput,
} from '../models/support-request'

const VALID_PRIORITIES: readonly RequestPriority[] = ['low', 'medium', 'high', 'critical']
const VALID_STATUSES: readonly RequestStatus[] = ['open', 'in_progress', 'resolved', 'closed']

type MutableFieldErrors = Partial<Record<SupportRequestField, string>>

function validateLength(
  value: string | undefined,
  min: number,
  max: number,
  minMessage: string,
  maxMessage: string,
): string | undefined {
  const trimmed = value?.trim() ?? ''
  if (trimmed.length < min) {
    return minMessage
  }
  if (trimmed.length > max) {
    return maxMessage
  }
  return undefined
}

export function validateCreateRequest(input: CreateSupportRequestInput): void {
  const errors: MutableFieldErrors = {}

  const titleError = validateLength(
    input.title,
    5,
    120,
    'El título debe tener al menos 5 caracteres.',
    'El título no puede superar los 120 caracteres.',
  )
  if (titleError) {
    errors.title = titleError
  }

  const descError = validateLength(
    input.description,
    15,
    2000,
    'La descripción debe detallar el problema (mínimo 15 caracteres).',
    'La descripción no puede superar los 2000 caracteres.',
  )
  if (descError) {
    errors.description = descError
  }

  const customerError = validateLength(
    input.customer,
    2,
    100,
    'El nombre del cliente es obligatorio.',
    'El nombre del cliente no puede superar los 100 caracteres.',
  )
  if (customerError) {
    errors.customer = customerError
  }

  if (!VALID_PRIORITIES.includes(input.priority)) {
    errors.priority = 'La prioridad seleccionada no es válida.'
  }

  if (input.assignedTo !== undefined && input.assignedTo.trim().length > 80) {
    errors.assignedTo = 'El nombre del responsable no puede superar 80 caracteres.'
  }

  if (Object.keys(errors).length > 0) {
    throw new DomainError(
      'Datos inválidos para crear la solicitud.',
      'VALIDATION_ERROR',
      400,
      errors,
    )
  }
}

export function validateUpdateRequest(input: UpdateSupportRequestInput): void {
  const errors: MutableFieldErrors = {}

  const hasChanges =
    input.status !== undefined || input.priority !== undefined || input.assignedTo !== undefined

  if (!hasChanges) {
    throw new DomainError(
      'Debes enviar al menos un campo para actualizar.',
      'VALIDATION_ERROR',
      400,
    )
  }

  if (input.status !== undefined && !VALID_STATUSES.includes(input.status)) {
    errors.status = 'El estado seleccionado no es válido.'
  }

  if (input.priority !== undefined && !VALID_PRIORITIES.includes(input.priority)) {
    errors.priority = 'La prioridad seleccionada no es válida.'
  }

  if (input.assignedTo !== undefined && input.assignedTo.trim().length > 80) {
    errors.assignedTo = 'El nombre del responsable no puede superar 80 caracteres.'
  }

  if (Object.keys(errors).length > 0) {
    throw new DomainError(
      'Datos inválidos para actualizar la solicitud.',
      'VALIDATION_ERROR',
      400,
      errors,
    )
  }
}
