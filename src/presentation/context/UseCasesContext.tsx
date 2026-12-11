import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { createAppContainer, type AppContainer } from '@infrastructure/di/container'

const UseCasesContext = createContext<AppContainer | null>(null)

interface UseCasesProviderProps {
  readonly container?: AppContainer
  readonly children: ReactNode
}

export function UseCasesProvider({ container, children }: UseCasesProviderProps) {
  const value = useMemo(() => container ?? createAppContainer(), [container])
  return <UseCasesContext.Provider value={value}>{children}</UseCasesContext.Provider>
}

export function useUseCases(): AppContainer {
  const context = useContext(UseCasesContext)
  if (!context) {
    throw new Error('useUseCases debe usarse dentro de un UseCasesProvider.')
  }
  return context
}
