import { useCallback, useRef, useState } from 'react'
import { DomainError, type SupportRequestFieldErrors } from '@domain/errors/domain-errors'
import type {
  CreateSupportRequestInput,
  SupportRequest,
  UpdateSupportRequestInput,
} from '@domain/models/support-request'
import { createIdempotencyKey } from '@shared/uuid'
import { useUseCases } from '../context/UseCasesContext'

export interface MutationFeedback {
  readonly isSubmitting: boolean
  readonly errorMessage: string | null
  readonly fieldErrors: SupportRequestFieldErrors
  readonly idempotencyKey: string
}

export function useRequestMutation() {
  const { createRequest, updateRequest } = useUseCases()

  const [activeKey, setActiveKey] = useState(createIdempotencyKey)
  const keyRef = useRef(activeKey)
  const abortRef = useRef<AbortController | null>(null)
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<SupportRequestFieldErrors>({})

  const rotateKey = useCallback(() => {
    const nextKey = createIdempotencyKey()
    keyRef.current = nextKey
    setActiveKey(nextKey)
  }, [])

  const notifyPayloadChanged = useCallback(() => {
    rotateKey()
    setErrorMessage(null)
    setFieldErrors({})
  }, [rotateKey])

  const resetMutationState = useCallback(() => {
    abortRef.current?.abort()
    rotateKey()
    setIsSubmitting(false)
    setErrorMessage(null)
    setFieldErrors({})
  }, [rotateKey])

  const submitCreate = useCallback(
    async (input: CreateSupportRequestInput): Promise<SupportRequest | null> => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller

      setIsSubmitting(true)
      setErrorMessage(null)
      setFieldErrors({})

      try {
        const created = await createRequest.execute(input, keyRef.current, controller.signal)
        rotateKey()
        return created
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return null
        }
        if (err instanceof DomainError) {
          setErrorMessage(err.message)
          setFieldErrors(err.fieldErrors ?? {})
        } else {
          setErrorMessage(
            'Error inesperado al crear la solicitud. Tus datos locales se conservaron.',
          )
        }
        // Keep keyRef.current so a retry stays idempotent.
        return null
      } finally {
        if (abortRef.current === controller) {
          setIsSubmitting(false)
        }
      }
    },
    [createRequest, rotateKey],
  )

  const submitUpdate = useCallback(
    async (
      currentRequest: SupportRequest,
      patch: UpdateSupportRequestInput,
    ): Promise<SupportRequest | null> => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller

      setIsSubmitting(true)
      setErrorMessage(null)
      setFieldErrors({})

      try {
        const updated = await updateRequest.execute(
          currentRequest,
          patch,
          keyRef.current,
          controller.signal,
        )
        rotateKey()
        return updated
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return null
        }
        if (err instanceof DomainError) {
          setErrorMessage(err.message)
          setFieldErrors(err.fieldErrors ?? {})
        } else {
          setErrorMessage(
            'Error inesperado al actualizar la solicitud. Tus cambios se conservaron.',
          )
        }
        // Keep keyRef.current so a retry stays idempotent.
        return null
      } finally {
        if (abortRef.current === controller) {
          setIsSubmitting(false)
        }
      }
    },
    [updateRequest, rotateKey],
  )

  return {
    isSubmitting,
    errorMessage,
    fieldErrors,
    activeKey,
    submitCreate,
    submitUpdate,
    notifyPayloadChanged,
    resetMutationState,
  }
}
