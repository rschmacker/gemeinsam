// The short message at the bottom after ticking something off
import { useSyncExternalStore } from 'react'

export type ToastMessage = { text: string; undo?: () => void }

let current: ToastMessage | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

export function showToast(message: ToastMessage | null) {
  clearTimeout(timer)
  current = message
  if (message) timer = setTimeout(() => showToast(null), 6000)
  listeners.forEach((listener) => listener())
}

export function useToast(): ToastMessage | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
  )
}

// For actions without their own place for an error message
export function toastError(error: unknown) {
  showToast({ text: error instanceof Error ? error.message : 'Das hat nicht geklappt.' })
}
