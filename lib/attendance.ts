export const ATTENDANCE_LIMIT_MS = 10 * 60 * 1000;

export type AttendanceStatus = "not_started" | "in_progress" | "sold" | "withdrew" | "closed";
export type ItemOutcome = "pending" | "sold" | "passed";
export type PassReason = "no_response" | "withdrew" | "declined";
export type Destination = "bag" | "ship_now";
export type Fulfillment = "in_bag" | "awaiting_shipment" | "shipped" | "received";
export type ClientEventKind = "no_response" | "withdrew";
export type Indicator = "frequent" | "committed" | "attention_no_response" | "attention_withdrew";

export type QueueCandidate = {
  id: number;
  pieceId: number;
  participantId: number;
  standing: "normal" | "reduced";
  status: string;
  joinedAt: string;
};

export type PlannedItem = {
  participantId: number;
  pieceId: number;
  queueEntryId: number;
  outcome: "pending" | "sold";
};

export type ClientStats = {
  drops: number;
  piecesBought: number;
  noResponse: number;
  withdrew: number;
};

export const STATUS_LABEL: Record<AttendanceStatus, string> = {
  not_started: "Não iniciado",
  in_progress: "Em andamento",
  sold: "Vendido",
  withdrew: "Desistência",
  closed: "Encerrado",
};

export const FULFILLMENT_LABEL: Record<Fulfillment, string> = {
  in_bag: "Na sacolinha",
  awaiting_shipment: "Aguardando envio",
  shipped: "Enviado",
  received: "Recebido pela cliente",
};

export const EVENT_LABEL: Record<ClientEventKind, string> = {
  no_response: "Prazo excedido",
  withdrew: "Desistiu da compra",
};

export const INDICATOR_LABEL: Record<Indicator, string> = {
  frequent: "Cliente frequente",
  committed: "Cliente comprometida",
  attention_no_response: "Atenção – não responde",
  attention_withdrew: "Atenção – desistências",
};

export function compareQueue(
  a: { standing: "normal" | "reduced"; joinedAt: string; id: number },
  b: { standing: "normal" | "reduced"; joinedAt: string; id: number },
) {
  const priority = Number(a.standing === "reduced") - Number(b.standing === "reduced");
  if (priority !== 0) return priority;
  const time = a.joinedAt.localeCompare(b.joinedAt);
  if (time !== 0) return time;
  return a.id - b.id;
}

export function nextInLine(entries: QueueCandidate[], pieceId: number): QueueCandidate | null {
  const waiting = entries
    .filter((entry) => entry.pieceId === pieceId && entry.status === "waiting")
    .sort(compareQueue);
  return waiting[0] ?? null;
}

function initialHolder(entries: QueueCandidate[], pieceId: number): QueueCandidate | null {
  const pool = entries.filter(
    (entry) => entry.pieceId === pieceId && (entry.status === "waiting" || entry.status === "called"),
  );
  const called = pool.filter((entry) => entry.status === "called").sort(compareQueue);
  if (called[0]) return called[0];
  const waiting = pool.filter((entry) => entry.status === "waiting").sort(compareQueue);
  return waiting[0] ?? null;
}

export function planInitialOffers(input: {
  pieces: { id: number; position: number }[];
  entries: QueueCandidate[];
  sales: { pieceId: number; participantId: number; queueEntryId: number }[];
  takenPieceIds: number[];
}): PlannedItem[] {
  const taken = new Set(input.takenPieceIds);
  const salesByPiece = new Map(input.sales.map((sale) => [sale.pieceId, sale]));
  const planned: PlannedItem[] = [];
  const ordered = [...input.pieces].sort((a, b) => a.position - b.position || a.id - b.id);

  for (const piece of ordered) {
    if (taken.has(piece.id)) continue;
    const sale = salesByPiece.get(piece.id);
    if (sale) {
      planned.push({
        participantId: sale.participantId,
        pieceId: piece.id,
        queueEntryId: sale.queueEntryId,
        outcome: "sold",
      });
      continue;
    }
    const holder = initialHolder(input.entries, piece.id);
    if (!holder) continue;
    planned.push({
      participantId: holder.participantId,
      pieceId: piece.id,
      queueEntryId: holder.id,
      outcome: "pending",
    });
  }

  return planned;
}

