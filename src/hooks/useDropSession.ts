import { useEffect, useMemo, useState } from 'react'
import {
  claimPiece,
  createIdleSession,
  enterDrop,
  liberateCountdown,
  startDrop,
  syncSession,
  withdrawPiece,
} from '../lib/session'
import { clearSession, loadSession, saveSession } from '../lib/storage'
import type { DropSession, Participant } from '../lib/types'
import { useNow } from './useNow'

function isDemoMode(): boolean {
  const params = new URLSearchParams(window.location.search)
  // Demo ligada por padrão nesta versão de visualização do fluxo.
  // Use ?demo=0 para esconder a barra e o atalho de entrada.
  if (params.get('demo') === '0') return false
  return true
}

export function useDropSession() {
  const now = useNow()
  const [session, setSession] = useState<DropSession>(() => loadSession() ?? createIdleSession())
  const demo = useMemo(() => isDemoMode(), [])

  useEffect(() => {
    setSession((current) => syncSession(current, now))
  }, [now])

  useEffect(() => {
    saveSession(session)
  }, [session])

  const update = (recipe: (current: DropSession) => DropSession) => {
    setSession((current) => syncSession(recipe(current), Date.now()))
  }

  return {
    session: syncSession(session, now),
    now,
    demo,
    liberate: () => update((current) => liberateCountdown(current)),
    jumpToDrop: () =>
      update((current) => {
        const startedAt = Date.now()
        return startDrop(
          {
            ...current,
            phase: 'drop',
            countdownEndsAt: startedAt,
            participant: current.participant ?? { name: 'Você', whatsapp: '11999999999' },
          },
          startedAt,
        )
      }),
    goToEntry: () => update((current) => ({ ...current, phase: 'entry' })),
    submitEntry: (participant: Participant) => update((current) => enterDrop(current, participant)),
    setViewing: (index: number) =>
      update((current) => ({
        ...current,
        viewingPieceIndex: Math.max(0, Math.min(index, current.activePieceIndex)),
      })),
    claim: (pieceIndex: number) => update((current) => claimPiece(current, pieceIndex)),
    withdraw: (pieceIndex: number) => update((current) => withdrawPiece(current, pieceIndex)),
    reset: () => {
      clearSession()
      setSession(createIdleSession())
    },
  }
}
