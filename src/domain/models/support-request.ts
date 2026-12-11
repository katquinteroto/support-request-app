export type RequestPriority = 'low' | 'medium' | 'high' | 'critical'
export type RequestStatus = 'open' | 'in_progress' | 'resolved' | 'closed'

export interface SupportRequest {
  readonly id: string
  readonly title: string
  readonly description: string
  readonly customer: string
  readonly priority: RequestPriority
  readonly status: RequestStatus
  readonly assignedTo?: string
  readonly createdAt: string
  readonly updatedAt: string
}

export interface CreateSupportRequestInput {
  readonly title: string
  readonly description: string
  readonly customer: string
  readonly priority: RequestPriority
  readonly assignedTo?: string
}

export interface UpdateSupportRequestInput {
  readonly status?: RequestStatus
  readonly priority?: RequestPriority
  readonly assignedTo?: string
}

export const PRIORITY_WEIGHT: Readonly<Record<RequestPriority, number>> = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
}

const ALLOWED_TRANSITIONS: Readonly<Record<RequestStatus, readonly RequestStatus[]>> = {
  open: ['in_progress', 'closed'],
  in_progress: ['resolved', 'open'],
  resolved: ['closed', 'in_progress'],
  closed: [],
}

export function canTransitionStatus(current: RequestStatus, next: RequestStatus): boolean {
  if (current === next) {
    return true
  }
  return ALLOWED_TRANSITIONS[current].includes(next)
}