export function resolveAttendanceStatus(
  current: AttendanceStatus,
  items: { outcome: ItemOutcome; passReason: PassReason | null }[],
): AttendanceStatus {
  const pending = items.some((item) => item.outcome === "pending");
  if (pending) {
    if (current === "withdrew") return "withdrew";
    if (current === "in_progress") return "in_progress";
    if (current === "not_started") return "not_started";
    return "in_progress";
  }
  if (items.some((item) => item.outcome === "sold")) return "sold";
  if (current === "withdrew" || items.some((item) => item.passReason === "withdrew")) return "withdrew";
  return "closed";
}

export function passReasonFor(input: {
  status: AttendanceStatus;
  messagePreparedAt: string | null;
  nowMs: number;
  anySold: boolean;
}): PassReason | null {
  if (input.status === "withdrew") return "withdrew";
  const prepared = input.messagePreparedAt ? new Date(input.messagePreparedAt).getTime() : null;
  const over = prepared != null && input.nowMs - prepared >= ATTENDANCE_LIMIT_MS;
  if (over && !input.anySold) return "no_response";
  if (input.status === "in_progress" || over) return "declined";
  return null;
}

export function formatAttendanceClock(elapsedMs: number, limitMs = ATTENDANCE_LIMIT_MS) {
  const over = elapsedMs >= limitMs;
  const shown = over ? limitMs : Math.max(0, limitMs - elapsedMs);
  const totalSeconds = Math.floor(shown / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const text = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  return { text, over };
}

export function indicatorsFor(stats: ClientStats): Indicator[] {
  const indicators: Indicator[] = [];
  if (stats.drops >= 3) indicators.push("frequent");
  if (stats.piecesBought >= 2 && stats.noResponse === 0 && stats.withdrew === 0) {
    indicators.push("committed");
  }
  if (stats.noResponse >= 2) indicators.push("attention_no_response");
  if (stats.withdrew >= 2) indicators.push("attention_withdrew");
  return indicators;
}

export function pieceBucket(items: { outcome: ItemOutcome; messagePrepared: boolean }[]) {
  if (items.some((item) => item.outcome === "sold")) return "concluded" as const;
  const pending = items.filter((item) => item.outcome === "pending");
  if (pending.some((item) => item.messagePrepared)) return "in_service" as const;
  if (pending.length > 0) return "waiting" as const;
  return "none" as const;
}

export function isOpenStatus(status: AttendanceStatus) {
  return status === "not_started" || status === "in_progress";
}

export type PieceGlance = {
  size: string;
  measurements: string;
  details: string;
  photos: { src: string; alt: string }[];
};

export type BoardPiece = PieceGlance & {
  itemId: number;
  pieceId: number;
  position: number;
  name: string;
  price: number;
  outcome: ItemOutcome;
  passReason: PassReason | null;
  destination: Destination | null;
  fulfillment: Fulfillment | null;
};

export type BoardCard = {
  id: number;
  participantId: number;
  name: string;
  whatsapp: string;
  status: AttendanceStatus;
  messagePreparedAt: string | null;
  pieces: BoardPiece[];
  tags: ClientEventKind[];
  indicators: Indicator[];
};

export type AttendanceBoard = {
  dropId: number;
  title: string;
  serverNow: string;
  template: string;
  summary: { concluded: number; inService: number; waiting: number; none: number };
  unclaimed: ({ id: number; position: number; name: string; price: number } & PieceGlance)[];
  cards: BoardCard[];
};

export function cardIsClosed(card: BoardCard) {
  const active = card.pieces.some((piece) => piece.outcome === "pending" || piece.outcome === "sold");
  return !active;
}
