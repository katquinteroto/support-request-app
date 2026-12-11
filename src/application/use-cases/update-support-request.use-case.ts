import { DomainError } from '@domain/errors/domain-errors'
import {
  canTransitionStatus,
  type SupportRequest,
  type UpdateSupportRequestInput,
} from '@domain/models/support-request'
import { validateUpdateRequest } from '@domain/validators/request-validator'
import type { SupportRequestPort } from '../ports/support-request.port'

export class UpdateSupportRequestUseCase {
  private readonly repository: SupportRequestPort

  constructor(repository: SupportRequestPort) {
    this.repository = repository
  }

  async execute(
    currentRequest: SupportRequest,
    patch: UpdateSupportRequestInput,
    idempotencyKey: string,
    signal?: AbortSignal,
  ): Promise<SupportRequest> {
    if (!idempotencyKey.trim()) {
      throw new DomainError('La clave de idempotencia es obligatoria.', 'VALIDATION_ERROR', 400)
    }

    validateUpdateRequest(patch)

    if (patch.status !== undefined && !canTransitionStatus(currentRequest.status, patch.status)) {
      throw new DomainError(
        `Transición de estado no permitida: de "${currentRequest.status}" a "${patch.status}".`,
        'INVALID_TRANSITION',
        400,
        { status: `No se puede pasar directamente de ${currentRequest.status} a ${patch.status}.` },
      )
    }

    return this.repository.update(currentRequest.id, patch, idempotencyKey.trim(), signal)
  }
}
