export type Phase = 'landing' | 'entry' | 'countdown' | 'drop' | 'ended'

export type PieceImage = {
  id: string
  src: string
  alt: string
}

export type Piece = {
  id: string
  name: string
  price: number
  size: string
  measurements: string[]
  notes?: string
  images: PieceImage[]
}

export type QueueEntry = {
  id: string
  name: string
  whatsapp: string
  claimedAt: number
  withdrawn: boolean
}

export type Participant = {
  name: string
  whatsapp: string
}

export type PieceRuntime = {
  pieceId: string
  readingEndsAt: number
  claimEndsAt: number
  queue: QueueEntry[]
}

export type DropConfig = {
  brandName: string
  tagline: string
  nextDropLabel: string
  whatsappGroupUrl: string
  countdownMs: number
  readingMs: number
  claimMs: number
  pieces: Piece[]
}

export type DropSession = {
  phase: Phase
  participant: Participant | null
  countdownEndsAt: number | null
  dropStartedAt: number | null
  activePieceIndex: number
  viewingPieceIndex: number
  runtimes: PieceRuntime[]
}
