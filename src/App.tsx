import { useMemo } from 'react'
import { createAppContainer } from '@infrastructure/di/container'
import { UseCasesProvider } from '@presentation/context/UseCasesContext'
import { SupportDashboardPage } from '@presentation/pages/SupportDashboardPage'
import './App.css'

export function App() {
  const container = useMemo(() => createAppContainer(), [])

  return (
    <UseCasesProvider container={container}>
      <SupportDashboardPage />
    </UseCasesProvider>
  )
}

export default App
