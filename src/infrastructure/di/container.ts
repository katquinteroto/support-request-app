import type { SupportRequestPort } from '@application/ports/support-request.port'
import { CreateSupportRequestUseCase } from '@application/use-cases/create-support-request.use-case'
import { GetSupportRequestUseCase } from '@application/use-cases/get-support-request.use-case'
import { ListSupportRequestsUseCase } from '@application/use-cases/list-support-requests.use-case'
import { UpdateSupportRequestUseCase } from '@application/use-cases/update-support-request.use-case'
import { HttpSupportRequestAdapter } from '../http/http-support-request.adapter'
import {
  InMemorySupportRequestAdapter,
  type SimulatedErrorStatus,
} from '../mock/in-memory-support-request.adapter'

export interface AppContainer {
  readonly listRequests: ListSupportRequestsUseCase
  readonly getRequest: GetSupportRequestUseCase
  readonly createRequest: CreateSupportRequestUseCase
  readonly updateRequest: UpdateSupportRequestUseCase
  readonly isMockMode: boolean
  readonly simulateNextError?: (status: SimulatedErrorStatus) => void
}

export function createAppContainer(customRepository?: SupportRequestPort): AppContainer {
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL
  const injectedMock =
    customRepository instanceof InMemorySupportRequestAdapter ? customRepository : null
  const useOwnedMock =
    injectedMock === null &&
    customRepository === undefined &&
    (import.meta.env.VITE_USE_MOCK !== 'false' || !apiBaseUrl)
  const ownedMock = useOwnedMock ? new InMemorySupportRequestAdapter({ latencyMs: 250 }) : null
  const activeMock = injectedMock ?? ownedMock
  const repository: SupportRequestPort =
    customRepository ?? ownedMock ?? new HttpSupportRequestAdapter(requireApiBaseUrl(apiBaseUrl))

  return {
    listRequests: new ListSupportRequestsUseCase(repository),
    getRequest: new GetSupportRequestUseCase(repository),
    createRequest: new CreateSupportRequestUseCase(repository),
    updateRequest: new UpdateSupportRequestUseCase(repository),
    isMockMode: activeMock !== null,
    ...(activeMock
      ? {
          simulateNextError: (status: SimulatedErrorStatus) => {
            activeMock.simulateNextError(status)
          },
        }
      : {}),
  }
}

function requireApiBaseUrl(apiBaseUrl: string | undefined): string {
  if (!apiBaseUrl) {
    throw new Error('VITE_API_BASE_URL es obligatoria cuando VITE_USE_MOCK es false.')
  }
  return apiBaseUrl
}
