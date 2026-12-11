import { memo } from 'react'
import type { RequestPriority, RequestStatus, SupportRequest } from '@domain/models/support-request'
import { formatDateTime } from '@shared/date-format'

interface RequestTableProps {
  readonly items: readonly SupportRequest[]
  readonly isLoading: boolean
  readonly onSelectRequest: (request: SupportRequest) => void
}

const STATUS_LABELS: Readonly<Record<RequestStatus, string>> = {
  open: 'Abierta',
  in_progress: 'En progreso',
  resolved: 'Resuelta',
  closed: 'Cerrada',
}

const PRIORITY_LABELS: Readonly<Record<RequestPriority, string>> = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
  critical: 'Crítica',
}

const SKELETON_ROWS = [1, 2, 3, 4, 5] as const

export const RequestTable = memo(function RequestTable({
  items,
  isLoading,
  onSelectRequest,
}: RequestTableProps) {
  const isInitialLoading = isLoading && items.length === 0
  const isRefreshing = isLoading && items.length > 0

  return (
    <div className="table-wrapper">
      {isRefreshing ? (
        <div className="table-progress-track" role="progressbar" aria-label="Actualizando tabla">
          <div className="table-progress-track__bar" />
        </div>
      ) : null}
      <table className="requests-table">
        <thead>
          <tr>
            <th scope="col">ID</th>
            <th scope="col">Título</th>
            <th scope="col">Cliente</th>
            <th scope="col">Prioridad</th>
            <th scope="col">Estado</th>
            <th scope="col">Responsable</th>
            <th scope="col">Creada</th>
            <th scope="col">Acciones</th>
          </tr>
        </thead>
        {isInitialLoading ? (
          <tbody aria-busy="true" aria-label="Cargando solicitudes">
            {SKELETON_ROWS.map((row) => (
              <tr key={row}>
                <td>
                  <div className="skeleton-cell skeleton-cell--sm" />
                </td>
                <td>
                  <div className="skeleton-cell skeleton-cell--lg" />
                </td>
                <td>
                  <div className="skeleton-cell skeleton-cell--md" />
                </td>
                <td>
                  <div className="skeleton-cell skeleton-cell--pill" />
                </td>
                <td>
                  <div className="skeleton-cell skeleton-cell--pill" />
                </td>
                <td>
                  <div className="skeleton-cell skeleton-cell--md" />
                </td>
                <td>
                  <div className="skeleton-cell skeleton-cell--md" />
                </td>
                <td>
                  <div className="skeleton-cell skeleton-cell--sm" />
                </td>
              </tr>
            ))}
          </tbody>
        ) : (
          <tbody className={isRefreshing ? 'table-body--refreshing' : undefined}>
            {items.length === 0 ? (
              <tr>
                <td colSpan={8}>
                  <p role="status" className="empty-state">
                    No se encontraron solicitudes que coincidan con los filtros actuales.
                  </p>
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id}>
                  <td>{item.id}</td>
                  <td>{item.title}</td>
                  <td>{item.customer}</td>
                  <td>{PRIORITY_LABELS[item.priority]}</td>
                  <td>{STATUS_LABELS[item.status]}</td>
                  <td>{item.assignedTo ?? 'Sin asignar'}</td>
                  <td>{formatDateTime(item.createdAt)}</td>
                  <td>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectRequest(item)
                      }}
                      aria-label={`Ver detalle de ${item.title}`}
                    >
                      Gestionar
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        )}
      </table>
    </div>
  )
})
