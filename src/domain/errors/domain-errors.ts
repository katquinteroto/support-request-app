export type DomainErrorCode =
  | 'VALIDATION_ERROR'
  | 'INVALID_TRANSITION'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'NETWORK_FAILURE'

export class DomainError extends Error {
  public readonly code: DomainErrorCode
  public readonly statusCode: number
  public readonly fieldErrors?: Record<string, string>

  constructor(
    message: string,
    code: DomainErrorCode,
    statusCode: number,
    fieldErrors?: Record<string, string>,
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
