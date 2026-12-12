import { createServiceClient } from "@/lib/supabase/service";
import type { ClaimMode } from "@/lib/keywords";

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
  details: string;
  keyword: string | null;
  photos: { position: number; alt: string; url: string | null }[];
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
  claimMode: ClaimMode;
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
  claim_mode?: ClaimMode;
  prep_seconds: number;
  read_seconds: number;
  dispute_seconds: number;
  current_position: number;
};

const DROP_SELECT =
  "id, title, scheduled_for, starts_at, status, phase, phase_ends_at, whatsapp_group_url, claim_mode, prep_seconds, read_seconds, dispute_seconds, current_position";

const DROP_SELECT_NO_CLAIM =
  "id, title, scheduled_for, starts_at, status, phase, phase_ends_at, whatsapp_group_url, prep_seconds, read_seconds, dispute_seconds, current_position";

const DROP_SELECT_LEGACY =
  "id, title, scheduled_for, starts_at, status, phase, phase_ends_at, whatsapp_group_url, read_seconds, dispute_seconds, current_position";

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

function photoPublicUrl(path: string | null | undefined) {
  if (!path || !process.env.NEXT_PUBLIC_SUPABASE_URL) return null;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/pieces/${path}`;
}

async function loadPiecesAndQueue(dropId: number, myId: number | null, withQueue = true) {
  const supabase = createServiceClient();
  const rich =
    "id, position, name, price, size, measurements, details, keyword, piece_photos(position, alt, storage_path)";
  const withoutDetails =
    "id, position, name, price, size, measurements, keyword, piece_photos(position, alt, storage_path)";
  const withoutPath =
    "id, position, name, price, size, measurements, keyword, piece_photos(position, alt)";
  const withoutKeyword =
    "id, position, name, price, size, measurements, piece_photos(position, alt)";
  const selected = await supabase.from("pieces").select(rich).eq("drop_id", dropId).order("position");
  const withPath =
    selected.error && /details/i.test(selected.error.message)
      ? await supabase.from("pieces").select(withoutDetails).eq("drop_id", dropId).order("position")
      : selected;
  const pieceQuery =
    withPath.error && /storage_path/i.test(withPath.error.message)
      ? await supabase.from("pieces").select(withoutPath).eq("drop_id", dropId).order("position")
      : withPath;
  const resolved =
    pieceQuery.error && /keyword/i.test(pieceQuery.error.message)
      ? await supabase.from("pieces").select(withoutKeyword).eq("drop_id", dropId).order("position")
      : pieceQuery;
  const pieceRows = ((resolved.data ?? []) as unknown) as Array<{
    id: number;
    position: number;
    name: string;
    price: number;
    size: string;
    measurements: string;
    details?: string | null;
    keyword?: string | null;
    piece_photos: { position: number; alt: string; storage_path?: string | null }[] | null;
  }>;

  const pieces: Piece[] = pieceRows.map((piece) => {
    const photos = Array.isArray(piece.piece_photos) ? piece.piece_photos : [];
    const keyword = typeof piece.keyword === "string" ? piece.keyword : null;
    return {
      id: piece.id,
      position: piece.position,
      name: piece.name,
      price: Number(piece.price),
      size: piece.size,
      measurements: piece.measurements,
      details: typeof piece.details === "string" ? piece.details : "",
      keyword,
      photos: [...photos]
        .sort((a, b) => a.position - b.position)
        .map((photo) => ({
          position: photo.position,
          alt: photo.alt,
          url: photoPublicUrl(photo.storage_path),
        })),
    };
  });

  if (!withQueue) return { pieces, queue: [] as QueueCard[] };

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
    claimMode: row.claim_mode === "keyword" ? "keyword" : "button",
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

export function concealKeywords(drop: ActiveDrop): ActiveDrop {
  const reveal = drop.claimMode === "keyword" && drop.status === "live" && drop.phase === "dispute";
  return {
    ...drop,
    pieces: drop.pieces.map((piece) => ({
      ...piece,
      keyword: reveal && piece.position === drop.currentPosition ? piece.keyword : null,
    })),
  };
}

async function readDropRows(orderDesc: boolean, dropId?: number) {
  const supabase = createServiceClient();
  const run = (columns: string) => {
    let query = supabase.from("drops").select(columns);
    if (dropId) query = query.eq("id", dropId);
    return orderDesc ? query.order("id", { ascending: false }) : query;
  };

  let result = await run(DROP_SELECT);
  if (result.error && /claim_mode/i.test(result.error.message)) {
    result = await run(DROP_SELECT_NO_CLAIM);
  }
  if (result.error && /prep_seconds/i.test(result.error.message)) {
    result = await run(DROP_SELECT_LEGACY);
  }

  const data = ((result.data ?? []) as unknown as DropRow[]).map((row) => ({
    ...row,
    prep_seconds: row.prep_seconds ?? 300,
  }));
  return { data, error: result.error };
}

export async function getDropSummary(dropId: number): Promise<DropSummary | null> {
  const { data, error } = await readDropRows(false, dropId);
  const row = data[0];
  if (error || !row) return null;
  return {
    id: row.id,
    title: row.title,
    scheduledFor: row.scheduled_for,
    startsAt: row.starts_at,
    status: row.status,
    phase: row.phase,
  };
}

export async function getDropById(
  dropId: number,
  myId: number | null = null,
  withQueue = true,
): Promise<ActiveDrop | null> {
  const { data, error } = await readDropRows(false, dropId);
  const row = data[0];
  if (error || !row) return null;
  const { pieces, queue } = await loadPiecesAndQueue(row.id, myId, withQueue);
  return toActiveDrop(row, pieces, queue);
}

async function selectDrops(orderDesc = true) {
  return readDropRows(orderDesc);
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

const COUNTDOWN_WINDOW_MS = 5 * 60 * 1000;

function scheduledCountdownOpen(startsAt: string, serverNow: string) {
  const startsIn = new Date(startsAt).getTime() - new Date(serverNow).getTime();
  return startsIn > 0 && startsIn <= COUNTDOWN_WINDOW_MS;
}

export async function getRoomDrop(myId: number | null, serverNow: string): Promise<ActiveDrop | null> {
  const { data: drops, error } = await selectDrops(true);
  if (error || !drops?.length) return null;

  const chosen =
    drops.find((drop) => drop.status === "live") ??
    drops.find((drop) => drop.status === "scheduled" && scheduledCountdownOpen(drop.starts_at, serverNow)) ??
    drops.find((drop) => drop.status === "ended") ??
    drops.find((drop) => drop.status === "scheduled") ??
    drops[0];

  const { pieces, queue } = await loadPiecesAndQueue(chosen.id, myId);
  return toActiveDrop({ ...chosen, prep_seconds: chosen.prep_seconds ?? 300 }, pieces, queue);
}

export async function getServerNow() {
  const { data, error } = await createServiceClient().rpc("server_now");
  if (error || !data) return new Date().toISOString();
  return typeof data === "string" ? data : new Date(String(data)).toISOString();
}

export async function getParticipant(id: number): Promise<Participant | null> {
  const { data } = await createServiceClient()
    .from("participants")
    .select("id, name, whatsapp, standing")
    .eq("id", id)
    .maybeSingle();
  return data;
}
