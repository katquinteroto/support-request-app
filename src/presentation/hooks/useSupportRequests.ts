import { useCallback, useEffect, useState } from 'react'
import type { ListRequestsParams, PaginatedResult } from '@application/ports/support-request.port'
import { DomainError } from '@domain/errors/domain-errors'
import type { RequestPriority, RequestStatus, SupportRequest } from '@domain/models/support-request'
import { useUseCases } from '../context/UseCasesContext'

export interface FilterState {
  readonly search: string
  readonly status: RequestStatus | ''
  readonly priority: RequestPriority | ''
  readonly sortBy: 'createdAt' | 'priority'
  readonly sortOrder: 'asc' | 'desc'
  readonly page: number
  readonly pageSize: number
}

const INITIAL_FILTERS: FilterState = {
  search: '',
  status: '',
  priority: '',
  sortBy: 'createdAt',
  sortOrder: 'desc',
  page: 1,
  pageSize: 5,
}

export function useSupportRequests() {
  const { listRequests } = useUseCases()
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS)
  const [debouncedSearch, setDebouncedSearch] = useState<string>('')
  const [data, setData] = useState<PaginatedResult<SupportRequest>>({
    items: [],
    total: 0,
    page: 1,
    pageSize: INITIAL_FILTERS.pageSize,
    totalPages: 1,
  })
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadTrigger, setReloadTrigger] = useState<number>(0)
  const requestKey = [
    filters.page,
    filters.pageSize,
    filters.status,
    filters.priority,
    filters.sortBy,
    filters.sortOrder,
    debouncedSearch,
    reloadTrigger,
  ].join('|')
  const [activeRequestKey, setActiveRequestKey] = useState(requestKey)
  if (activeRequestKey !== requestKey) {
    setActiveRequestKey(requestKey)
    setIsLoading(true)
    setError(null)
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(filters.search)
    }, 250)
    return () => {
      clearTimeout(timer)
    }
  }, [filters.search])

  useEffect(() => {
    const controller = new AbortController()

    const query: ListRequestsParams = {
      page: filters.page,
      pageSize: filters.pageSize,
      sortBy: filters.sortBy,
      sortOrder: filters.sortOrder,
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.priority ? { priority: filters.priority } : {}),
    }

    void listRequests
      .execute(query, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setData(result)
          setIsLoading(false)
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) {
          return
        }
        if (err instanceof DOMException && err.name === 'AbortError') {
          return
        }

        setError(
          err instanceof DomainError
            ? err.message
            : 'No fue posible cargar las solicitudes de soporte.',
        )
        setIsLoading(false)
      })

    return () => {
      controller.abort()
    }
  }, [
    listRequests,
    filters.page,
    filters.pageSize,
    filters.status,
    filters.priority,
    filters.sortBy,
    filters.sortOrder,
    debouncedSearch,
    reloadTrigger,
  ])

  const updateFilter = useCallback(
    <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
      setFilters((prev) => ({
        ...prev,
        [key]: value,
        ...(key !== 'page' ? { page: 1 } : {}),
      }))
    },
    [],
  )

  const resetFilters = useCallback(() => {
    setFilters(INITIAL_FILTERS)
    setDebouncedSearch('')
  }, [])

  const refresh = useCallback(() => {
    setReloadTrigger((n) => n + 1)
  }, [])

  return {
    filters,
    data,
    isLoading,
    error,
    updateFilter,
    resetFilters,
    refresh,
  }
}
