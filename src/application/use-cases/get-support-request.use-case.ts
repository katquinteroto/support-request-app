import { DomainError } from '@domain/errors/domain-errors'
import type { SupportRequest } from '@domain/models/support-request'
import type { SupportRequestPort } from '../ports/support-request.port'

export class GetSupportRequestUseCase {
  private readonly repository: SupportRequestPort

  constructor(repository: SupportRequestPort) {
    this.repository = repository
  }

  async execute(id: string, signal?: AbortSignal): Promise<SupportRequest> {
    if (!id.trim()) {
      throw new DomainError(
        'El identificador de la solicitud es obligatorio.',
        'VALIDATION_ERROR',
        400,
      )
    }
    return this.repository.getById(id.trim(), signal)
  }
}
