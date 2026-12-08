import { createServiceClient } from "@/lib/supabase/service";

export type Standing = "ok" | "reduced" | "blocked";
export type DropStatus = "scheduled" | "live" | "ended";
export type DropPhase = "waiting" | "reading" | "dispute" | "done";

export type Piece = {
  id: number;
  position: number;
  name: string;
  price: number;
  size: string;
  measurements: string;
  photos: { position: number; alt: string }[];
};

export type QueueCard = {
  id: number;
  pieceId: number;
  displayName: string;
  standing: "normal" | "reduced";
  status: "waiting" | "withdrawn" | "called";
  joinedAt: string;
  mine: boolean;
  rank: number | null;
};

export type Participant = {
  id: number;
  name: string;
  whatsapp: string;
  standing: Standing;
};

export type DropSummary = {
  id: number;
  title: string;
  scheduledFor: string;
  startsAt: string;
  status: DropStatus;
  phase: DropPhase;
};

export type ActiveDrop = {
  id: number;
  title: string;
  scheduledFor: string;
  startsAt: string;
  status: DropStatus;
  phase: DropPhase;
  phaseEndsAt: string | null;
  whatsappGroupUrl: string;
  keyword: string;
  prepSeconds: number;
  readSeconds: number;
  disputeSeconds: number;
  currentPosition: number;
  pieces: Piece[];
  queue: QueueCard[];
};

type DropRow = {
  id: number;
  title: string;
  scheduled_for: string;
  starts_at: string;
  status: DropStatus;
  phase: DropPhase;
  phase_ends_at: string | null;
  whatsapp_group_url: string;
  keyword: string;
  prep_seconds: number;
  read_seconds: number;
  dispute_seconds: number;
  current_position: number;
};

const DROP_SELECT =
  "id, title, scheduled_for, starts_at, status, phase, phase_ends_at, whatsapp_group_url, keyword, prep_seconds, read_seconds, dispute_seconds, current_position";

export function dropStatusLabel(status: DropStatus) {
  if (status === "live") return "Ao vivo";
  if (status === "ended") return "Encerrado";
  return "Agendado";
}

export function rankQueue(
  rows: {
    id: number;
    piece_id: number;
    display_name: string;
    standing: "normal" | "reduced";
    status: "waiting" | "withdrawn" | "called";
    joined_at: string;
    participant_id: number;
  }[],
  myId: number | null,
): QueueCard[] {
  const ranks = new Map<number, number>();
  const byPiece = new Map<number, typeof rows>();

  for (const row of rows) {
    if (row.status !== "waiting") continue;
    const list = byPiece.get(row.piece_id) ?? [];
    list.push(row);
    byPiece.set(row.piece_id, list);
  }

  for (const [, list] of byPiece) {
    list
      .sort((a, b) => {
        const priority = Number(a.standing === "reduced") - Number(b.standing === "reduced");
        if (priority !== 0) return priority;
        const time = a.joined_at.localeCompare(b.joined_at);
        if (time !== 0) return time;
        return a.id - b.id;
      })
      .forEach((row, index) => ranks.set(row.id, index + 1));
  }

  return rows
    .map((row) => ({
      id: row.id,
      pieceId: row.piece_id,
      displayName: row.display_name,
      standing: row.standing,
      status: row.status,
      joinedAt: row.joined_at,
      mine: row.participant_id === myId,
      rank: ranks.get(row.id) ?? null,
    }))
    .sort((a, b) => {
      const byPieceId = a.pieceId - b.pieceId;
      if (byPieceId !== 0) return byPieceId;
      const group = (status: QueueCard["status"]) =>
        status === "waiting" ? 0 : status === "called" ? 1 : 2;
      const byGroup = group(a.status) - group(b.status);
      if (byGroup !== 0) return byGroup;
      return (a.rank ?? 999) - (b.rank ?? 999);
    });
}

async function loadPiecesAndQueue(dropId: number, myId: number | null) {
  const supabase = createServiceClient();
  const { data: pieceRows } = await supabase
    .from("pieces")
    .select("id, position, name, price, size, measurements, piece_photos(position, alt)")
    .eq("drop_id", dropId)
    .order("position");

  const pieces: Piece[] = (pieceRows ?? []).map((piece) => {
    const photos = Array.isArray(piece.piece_photos) ? piece.piece_photos : [];
    return {
      id: piece.id,
      position: piece.position,
      name: piece.name,
      price: Number(piece.price),
      size: piece.size,
      measurements: piece.measurements,
      photos: [...photos].sort((a, b) => a.position - b.position),
    };
  });

  const pieceIds = pieces.map((piece) => piece.id);
  const { data: queueRows } = pieceIds.length
    ? await supabase
        .from("queue_entries")
        .select("id, piece_id, display_name, standing, status, joined_at, participant_id")
        .in("piece_id", pieceIds)
    : { data: [] };

  return { pieces, queue: rankQueue(queueRows ?? [], myId) };
}

