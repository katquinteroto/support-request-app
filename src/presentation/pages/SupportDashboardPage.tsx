import { useCallback, useState } from 'react'
import type { SupportRequest } from '@domain/models/support-request'
import { RequestFilters } from '../components/RequestFilters'
import { RequestTable } from '../components/RequestTable'
import { useUseCases } from '../context/UseCasesContext'
import { useSupportRequests } from '../hooks/useSupportRequests'

interface SupportDashboardPageProps {
  readonly onOpenCreate?: () => void
  readonly onOpenDetail?: (request: SupportRequest) => void
}

export function SupportDashboardPage({ onOpenCreate, onOpenDetail }: SupportDashboardPageProps) {
  const { isMockMode, simulateNextError } = useUseCases()
  const { filters, data, isLoading, error, updateFilter, resetFilters, refresh } =
    useSupportRequests()
  const [selectedRequest, setSelectedRequest] = useState<SupportRequest | null>(null)

  const handleSelectRequest = useCallback(
    (request: SupportRequest) => {
      setSelectedRequest(request)
      onOpenDetail?.(request)
    },
    [onOpenDetail],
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
              onClick={() => {
                simulateNextError(500)
              }}
              title="Simula un fallo HTTP 500 en la siguiente petición"
            >
              Simular error 500
            </button>
          )}
          <button type="button" onClick={refresh}>
            Actualizar
          </button>
          {onOpenCreate && (
            <button type="button" onClick={onOpenCreate}>
              + Nueva solicitud
            </button>
          )}
        </div>
      </header>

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
        <div>
          <button
            type="button"
            disabled={isLoading || data.page <= 1}
            onClick={() => {
              updateFilter('page', data.page - 1)
            }}
          >
            Anterior
          </button>
          <button
            type="button"
            disabled={isLoading || data.page >= data.totalPages}
            onClick={() => {
              updateFilter('page', data.page + 1)
            }}
          >
            Siguiente
          </button>
        </div>
      </nav>

      {selectedRequest && !onOpenDetail && (
        <aside aria-label="Vista previa rápida" className="quick-preview">
          <h2>Detalle: {selectedRequest.title}</h2>
          <p>{selectedRequest.description}</p>
        </aside>
      )}
    </main>
  )
}
