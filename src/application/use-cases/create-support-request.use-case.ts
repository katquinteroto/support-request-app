import { DomainError } from '@domain/errors/domain-errors'
import type { CreateSupportRequestInput, SupportRequest } from '@domain/models/support-request'
import { validateCreateRequest } from '@domain/validators/request-validator'
import type { SupportRequestPort } from '../ports/support-request.port'

export class CreateSupportRequestUseCase {
  private readonly repository: SupportRequestPort

  constructor(repository: SupportRequestPort) {
    this.repository = repository
  }

  async execute(
    input: CreateSupportRequestInput,
    idempotencyKey: string,
    signal?: AbortSignal,
  ): Promise<SupportRequest> {
    if (!idempotencyKey.trim()) {
      throw new DomainError('La clave de idempotencia es obligatoria.', 'VALIDATION_ERROR', 400)
    }

    const sanitized: CreateSupportRequestInput = {
      title: input.title.trim(),
      description: input.description.trim(),
      customer: input.customer.trim(),
      priority: input.priority,
      ...(input.assignedTo !== undefined && input.assignedTo.trim().length > 0
        ? { assignedTo: input.assignedTo.trim() }
        : {}),
    }

    validateCreateRequest(sanitized)
    return this.repository.create(sanitized, idempotencyKey.trim(), signal)
  }
}
