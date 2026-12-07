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
  read_seconds: number;
  dispute_seconds: number;
  current_position: number;
};

function rankQueue(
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
  const waiting = rows
    .filter((row) => row.status === "waiting")
    .sort((a, b) => {
      const priority = Number(a.standing === "reduced") - Number(b.standing === "reduced");
      if (priority !== 0) return priority;
      const time = a.joined_at.localeCompare(b.joined_at);
      if (time !== 0) return time;
      return a.id - b.id;
    });
  const ranks = new Map(waiting.map((row, index) => [row.id, index + 1]));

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
      const group = (status: QueueCard["status"]) =>
        status === "waiting" ? 0 : status === "called" ? 1 : 2;
      const byGroup = group(a.status) - group(b.status);
      if (byGroup !== 0) return byGroup;
      return (a.rank ?? 999) - (b.rank ?? 999);
    });
}

export async function getActiveDrop(myId: number | null = null): Promise<ActiveDrop | null> {
  const supabase = createServiceClient();
  const { data: drops, error } = await supabase
    .from("drops")
    .select(
      "id, title, scheduled_for, starts_at, status, phase, phase_ends_at, whatsapp_group_url, keyword, read_seconds, dispute_seconds, current_position",
    )
    .order("id", { ascending: false });

  if (error || !drops?.length) return null;

  const rows = drops as DropRow[];
  const chosen =
    rows.find((drop) => drop.status === "live") ??
    rows.find((drop) => drop.status === "scheduled") ??
    rows[0];

  const { data: pieceRows } = await supabase
    .from("pieces")
    .select("id, position, name, price, size, measurements, piece_photos(position, alt)")
    .eq("drop_id", chosen.id)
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

  return {
    id: chosen.id,
    title: chosen.title,
    scheduledFor: chosen.scheduled_for,
    startsAt: chosen.starts_at,
    status: chosen.status,
    phase: chosen.phase,
    phaseEndsAt: chosen.phase_ends_at,
    whatsappGroupUrl: chosen.whatsapp_group_url,
    keyword: chosen.keyword,
    readSeconds: chosen.read_seconds,
    disputeSeconds: chosen.dispute_seconds,
    currentPosition: chosen.current_position,
    pieces,
    queue: rankQueue(queueRows ?? [], myId),
  };
}

export async function getParticipant(id: number): Promise<Participant | null> {
  const { data } = await createServiceClient()
    .from("participants")
    .select("id, name, whatsapp, standing")
    .eq("id", id)
    .maybeSingle();
  return data;
}
