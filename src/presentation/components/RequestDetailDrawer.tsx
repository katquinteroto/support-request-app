import { useCallback, useEffect, useState, type SubmitEvent } from 'react'
import {
  canTransitionStatus,
  type RequestPriority,
  type RequestStatus,
  type SupportRequest,
} from '@domain/models/support-request'
import { formatDateTime } from '@shared/date-format'
import { useUseCases } from '../context/UseCasesContext'
import { useRequestMutation } from '../hooks/useRequestMutation'

interface RequestDetailDrawerProps {
  readonly request: SupportRequest | null
  readonly onClose: () => void
  readonly onUpdated: (updated: SupportRequest) => void
}

const ALL_STATUSES: readonly { readonly value: RequestStatus; readonly label: string }[] = [
  { value: 'open', label: 'Abierta' },
  { value: 'in_progress', label: 'En progreso' },
  { value: 'resolved', label: 'Resuelta' },
  { value: 'closed', label: 'Cerrada' },
]

const VALID_PRIORITIES: readonly RequestPriority[] = ['low', 'medium', 'high', 'critical']

function parseStatus(value: string): RequestStatus {
  const match = ALL_STATUSES.find((status) => status.value === value)
  return match ? match.value : 'open'
}

function parsePriority(value: string): RequestPriority {
  return VALID_PRIORITIES.find((priority) => priority === value) ?? 'medium'
}

export function RequestDetailDrawer({ request, onClose, onUpdated }: RequestDetailDrawerProps) {
  if (!request) {
    return null
  }

  return (
    <RequestDetailForm
      key={`${request.id}:${request.updatedAt}`}
      request={request}
      onClose={onClose}
      onUpdated={onUpdated}
    />
  )
}

function RequestDetailForm({
  request,
  onClose,
  onUpdated,
}: {
  readonly request: SupportRequest
  readonly onClose: () => void
  readonly onUpdated: (updated: SupportRequest) => void
}) {
  const { isMockMode, simulateNextError } = useUseCases()
  const {
    isSubmitting,
    errorMessage,
    fieldErrors,
    activeKey,
    submitUpdate,
    notifyPayloadChanged,
    resetMutationState,
  } = useRequestMutation()

  const [status, setStatus] = useState<RequestStatus>(request.status)
  const [priority, setPriority] = useState<RequestPriority>(request.priority)
  const [assignedTo, setAssignedTo] = useState(request.assignedTo ?? '')

  const handleClose = useCallback(() => {
    if (isSubmitting) {
      return
    }
    resetMutationState()
    onClose()
  }, [isSubmitting, onClose, resetMutationState])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        handleClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [handleClose])

  const isClosed = request.status === 'closed'

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const updated = await submitUpdate(request, {
      status,
      priority,
      ...(assignedTo.trim().length > 0 ? { assignedTo: assignedTo.trim() } : {}),
    })

    if (updated) {
      onUpdated(updated)
      onClose()
    }
  }

  return (
    <div className="drawer-backdrop" role="presentation">
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-detail-title"
        className="drawer-panel"
      >
        <header className="modal-header">
          <div>
            <span className="ticket-id-pill">{request.id}</span>
            <h2 id="drawer-detail-title">{request.title}</h2>
          </div>
          <button
            type="button"
            autoFocus={isClosed}
            onClick={handleClose}
            disabled={isSubmitting}
            aria-label="Cerrar detalle de solicitud"
          >
            ✕
          </button>
        </header>

        <section className="detail-meta">
          <p>
            <strong>Cliente:</strong> {request.customer}
          </p>
          <p>
            <strong>Creada:</strong> {formatDateTime(request.createdAt)}
          </p>
          <p>
            <strong>Última actualización:</strong> {formatDateTime(request.updatedAt)}
          </p>
          <div className="detail-description">
            <strong>Descripción:</strong>
            <p>{request.description}</p>
          </div>
        </section>

        <p className="idempotency-badge">
          Clave de idempotencia actualización: <code>{activeKey}</code>
        </p>

        {errorMessage && (
          <div role="alert" className="error-banner">
            <span>{errorMessage}</span>
          </div>
        )}

        <form
          onSubmit={(event) => {
            void handleSubmit(event)
          }}
          noValidate
          className="modal-form"
        >
          <div className="form-field">
            <label htmlFor="detail-status">Estado</label>
            <select
              id="detail-status"
              autoFocus={!isClosed}
              value={status}
              disabled={isSubmitting || isClosed}
              aria-invalid={Boolean(fieldErrors.status)}
              onChange={(event) => {
                setStatus(parseStatus(event.target.value))
                notifyPayloadChanged()
              }}
            >
              {ALL_STATUSES.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                  disabled={!canTransitionStatus(request.status, option.value)}
                >
                  {option.label}
                </option>
              ))}
            </select>
            {isClosed && (
              <span className="helper-text">
                Una solicitud cerrada no puede reabrirse según las reglas de negocio.
              </span>
            )}
            {fieldErrors.status && <span className="field-error">{fieldErrors.status}</span>}
          </div>

          <div className="form-field">
            <label htmlFor="detail-priority">Prioridad</label>
            <select
              id="detail-priority"
              value={priority}
              disabled={isSubmitting}
              onChange={(event) => {
                setPriority(parsePriority(event.target.value))
                notifyPayloadChanged()
              }}
            >
              <option value="low">Baja</option>
              <option value="medium">Media</option>
              <option value="high">Alta</option>
              <option value="critical">Crítica</option>
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="detail-assignee">Responsable asignado</label>
            <input
              id="detail-assignee"
              type="text"
              value={assignedTo}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.assignedTo)}
              onChange={(event) => {
                setAssignedTo(event.target.value)
                notifyPayloadChanged()
              }}
              placeholder="Nombre del agente responsable"
            />
            {fieldErrors.assignedTo && <span className="field-error">{fieldErrors.assignedTo}</span>}
          </div>

          <footer className="modal-footer">
            {isMockMode && simulateNextError && (
              <button
                type="button"
                className="btn-secondary"
                disabled={isSubmitting}
                onClick={() => {
                  simulateNextError(500)
                }}
              >
                Simular fallo 500 al actualizar
              </button>
            )}
            <div className="footer-right">
              <button
                type="button"
                className="btn-secondary"
                onClick={handleClose}
                disabled={isSubmitting}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="btn-primary btn-loading-state"
                disabled={isSubmitting}
                aria-busy={isSubmitting}
              >
                {isSubmitting ? <span className="ui-spinner ui-spinner--light" aria-hidden="true" /> : null}
                <span>{isSubmitting ? 'Guardando...' : 'Guardar cambios'}</span>
              </button>
            </div>
          </footer>
        </form>
      </aside>
    </div>
  )
}
