import type { DropSession } from './types'

const KEY = 'drop-brecho-session-v1'

export function loadSession(): DropSession | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    return JSON.parse(raw) as DropSession
  } catch {
    return null
  }
}

export function saveSession(session: DropSession): void {
  localStorage.setItem(KEY, JSON.stringify(session))
}

export function clearSession(): void {
  localStorage.removeItem(KEY)
}
