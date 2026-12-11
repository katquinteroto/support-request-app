import { DomainError } from '../errors/domain-errors'
import type {
  CreateSupportRequestInput,
  RequestPriority,
  RequestStatus,
  UpdateSupportRequestInput,
} from '../models/support-request'

const VALID_PRIORITIES: readonly RequestPriority[] = ['low', 'medium', 'high', 'critical']
const VALID_STATUSES: readonly RequestStatus[] = ['open', 'in_progress', 'resolved', 'closed']

export function validateCreateRequest(input: CreateSupportRequestInput): void {
  const errors: Record<string, string> = {}

  if (!input.title || input.title.trim().length < 5) {
    errors.title = 'El título debe tener al menos 5 caracteres.'
  } else if (input.title.trim().length > 120) {
    errors.title = 'El título no puede superar los 120 caracteres.'
  }

  if (!input.description || input.description.trim().length < 15) {
    errors.description = 'La descripción debe detallar el problema (mínimo 15 caracteres).'
  }

  if (!input.customer || input.customer.trim().length < 2) {
    errors.customer = 'El nombre del cliente es obligatorio.'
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
  const errors: Record<string, string> = {}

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

  if (Object.keys(errors).length > 0) {
    throw new DomainError(
      'Datos inválidos para actualizar la solicitud.',
      'VALIDATION_ERROR',
      400,
      errors,
    )
  }
}
