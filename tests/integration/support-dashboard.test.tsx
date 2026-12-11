import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createAppContainer } from '@infrastructure/di/container'
import { InMemorySupportRequestAdapter } from '@infrastructure/mock/in-memory-support-request.adapter'
import { INITIAL_SUPPORT_REQUESTS } from '@infrastructure/mock/seed-data'
import { UseCasesProvider } from '@presentation/context/UseCasesContext'
import { SupportDashboardPage } from '@presentation/pages/SupportDashboardPage'

const CSV_REQUEST_TITLE = 'Error 403 al descargar reportes mensuales en CSV'

describe('SupportDashboardPage — Integración (Etapa 2)', () => {
  it('renderiza carga inicial, filtra por estado, pagina resultados y se recupera tras error 500', async () => {
    const user = userEvent.setup({ delay: null })
    const template = INITIAL_SUPPORT_REQUESTS[0]
    if (template === undefined) {
      throw new Error('Seed must include at least one support request.')
    }

    const extraItems = Array.from({ length: 4 }, (_, idx) => ({
      ...template,
      id: `req-200${String(idx + 1)}`,
      title: `Solicitud adicional paginada #${String(idx + 1)}`,
      createdAt: `2026-12-0${String(idx + 1)}T10:00:00.000Z`,
    }))

    const mockAdapter = new InMemorySupportRequestAdapter({
      latencyMs: 0,
      initialData: [...INITIAL_SUPPORT_REQUESTS, ...extraItems],
    })
    const container = createAppContainer(mockAdapter)

    render(
      <UseCasesProvider container={container}>
        <SupportDashboardPage />
      </UseCasesProvider>,
    )

    expect(screen.getByLabelText('Cargando solicitudes')).toBeInTheDocument()

    expect(await screen.findByText(/Página 1 de 2/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(await screen.findByText(/Página 2 de 2/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Anterior' }))
    expect(await screen.findByText(/Página 1 de 2/i)).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Estado'), 'closed')
    await waitFor(() => {
      expect(screen.getByText('Solicitud de alta de nuevo certificado SSL')).toBeInTheDocument()
      expect(screen.getByText(/Página 1 de 1/i)).toBeInTheDocument()
    })

    mockAdapter.simulateNextError(500)
    await user.click(screen.getByRole('button', { name: 'Actualizar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/500/)

    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('Solicitud de alta de nuevo certificado SSL')).toBeInTheDocument()
  })

  it('aplica debounce de 250ms en la búsqueda y cancela peticiones obsoletas al cambiar filtros rápido', async () => {
    const user = userEvent.setup({ delay: null })
    const mockAdapter = new InMemorySupportRequestAdapter({ latencyMs: 60 })
    const listSpy = vi.spyOn(mockAdapter, 'list')
    const container = createAppContainer(mockAdapter)

    render(
      <UseCasesProvider container={container}>
        <SupportDashboardPage />
      </UseCasesProvider>,
    )

    await screen.findByText('Falla intermitente en pasarela de pagos PSE')
    const callsAfterMount = listSpy.mock.calls.length

    const searchInput = screen.getByLabelText('Buscar')
    await user.type(searchInput, 'CSV')

    await waitFor(() => {
      expect(screen.getByText(CSV_REQUEST_TITLE)).toBeInTheDocument()
      expect(screen.queryByText('Falla intermitente en pasarela de pagos PSE')).not.toBeInTheDocument()
    })
    expect(listSpy.mock.calls.length - callsAfterMount).toBe(1)

    const statusSelect = screen.getByLabelText('Estado')
    await user.selectOptions(statusSelect, 'open')
    await user.selectOptions(statusSelect, 'resolved')

    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      expect(screen.getByText(/Página 1 de 1/i)).toBeInTheDocument()
    })
  })
})
