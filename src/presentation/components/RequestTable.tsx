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

export const RequestTable = memo(function RequestTable({
  items,
  isLoading,
  onSelectRequest,
}: RequestTableProps) {
  if (!isLoading && items.length === 0) {
    return (
      <p role="status" className="empty-state">
        No se encontraron solicitudes que coincidan con los filtros actuales.
      </p>
    )
  }

  return (
    <div className="table-wrapper" aria-busy={isLoading}>
      <table>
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
        <tbody>
          {items.map((item) => (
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
          ))}
        </tbody>
      </table>
    </div>
  )
})
