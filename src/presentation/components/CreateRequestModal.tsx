import { useCallback, useEffect, useState, type SubmitEvent } from 'react'
import type { RequestPriority, SupportRequest } from '@domain/models/support-request'
import { useUseCases } from '../context/UseCasesContext'
import { useRequestMutation } from '../hooks/useRequestMutation'

interface CreateRequestModalProps {
  readonly isOpen: boolean
  readonly onClose: () => void
  readonly onCreated: (created: SupportRequest) => void
}

interface DraftFormState {
  readonly title: string
  readonly description: string
  readonly customer: string
  readonly priority: RequestPriority
  readonly assignedTo: string
}

const INITIAL_DRAFT: DraftFormState = {
  title: '',
  description: '',
  customer: '',
  priority: 'medium',
  assignedTo: '',
}

const VALID_PRIORITIES: readonly RequestPriority[] = ['low', 'medium', 'high', 'critical']

function parsePriority(value: string): RequestPriority {
  return VALID_PRIORITIES.find((priority) => priority === value) ?? 'medium'
}

export function CreateRequestModal({ isOpen, onClose, onCreated }: CreateRequestModalProps) {
  const { isMockMode, simulateNextError } = useUseCases()
  const {
    isSubmitting,
    errorMessage,
    fieldErrors,
    activeKey,
    submitCreate,
    notifyPayloadChanged,
    resetMutationState,
  } = useRequestMutation()

  const [draft, setDraft] = useState<DraftFormState>(INITIAL_DRAFT)

  const handleClose = useCallback(() => {
    if (isSubmitting) {
      return
    }
    setDraft(INITIAL_DRAFT)
    resetMutationState()
    onClose()
  }, [isSubmitting, onClose, resetMutationState])

  useEffect(() => {
    if (!isOpen) {
      return
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        handleClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, handleClose])

  if (!isOpen) {
    return null
  }

  const updateField = <K extends keyof DraftFormState>(field: K, value: DraftFormState[K]) => {
    setDraft((prev) => ({ ...prev, [field]: value }))
    notifyPayloadChanged()
  }

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const created = await submitCreate({
      title: draft.title,
      description: draft.description,
      customer: draft.customer,
      priority: draft.priority,
      ...(draft.assignedTo.trim().length > 0 ? { assignedTo: draft.assignedTo } : {}),
    })

    if (created) {
      setDraft(INITIAL_DRAFT)
      onCreated(created)
      onClose()
    }
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-modal-title"
        className="modal-panel"
      >
        <header className="modal-header">
          <h2 id="create-modal-title">Nueva solicitud de soporte</h2>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            aria-label="Cerrar modal de creación"
          >
            ✕
          </button>
        </header>

        <p className="idempotency-badge">
          Clave de idempotencia activa: <code>{activeKey}</code>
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
            <label htmlFor="req-title">Título *</label>
            <input
              id="req-title"
              type="text"
              autoFocus
              value={draft.title}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.title)}
              aria-describedby={fieldErrors.title ? 'err-title' : undefined}
              onChange={(event) => {
                updateField('title', event.target.value)
              }}
              placeholder="Ej. Error 502 al generar factura electrónica"
            />
            {fieldErrors.title && (
              <span id="err-title" className="field-error">
                {fieldErrors.title}
              </span>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="req-customer">Cliente *</label>
            <input
              id="req-customer"
              type="text"
              value={draft.customer}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.customer)}
              aria-describedby={fieldErrors.customer ? 'err-customer' : undefined}
              onChange={(event) => {
                updateField('customer', event.target.value)
              }}
              placeholder="Nombre de la empresa o área solicitante"
            />
            {fieldErrors.customer && (
              <span id="err-customer" className="field-error">
                {fieldErrors.customer}
              </span>
            )}
          </div>

          <div className="form-row">
            <div className="form-field">
              <label htmlFor="req-priority">Prioridad *</label>
              <select
                id="req-priority"
                value={draft.priority}
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.priority)}
                onChange={(event) => {
                  updateField('priority', parsePriority(event.target.value))
                }}
              >
                <option value="low">Baja</option>
                <option value="medium">Media</option>
                <option value="high">Alta</option>
                <option value="critical">Crítica</option>
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="req-assignee">Responsable (opcional)</label>
              <input
                id="req-assignee"
                type="text"
                value={draft.assignedTo}
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.assignedTo)}
                aria-describedby={fieldErrors.assignedTo ? 'err-assignee' : undefined}
                onChange={(event) => {
                  updateField('assignedTo', event.target.value)
                }}
                placeholder="Ej. Laura Gómez"
              />
              {fieldErrors.assignedTo && (
                <span id="err-assignee" className="field-error">
                  {fieldErrors.assignedTo}
                </span>
              )}
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="req-description">Descripción detallada *</label>
            <textarea
              id="req-description"
              rows={4}
              value={draft.description}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.description)}
              aria-describedby={fieldErrors.description ? 'err-description' : undefined}
              onChange={(event) => {
                updateField('description', event.target.value)
              }}
              placeholder="Describe pasos para reproducir el incidente, impacto y entorno..."
            />
            {fieldErrors.description && (
              <span id="err-description" className="field-error">
                {fieldErrors.description}
              </span>
            )}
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
                Simular fallo 500 al guardar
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
                <span>{isSubmitting ? 'Guardando...' : 'Guardar solicitud'}</span>
              </button>
            </div>
          </footer>
        </form>
      </div>
    </div>
  )
}
