import { memo } from 'react'
import type { RequestPriority, RequestStatus } from '@domain/models/support-request'
import type { FilterState } from '../hooks/useSupportRequests'

interface RequestFiltersProps {
  readonly filters: FilterState
  readonly onFilterChange: <K extends keyof FilterState>(key: K, value: FilterState[K]) => void
  readonly onReset: () => void
}

function isRequestStatus(value: string): value is RequestStatus {
  return value === 'open' || value === 'in_progress' || value === 'resolved' || value === 'closed'
}

function isRequestPriority(value: string): value is RequestPriority {
  return value === 'low' || value === 'medium' || value === 'high' || value === 'critical'
}

function parseStatusFilter(value: string): RequestStatus | '' {
  if (value === '' || isRequestStatus(value)) {
    return value
  }
  return ''
}

function parsePriorityFilter(value: string): RequestPriority | '' {
  if (value === '' || isRequestPriority(value)) {
    return value
  }
  return ''
}

function parseSortValue(value: string): {
  sortBy: FilterState['sortBy']
  sortOrder: FilterState['sortOrder']
} | null {
  const [sortBy, sortOrder] = value.split(':')
  if (
    (sortBy === 'createdAt' || sortBy === 'priority') &&
    (sortOrder === 'asc' || sortOrder === 'desc')
  ) {
    return { sortBy, sortOrder }
  }
  return null
}

export const RequestFilters = memo(function RequestFilters({ filters, onFilterChange, onReset }: RequestFiltersProps) {
  return (
    <section aria-label="Filtros de búsqueda de solicitudes" className="filters-bar">
      <div className="filter-group">
        <label htmlFor="filter-search">Buscar</label>
        <input
          id="filter-search"
          type="search"
          placeholder="Título, cliente o ID..."
          value={filters.search}
          onChange={(event) => {
            onFilterChange('search', event.target.value)
          }}
        />
      </div>

      <div className="filter-group">
        <label htmlFor="filter-status">Estado</label>
        <select
          id="filter-status"
          value={filters.status}
          onChange={(event) => {
            onFilterChange('status', parseStatusFilter(event.target.value))
          }}
        >
          <option value="">Todos</option>
          <option value="open">Abierta</option>
          <option value="in_progress">En progreso</option>
          <option value="resolved">Resuelta</option>
          <option value="closed">Cerrada</option>
        </select>
      </div>

      <div className="filter-group">
        <label htmlFor="filter-priority">Prioridad</label>
        <select
          id="filter-priority"
          value={filters.priority}
          onChange={(event) => {
            onFilterChange('priority', parsePriorityFilter(event.target.value))
          }}
        >
          <option value="">Todas</option>
          <option value="low">Baja</option>
          <option value="medium">Media</option>
          <option value="high">Alta</option>
          <option value="critical">Crítica</option>
        </select>
      </div>

      <div className="filter-group">
        <label htmlFor="filter-sort">Ordenar por</label>
        <select
          id="filter-sort"
          value={`${filters.sortBy}:${filters.sortOrder}`}
          onChange={(event) => {
            const parsed = parseSortValue(event.target.value)
            if (!parsed) {
              return
            }
            onFilterChange('sortBy', parsed.sortBy)
            onFilterChange('sortOrder', parsed.sortOrder)
          }}
        >
          <option value="createdAt:desc">Más recientes</option>
          <option value="createdAt:asc">Más antiguas</option>
          <option value="priority:desc">Mayor prioridad</option>
          <option value="priority:asc">Menor prioridad</option>
        </select>
      </div>

      <button type="button" onClick={onReset}>
        Limpiar filtros
      </button>
    </section>
  )
})
