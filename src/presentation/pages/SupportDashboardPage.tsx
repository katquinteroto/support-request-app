import { useCallback, useState } from 'react'
import type { SupportRequest } from '@domain/models/support-request'
import { CreateRequestModal } from '../components/CreateRequestModal'
import { RequestDetailDrawer } from '../components/RequestDetailDrawer'
import { RequestFilters } from '../components/RequestFilters'
import { RequestTable } from '../components/RequestTable'
import { useUseCases } from '../context/UseCasesContext'
import { useSupportRequests } from '../hooks/useSupportRequests'

export function SupportDashboardPage() {
  const { isMockMode, simulateNextError } = useUseCases()
  const { filters, data, isLoading, error, updateFilter, resetFilters, refresh } =
    useSupportRequests()

  const [isCreateOpen, setIsCreateOpen] = useState<boolean>(false)
  const [selectedRequest, setSelectedRequest] = useState<SupportRequest | null>(null)
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  const handleSelectRequest = useCallback((request: SupportRequest) => {
    setSelectedRequest(request)
  }, [])

  const handleCreated = useCallback(
    (created: SupportRequest) => {
      setToastMessage(`Solicitud "${created.title}" (${created.id}) creada correctamente.`)
      refresh()
    },
    [refresh],
  )

  const handleUpdated = useCallback(
    (updated: SupportRequest) => {
      setToastMessage(`Solicitud ${updated.id} actualizada correctamente.`)
      setSelectedRequest(null)
      refresh()
    },
    [refresh],
  )

  return (
    <main className="dashboard-container">
      <header className="dashboard-header">
        <div>
          <h1>Mesa de Soporte Tecnológico</h1>
          <p>
            Modo de datos: <strong>{isMockMode ? 'Adaptador en Memoria (Mock)' : 'API REST'}</strong>
          </p>
        </div>

        <div className="header-actions">
          {isMockMode && simulateNextError && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                simulateNextError(500)
              }}
              title="Simula un fallo HTTP 500 en la siguiente lectura"
            >
              Simular error 500
            </button>
          )}
          <button
            type="button"
            onClick={refresh}
            disabled={isLoading}
            className="btn-secondary btn-loading-state"
            aria-busy={isLoading}
          >
            {isLoading ? <span className="ui-spinner" aria-hidden="true" /> : null}
            <span>{isLoading ? 'Actualizando...' : 'Actualizar'}</span>
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setToastMessage(null)
              setIsCreateOpen(true)
            }}
          >
            + Nueva solicitud
          </button>
        </div>
      </header>

      {toastMessage && (
        <div role="status" className="success-banner">
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => {
              setToastMessage(null)
            }}
            aria-label="Cerrar notificación"
          >
            ✕
          </button>
        </div>
      )}

      <RequestFilters filters={filters} onFilterChange={updateFilter} onReset={resetFilters} />

      {error && (
        <div role="alert" className="error-banner">
          <span>{error}</span>
          <button type="button" onClick={refresh}>
            Reintentar
          </button>
        </div>
      )}

      <RequestTable
        items={data.items}
        isLoading={isLoading}
        onSelectRequest={handleSelectRequest}
      />

      <nav aria-label="Paginación de solicitudes" className="pagination-bar">
        <span>
          Página {data.page} de {data.totalPages} ({data.total} solicitudes)
        </span>
        <div className="pagination-buttons">
          <button
            type="button"
            className="btn-secondary"
            disabled={isLoading || data.page <= 1}
            onClick={() => {
              updateFilter('page', data.page - 1)
            }}
          >
            Anterior
          </button>
          <button
            type="button"
            className="btn-secondary"
            disabled={isLoading || data.page >= data.totalPages}
            onClick={() => {
              updateFilter('page', data.page + 1)
            }}
          >
            Siguiente
          </button>
        </div>
      </nav>

      <CreateRequestModal
        isOpen={isCreateOpen}
        onClose={() => {
          setIsCreateOpen(false)
        }}
        onCreated={handleCreated}
      />

      <RequestDetailDrawer
        request={selectedRequest}
        onClose={() => {
          setSelectedRequest(null)
        }}
        onUpdated={handleUpdated}
      />
    </main>
  )
}