function toActiveDrop(row: DropRow, pieces: Piece[], queue: QueueCard[]): ActiveDrop {
  return {
    id: row.id,
    title: row.title,
    scheduledFor: row.scheduled_for,
    startsAt: row.starts_at,
    status: row.status,
    phase: row.phase,
    phaseEndsAt: row.phase_ends_at,
    whatsappGroupUrl: row.whatsapp_group_url,
    keyword: row.keyword,
    prepSeconds: row.prep_seconds ?? 300,
    readSeconds: row.read_seconds,
    disputeSeconds: row.dispute_seconds,
    currentPosition: row.current_position,
    pieces,
    queue,
  };
}

export async function listDrops(): Promise<DropSummary[]> {
  const { data, error } = await createServiceClient()
    .from("drops")
    .select("id, title, scheduled_for, starts_at, status, phase")
    .order("id", { ascending: false });
  if (error || !data) return [];
  return data.map((row) => ({
    id: row.id,
    title: row.title,
    scheduledFor: row.scheduled_for,
    startsAt: row.starts_at,
    status: row.status as DropStatus,
    phase: row.phase as DropPhase,
  }));
}

export function pickDefaultDropId(drops: DropSummary[]) {
  return (
    drops.find((drop) => drop.status === "live")?.id ??
    drops.find((drop) => drop.status === "scheduled")?.id ??
    drops[0]?.id ??
    null
  );
}

export async function getDropById(
  dropId: number,
  myId: number | null = null,
): Promise<ActiveDrop | null> {
  const supabase = createServiceClient();
  let { data, error } = await supabase.from("drops").select(DROP_SELECT).eq("id", dropId).maybeSingle();

  // Produção pode ainda não ter a migration de prep_seconds.
  if (error && /prep_seconds/i.test(error.message)) {
    const fallback = await supabase
      .from("drops")
      .select(
        "id, title, scheduled_for, starts_at, status, phase, phase_ends_at, whatsapp_group_url, keyword, read_seconds, dispute_seconds, current_position",
      )
      .eq("id", dropId)
      .maybeSingle();
    data = fallback.data as DropRow | null;
    error = fallback.error;
  }

  if (error || !data) return null;
  const row = { ...(data as DropRow), prep_seconds: (data as DropRow).prep_seconds ?? 300 };
  const { pieces, queue } = await loadPiecesAndQueue(row.id, myId);
  return toActiveDrop(row, pieces, queue);
}

async function selectDrops(orderDesc = true) {
  const supabase = createServiceClient();
  const ordered = () => {
    const query = supabase.from("drops").select(DROP_SELECT);
    return orderDesc ? query.order("id", { ascending: false }) : query;
  };

  let { data, error } = await ordered();
  if (error && /prep_seconds/i.test(error.message)) {
    const query = supabase
      .from("drops")
      .select(
        "id, title, scheduled_for, starts_at, status, phase, phase_ends_at, whatsapp_group_url, keyword, read_seconds, dispute_seconds, current_position",
      );
    const fallback = await (orderDesc ? query.order("id", { ascending: false }) : query);
    data = (fallback.data ?? []).map((row) => ({
      ...(row as DropRow),
      prep_seconds: (row as { prep_seconds?: number }).prep_seconds ?? 300,
    })) as DropRow[];
    error = fallback.error;
  }

  return { data: (data as DropRow[] | null) ?? null, error };
}

export async function getActiveDrop(myId: number | null = null): Promise<ActiveDrop | null> {
  const { data: drops, error } = await selectDrops(true);
  if (error || !drops?.length) return null;

  const chosen =
    drops.find((drop) => drop.status === "live") ??
    drops.find((drop) => drop.status === "scheduled") ??
    drops[0];

  const { pieces, queue } = await loadPiecesAndQueue(chosen.id, myId);
  return toActiveDrop({ ...chosen, prep_seconds: chosen.prep_seconds ?? 300 }, pieces, queue);
}

export async function getParticipant(id: number): Promise<Participant | null> {
  const { data } = await createServiceClient()
    .from("participants")
    .select("id, name, whatsapp, standing")
    .eq("id", id)
    .maybeSingle();
  return data;
}
