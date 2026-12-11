import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createAppContainer } from '@infrastructure/di/container'
import { InMemorySupportRequestAdapter } from '@infrastructure/mock/in-memory-support-request.adapter'
import { UseCasesProvider } from '@presentation/context/UseCasesContext'
import { SupportDashboardPage } from '@presentation/pages/SupportDashboardPage'

describe('Flujo de Creación, Detalle y Resiliencia (Etapa 3)', () => {
  it('preserva el borrador local y reutiliza la misma X-Idempotency-Key ante fallo 500 hasta confirmar el alta', async () => {
    const user = userEvent.setup({ delay: null })
    const mockAdapter = new InMemorySupportRequestAdapter({ latencyMs: 0 })
    const createSpy = vi.spyOn(mockAdapter, 'create')
    const container = createAppContainer(mockAdapter)

    render(
      <UseCasesProvider container={container}>
        <SupportDashboardPage />
      </UseCasesProvider>,
    )

    await screen.findByText('Falla intermitente en pasarela de pagos PSE')

    await user.click(screen.getByRole('button', { name: '+ Nueva solicitud' }))
    expect(screen.getByRole('dialog', { name: 'Nueva solicitud de soporte' })).toBeInTheDocument()
    const titleInput = screen.getByLabelText('Título *')
    expect(titleInput).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Guardar solicitud' }))
    expect(await screen.findByText(/El título debe tener al menos 5 caracteres/i)).toBeInTheDocument()

    await user.type(titleInput, 'Caída de nodo en API de facturación')
    await user.type(screen.getByLabelText('Cliente *'), 'Logística Andina S.A.')
    await user.selectOptions(screen.getByLabelText('Prioridad *'), 'critical')
    await user.type(
      screen.getByLabelText('Descripción detallada *'),
      'El servicio retorna timeout 504 en emisión masiva de documentos.',
    )

    await user.click(screen.getByRole('button', { name: 'Simular fallo 500 al guardar' }))
    await user.click(screen.getByRole('button', { name: 'Guardar solicitud' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/500/)

    expect(titleInput).toHaveValue('Caída de nodo en API de facturación')
    expect(screen.getByLabelText('Cliente *')).toHaveValue('Logística Andina S.A.')

    await user.click(screen.getByRole('button', { name: 'Guardar solicitud' }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    expect(createSpy).toHaveBeenCalledTimes(2)
    const firstKey = createSpy.mock.calls[0]?.[1]
    const secondKey = createSpy.mock.calls[1]?.[1]
    expect(firstKey).toBeDefined()
    expect(firstKey).toBe(secondKey)

    expect(await screen.findByText('Caída de nodo en API de facturación')).toBeInTheDocument()
  }, 15000)

  it('permite actualizar con reintento idempotente ante 500 y bloquea reapertura de tickets cerrados', async () => {
    const user = userEvent.setup({ delay: null })
    const mockAdapter = new InMemorySupportRequestAdapter({ latencyMs: 0 })
    const updateSpy = vi.spyOn(mockAdapter, 'update')
    const container = createAppContainer(mockAdapter)

    render(
      <UseCasesProvider container={container}>
        <SupportDashboardPage />
      </UseCasesProvider>,
    )

    const manageButtons = await screen.findAllByRole('button', { name: /Ver detalle de/i })
    const firstManageButton = manageButtons[0]
    if (!firstManageButton) {
      throw new Error('Se esperaba al menos un botón de gestión en la tabla.')
    }
    await user.click(firstManageButton)

    const dialog = await screen.findByRole('dialog')
    const statusSelect = within(dialog).getByLabelText('Estado')
    expect(statusSelect).toHaveFocus()

    await user.selectOptions(statusSelect, 'in_progress')
    const assigneeInput = within(dialog).getByLabelText('Responsable asignado')
    await user.clear(assigneeInput)
    await user.type(assigneeInput, 'Andrés Martínez')

    await user.click(screen.getByRole('button', { name: 'Simular fallo 500 al actualizar' }))
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/500/)
    expect(assigneeInput).toHaveValue('Andrés Martínez')

    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
    expect(await screen.findByText('Andrés Martínez')).toBeInTheDocument()

    expect(updateSpy).toHaveBeenCalledTimes(2)
    expect(updateSpy.mock.calls[0]?.[2]).toBe(updateSpy.mock.calls[1]?.[2])

    const closedTicketButton = screen.getByRole('button', {
      name: /Ver detalle de Solicitud de alta de nuevo certificado SSL/i,
    })
    await user.click(closedTicketButton)

    const closedDialog = await screen.findByRole('dialog', { name: /certificado SSL/i })
    const closedStatusSelect = within(closedDialog).getByLabelText('Estado')
    expect(closedStatusSelect).toBeDisabled()
    expect(screen.getByText(/Una solicitud cerrada no puede reabrirse/i)).toBeInTheDocument()
  })
})
