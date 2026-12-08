import { dropConfig } from '../mocks/drop'
import type { DropSession, Participant, PieceRuntime, QueueEntry } from './types'

const FAKE_NAMES = [
  'Mariana Souza',
  'Camila Rocha',
  'Juliana Alves',
  'Beatriz Lima',
  'Larissa Nunes',
  'Ana Paula',
]

export function createIdleSession(): DropSession {
  return {
    phase: 'landing',
    participant: null,
    countdownEndsAt: null,
    dropStartedAt: null,
    activePieceIndex: 0,
    viewingPieceIndex: 0,
    runtimes: [],
  }
}

export function buildRuntimes(startedAt: number): PieceRuntime[] {
  const { pieces, readingMs, claimMs } = dropConfig
  const windowMs = readingMs + claimMs

  return pieces.map((piece, index) => {
    const pieceStart = startedAt + index * windowMs
    return {
      pieceId: piece.id,
      readingEndsAt: pieceStart + readingMs,
      claimEndsAt: pieceStart + windowMs,
      queue: seedQueue(piece.id, pieceStart + readingMs + 400),
    }
  })
}

function seedQueue(pieceId: string, baseAt: number): QueueEntry[] {
  const count = pieceId === 'p1' ? 6 : (pieceId.charCodeAt(1) % 3) + 1
  return Array.from({ length: count }, (_, i) => ({
    id: `${pieceId}-fake-${i}`,
    name: FAKE_NAMES[(pieceId.charCodeAt(1) + i) % FAKE_NAMES.length],
    whatsapp: `1199${String(1000000 + i + pieceId.charCodeAt(1)).slice(0, 7)}`,
    claimedAt: baseAt + i * 180,
    withdrawn: false,
  }))
}

export function liberateCountdown(session: DropSession, now = Date.now()): DropSession {
  return {
    ...session,
    phase: session.participant ? 'countdown' : 'entry',
    countdownEndsAt: now + dropConfig.countdownMs,
    dropStartedAt: null,
    activePieceIndex: 0,
    viewingPieceIndex: 0,
    runtimes: [],
  }
}

export function enterDrop(
  session: DropSession,
  participant: Participant,
  now = Date.now(),
): DropSession {
  const countdownEndsAt = session.countdownEndsAt ?? now + dropConfig.countdownMs
  const phase = now >= countdownEndsAt ? 'drop' : 'countdown'

  if (phase === 'drop') {
    return startDrop({ ...session, participant, countdownEndsAt }, countdownEndsAt)
  }

  return {
    ...session,
    participant,
    phase: 'countdown',
    countdownEndsAt,
  }
}

export function startDrop(session: DropSession, startedAt: number): DropSession {
  return {
    ...session,
    phase: 'drop',
    dropStartedAt: startedAt,
    activePieceIndex: 0,
    viewingPieceIndex: 0,
    runtimes: buildRuntimes(startedAt),
  }
}

export function syncSession(session: DropSession, now = Date.now()): DropSession {
  if (session.phase === 'countdown' && session.countdownEndsAt != null && now >= session.countdownEndsAt) {
    return startDrop(session, session.countdownEndsAt)
  }

  if (session.phase !== 'drop' || !session.dropStartedAt) return session

  const windowMs = dropConfig.readingMs + dropConfig.claimMs
  const elapsed = Math.max(0, now - session.dropStartedAt)
  const nextIndex = Math.min(
    dropConfig.pieces.length,
    Math.floor(elapsed / windowMs),
  )

  if (nextIndex >= dropConfig.pieces.length) {
    return { ...session, phase: 'ended', activePieceIndex: dropConfig.pieces.length - 1 }
  }

  if (nextIndex !== session.activePieceIndex) {
    const jumpView =
      session.viewingPieceIndex === session.activePieceIndex
        ? nextIndex
        : session.viewingPieceIndex

    return {
      ...session,
      activePieceIndex: nextIndex,
      viewingPieceIndex: Math.max(0, Math.min(jumpView, nextIndex)),
    }
  }

  return session
}

export function claimPiece(session: DropSession, pieceIndex: number, now = Date.now()): DropSession {
  if (!session.participant || session.phase !== 'drop') return session

  const runtime = session.runtimes[pieceIndex]
  if (!runtime) return session
  if (now < runtime.readingEndsAt || now > runtime.claimEndsAt) return session
  if (pieceIndex !== session.activePieceIndex) return session

  const already = runtime.queue.some(
    (entry) => entry.whatsapp === session.participant!.whatsapp && !entry.withdrawn,
  )
  if (already) return session

  const entry: QueueEntry = {
    id: `${runtime.pieceId}-${session.participant.whatsapp}-${now}`,
    name: session.participant.name,
    whatsapp: session.participant.whatsapp,
    claimedAt: now,
    withdrawn: false,
  }

  const runtimes = session.runtimes.map((item, index) =>
    index === pieceIndex ? { ...item, queue: [...item.queue, entry] } : item,
  )

  return { ...session, runtimes }
}

export function withdrawPiece(session: DropSession, pieceIndex: number): DropSession {
  if (!session.participant) return session
  const whatsapp = session.participant.whatsapp

  const runtimes = session.runtimes.map((item, index) => {
    if (index !== pieceIndex) return item
    return {
      ...item,
      queue: item.queue.map((entry) =>
        entry.whatsapp === whatsapp && !entry.withdrawn
          ? { ...entry, withdrawn: true }
          : entry,
      ),
    }
  })

  return { ...session, runtimes }
}

export function leaderOf(queue: QueueEntry[]): QueueEntry | null {
  return queue.find((entry) => !entry.withdrawn) ?? null
}
