export type DomainErrorCode =
  | 'VALIDATION_ERROR'
  | 'INVALID_TRANSITION'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'NETWORK_FAILURE'

export type SupportRequestField =
  | 'title'
  | 'description'
  | 'customer'
  | 'priority'
  | 'status'
  | 'assignedTo'

export type SupportRequestFieldErrors = Readonly<Partial<Record<SupportRequestField, string>>>

export class DomainError extends Error {
  public readonly code: DomainErrorCode
  public readonly statusCode: number
  public readonly fieldErrors?: SupportRequestFieldErrors

  constructor(
    message: string,
    code: DomainErrorCode,
    statusCode: number,
    fieldErrors?: SupportRequestFieldErrors,
  ) {
    super(message)
    this.name = 'DomainError'
    this.code = code
    this.statusCode = statusCode
    if (fieldErrors !== undefined) {
      this.fieldErrors = fieldErrors
    }
  }
}
