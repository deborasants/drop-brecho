import {
  cardIsClosed,
  indicatorsFor,
  isOpenStatus,
  nextInLine,
  passReasonFor,
  pieceBucket,
  planInitialOffers,
  resolveAttendanceStatus,
  type AttendanceBoard,
  type AttendanceStatus,
  type BoardCard,
  type BoardPiece,
  type ClientStats,
  type Destination,
  type Fulfillment,
  type ItemOutcome,
  type PassReason,
  type PlannedItem,
  type QueueCandidate,
} from "@/lib/attendance";
import { createServiceClient } from "@/lib/supabase/service";
import { DEFAULT_ATTENDANCE_TEMPLATE, renderAttendanceMessage, whatsappHref } from "@/lib/whatsapp";

type AttendanceRow = {
  id: number;
  drop_id: number;
  participant_id: number;
  status: AttendanceStatus;
  message_prepared_at: string | null;
};

type ItemRow = {
  id: number;
  attendance_id: number;
  piece_id: number;
  queue_entry_id: number;
  outcome: ItemOutcome;
  pass_reason: PassReason | null;
  destination: Destination | null;
  fulfillment: Fulfillment | null;
};

function isUnique(error: { code?: string } | null) {
  return error?.code === "23505";
}

async function serverNow() {
  const { data, error } = await createServiceClient().rpc("server_now");
  if (error || !data) return new Date().toISOString();
  return typeof data === "string" ? data : new Date(String(data)).toISOString();
}

async function attachItems(attendanceId: number, items: PlannedItem[]) {
  const supabase = createServiceClient();
  for (const item of items) {
    const { error } = await supabase.from("attendance_items").insert({
      attendance_id: attendanceId,
      piece_id: item.pieceId,
      queue_entry_id: item.queueEntryId,
      outcome: item.outcome,
    });
    if (error && !isUnique(error)) return error.message;
    if (!error) {
      await supabase
        .from("queue_entries")
        .update({ status: item.outcome === "sold" ? "sold" : "offered" })
        .eq("id", item.queueEntryId);
    }
  }
  return null;
}

async function openAttendance(dropId: number, participantId: number, status: AttendanceStatus, items: PlannedItem[]) {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("attendances")
    .insert({ drop_id: dropId, participant_id: participantId, status })
    .select("id")
    .single();

  if (error || !data) {
    if (isUnique(error) && isOpenStatus(status)) {
      const { data: existing } = await supabase
        .from("attendances")
        .select("id")
        .eq("drop_id", dropId)
        .eq("participant_id", participantId)
        .in("status", ["not_started", "in_progress"])
        .maybeSingle();
      if (existing) return attachItems(existing.id, items);
    }
    return error?.message ?? "Não consegui abrir o atendimento.";
  }

  return attachItems(data.id, items);
}

export async function ensureAttendances(dropId: number) {
  const supabase = createServiceClient();
  const { data: drop, error: dropError } = await supabase
    .from("drops")
    .select("id, status")
    .eq("id", dropId)
    .maybeSingle();
  if (dropError) return dropError.message;
  if (!drop || drop.status !== "ended") return null;

  const { data: pieceRows, error: pieceError } = await supabase
    .from("pieces")
    .select("id, position")
    .eq("drop_id", dropId);
  if (pieceError) return pieceError.message;
  const pieces = pieceRows ?? [];
  const pieceIds = pieces.map((piece) => piece.id);
  if (pieceIds.length === 0) return null;

  const [{ data: entryRows, error: entryError }, { data: saleRows, error: saleError }, { data: attendanceRows, error: attendanceError }] =
    await Promise.all([
      supabase
        .from("queue_entries")
        .select("id, piece_id, participant_id, standing, status, joined_at")
        .in("piece_id", pieceIds),
      supabase.from("sales").select("piece_id, participant_id, queue_entry_id").eq("drop_id", dropId),
      supabase.from("attendances").select("id, participant_id, status").eq("drop_id", dropId),
    ]);
  const failed = entryError ?? saleError ?? attendanceError;
  if (failed) return failed.message;

  const attendanceIds = (attendanceRows ?? []).map((row) => row.id);
  const { data: itemRows, error: itemError } = attendanceIds.length
    ? await supabase.from("attendance_items").select("piece_id, outcome").in("attendance_id", attendanceIds)
    : { data: [] as { piece_id: number; outcome: ItemOutcome }[], error: null };
  if (itemError) return itemError.message;

  const takenPieceIds = (itemRows ?? [])
    .filter((item) => item.outcome === "pending" || item.outcome === "sold")
    .map((item) => item.piece_id);

  const entries: QueueCandidate[] = (entryRows ?? []).map((row) => ({
    id: row.id,
    pieceId: row.piece_id,
    participantId: row.participant_id,
    standing: row.standing === "reduced" ? "reduced" : "normal",
    status: row.status,
    joinedAt: row.joined_at,
  }));

  const planned = planInitialOffers({
    pieces,
    entries,
    sales: (saleRows ?? []).map((sale) => ({
      pieceId: sale.piece_id,
      participantId: sale.participant_id,
      queueEntryId: sale.queue_entry_id,
    })),
    takenPieceIds,
  });

  const pending = new Map<number, PlannedItem[]>();
  const sold = new Map<number, PlannedItem[]>();
  for (const item of planned) {
    const bucket = item.outcome === "sold" ? sold : pending;
    const list = bucket.get(item.participantId) ?? [];
    list.push(item);
    bucket.set(item.participantId, list);
  }

  for (const [participantId, items] of pending) {
    const open = (attendanceRows ?? []).find(
      (row) => row.participant_id === participantId && isOpenStatus(row.status as AttendanceStatus),
    );
    const problem = open
      ? await attachItems(open.id, items)
      : await openAttendance(dropId, participantId, "not_started", items);
    if (problem) return problem;
  }

  for (const [participantId, items] of sold) {
    const problem = await openAttendance(dropId, participantId, "sold", items);
    if (problem) return problem;
  }

  return null;
}

async function loadStats(participantIds: number[]) {
  const stats = new Map<number, ClientStats>();
  for (const id of participantIds) {
    stats.set(id, { drops: 0, piecesBought: 0, noResponse: 0, withdrew: 0 });
  }
  if (participantIds.length === 0) return stats;

  const supabase = createServiceClient();
  const [{ data: events }, { data: entries }, { data: sales }, { data: peopleAttendances }] = await Promise.all([
    supabase.from("client_events").select("participant_id, kind").in("participant_id", participantIds),
    supabase.from("queue_entries").select("participant_id, piece_id").in("participant_id", participantIds),
    supabase.from("sales").select("participant_id, piece_id").in("participant_id", participantIds),
    supabase.from("attendances").select("id, participant_id").in("participant_id", participantIds),
  ]);

  for (const event of events ?? []) {
    const current = stats.get(event.participant_id);
    if (!current) continue;
    if (event.kind === "no_response") current.noResponse += 1;
    if (event.kind === "withdrew") current.withdrew += 1;
  }

  const pieceIds = [...new Set((entries ?? []).map((entry) => entry.piece_id))];
  const { data: pieces } = pieceIds.length
    ? await supabase.from("pieces").select("id, drop_id").in("id", pieceIds)
    : { data: [] as { id: number; drop_id: number }[] };
  const dropByPiece = new Map((pieces ?? []).map((piece) => [piece.id, piece.drop_id]));
  const dropsByPerson = new Map<number, Set<number>>();
  for (const entry of entries ?? []) {
    const dropId = dropByPiece.get(entry.piece_id);
    if (!dropId) continue;
    const set = dropsByPerson.get(entry.participant_id) ?? new Set<number>();
    set.add(dropId);
    dropsByPerson.set(entry.participant_id, set);
  }
  for (const [participantId, drops] of dropsByPerson) {
    const current = stats.get(participantId);
    if (current) current.drops = drops.size;
  }

  const attendanceParticipant = new Map((peopleAttendances ?? []).map((row) => [row.id, row.participant_id]));
  const attendanceIds = [...attendanceParticipant.keys()];
  const { data: soldItems } = attendanceIds.length
    ? await supabase
        .from("attendance_items")
        .select("attendance_id, piece_id")
        .in("attendance_id", attendanceIds)
        .eq("outcome", "sold")
    : { data: [] as { attendance_id: number; piece_id: number }[] };

  const bought = new Map<number, Set<number>>();
  for (const sale of sales ?? []) {
    const set = bought.get(sale.participant_id) ?? new Set<number>();
    set.add(sale.piece_id);
    bought.set(sale.participant_id, set);
  }
  for (const item of soldItems ?? []) {
    const participantId = attendanceParticipant.get(item.attendance_id);
    if (!participantId) continue;
    const set = bought.get(participantId) ?? new Set<number>();
    set.add(item.piece_id);
    bought.set(participantId, set);
  }
  for (const [participantId, piecesBought] of bought) {
    const current = stats.get(participantId);
    if (current) current.piecesBought = piecesBought.size;
  }

  return stats;
}

type PiecePhotoRow = { position: number; alt: string | null; storage_path?: string | null };

type PieceBoardRow = {
  id: number;
  position: number;
  name: string;
  price: number;
  size?: string | null;
  measurements?: string | null;
  details?: string | null;
  piece_photos?: PiecePhotoRow[] | null;
};

function photoPublicUrl(path: string | null | undefined) {
  if (!path || !process.env.NEXT_PUBLIC_SUPABASE_URL) return null;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/pieces/${path}`;
}

function glanceFrom(row: PieceBoardRow) {
  const photos = Array.isArray(row.piece_photos) ? row.piece_photos : [];
  return {
    id: row.id,
    position: row.position,
    name: row.name,
    price: Number(row.price),
    size: row.size ?? "",
    measurements: row.measurements ?? "",
    details: typeof row.details === "string" ? row.details : "",
    photos: [...photos]
      .sort((a, b) => a.position - b.position)
      .flatMap((photo) => {
        const src = photoPublicUrl(photo.storage_path);
        return src ? [{ src, alt: photo.alt || row.name }] : [];
      }),
  };
}

async function loadBoardPieces(
  supabase: ReturnType<typeof createServiceClient>,
  dropId: number,
): Promise<{ error: string | null; rows: ReturnType<typeof glanceFrom>[] }> {
  const rich =
    "id, position, name, price, size, measurements, details, piece_photos(position, alt, storage_path)";
  const plain = "id, position, name, price, size, measurements, piece_photos(position, alt, storage_path)";
  const selected = await supabase.from("pieces").select(rich).eq("drop_id", dropId).order("position");
  const resolved =
    selected.error && /details/i.test(selected.error.message)
      ? await supabase.from("pieces").select(plain).eq("drop_id", dropId).order("position")
      : selected;
  if (resolved.error) return { error: resolved.error.message, rows: [] };
  const rows = ((resolved.data ?? []) as unknown as PieceBoardRow[]).map(glanceFrom);
  return { error: null, rows };
}

export async function loadAttendanceBoard(dropId: number): Promise<{ error: string | null; board: AttendanceBoard | null }> {
  const problem = await ensureAttendances(dropId);
  if (problem) return { error: problem, board: null };

  const supabase = createServiceClient();
  const { data: drop, error: dropError } = await supabase
    .from("drops")
    .select("id, title, status")
    .eq("id", dropId)
    .maybeSingle();
  if (dropError) return { error: dropError.message, board: null };
  if (!drop) return { error: "Drop não encontrado.", board: null };

  const pieceRows = await loadBoardPieces(supabase, dropId);
  if (pieceRows.error) return { error: pieceRows.error, board: null };

  const { data: attendanceRows, error: attendanceError } = await supabase
    .from("attendances")
    .select("id, drop_id, participant_id, status, message_prepared_at")
    .eq("drop_id", dropId);
  if (attendanceError) return { error: attendanceError.message, board: null };

  const attendances = (attendanceRows ?? []) as AttendanceRow[];
  const attendanceIds = attendances.map((row) => row.id);
  const { data: itemRows, error: itemError } = attendanceIds.length
    ? await supabase
        .from("attendance_items")
        .select("id, attendance_id, piece_id, queue_entry_id, outcome, pass_reason, destination, fulfillment")
        .in("attendance_id", attendanceIds)
    : { data: [] as ItemRow[], error: null };
  if (itemError) return { error: itemError.message, board: null };

  const participantIds = [...new Set(attendances.map((row) => row.participant_id))];
  const [{ data: people, error: peopleError }, { data: eventRows, error: eventError }, { data: shop }, stats, now] =
    await Promise.all([
      participantIds.length
        ? supabase.from("participants").select("id, name, whatsapp").in("id", participantIds)
        : Promise.resolve({ data: [] as { id: number; name: string; whatsapp: string }[], error: null }),
      attendanceIds.length
        ? supabase.from("client_events").select("attendance_id, kind").in("attendance_id", attendanceIds)
        : Promise.resolve({ data: [] as { attendance_id: number; kind: "no_response" | "withdrew" }[], error: null }),
      supabase.from("shop").select("attendance_message_template").eq("id", 1).maybeSingle(),
      loadStats(participantIds),
      serverNow(),
    ]);
  if (peopleError) return { error: peopleError.message, board: null };
  if (eventError) return { error: eventError.message, board: null };

  const pieces = new Map(pieceRows.rows.map((piece) => [piece.id, piece]));
  const peopleById = new Map((people ?? []).map((person) => [person.id, person]));
  const items = (itemRows ?? []) as ItemRow[];
  const tagsByAttendance = new Map<number, BoardCard["tags"]>();
  for (const event of eventRows ?? []) {
    const list = tagsByAttendance.get(event.attendance_id) ?? [];
    if (event.kind === "no_response" || event.kind === "withdrew") list.push(event.kind);
    tagsByAttendance.set(event.attendance_id, list);
  }

  const cards: BoardCard[] = attendances.map((attendance) => {
    const person = peopleById.get(attendance.participant_id);
    const cardPieces: BoardPiece[] = items
      .filter((item) => item.attendance_id === attendance.id)
      .map((item) => {
        const piece = pieces.get(item.piece_id);
        return {
          itemId: item.id,
          pieceId: item.piece_id,
          position: piece?.position ?? 0,
          name: piece?.name ?? "Peça",
          price: piece?.price ?? 0,
          size: piece?.size ?? "",
          measurements: piece?.measurements ?? "",
          details: piece?.details ?? "",
          photos: piece?.photos ?? [],
          outcome: item.outcome,
          passReason: item.pass_reason,
          destination: item.destination,
          fulfillment: item.fulfillment,
        };
      })
      .sort((a, b) => a.position - b.position || a.pieceId - b.pieceId);
    const personStats = stats.get(attendance.participant_id) ?? {
      drops: 0,
      piecesBought: 0,
      noResponse: 0,
      withdrew: 0,
    };
    return {
      id: attendance.id,
      participantId: attendance.participant_id,
      name: person?.name ?? "Cliente",
      whatsapp: person?.whatsapp ?? "",
      status: attendance.status,
      messagePreparedAt: attendance.message_prepared_at,
      pieces: cardPieces,
      tags: tagsByAttendance.get(attendance.id) ?? [],
      indicators: indicatorsFor(personStats),
    };
  });

  const visibleCards = cards.filter((card) => card.pieces.length > 0);
  visibleCards.sort((a, b) => {
    const group = Number(cardIsClosed(a)) - Number(cardIsClosed(b));
    if (group !== 0) return group;
    const position = (card: BoardCard) => Math.min(...card.pieces.map((piece) => piece.position), 9999);
    return position(a) - position(b) || a.id - b.id;
  });

  const itemsByPiece = new Map<number, { outcome: ItemOutcome; messagePrepared: boolean }[]>();
  for (const attendance of attendances) {
    for (const item of items.filter((row) => row.attendance_id === attendance.id)) {
      const list = itemsByPiece.get(item.piece_id) ?? [];
      list.push({ outcome: item.outcome, messagePrepared: Boolean(attendance.message_prepared_at) });
      itemsByPiece.set(item.piece_id, list);
    }
  }

  const summary = { concluded: 0, inService: 0, waiting: 0, none: 0 };
  const unclaimed: AttendanceBoard["unclaimed"] = [];
  for (const piece of pieces.values()) {
    const bucket = pieceBucket(itemsByPiece.get(piece.id) ?? []);
    if (bucket === "concluded") summary.concluded += 1;
    else if (bucket === "in_service") summary.inService += 1;
    else if (bucket === "waiting") summary.waiting += 1;
    else {
      summary.none += 1;
      unclaimed.push(piece);
    }
  }
  unclaimed.sort((a, b) => a.position - b.position);

  const template =
    shop && typeof shop.attendance_message_template === "string" && shop.attendance_message_template.trim()
      ? shop.attendance_message_template
      : DEFAULT_ATTENDANCE_TEMPLATE;

  return {
    error: null,
    board: {
      dropId: drop.id,
      title: drop.title,
      serverNow: now,
      template,
      summary,
      unclaimed,
      cards: visibleCards,
    },
  };
}

async function loadAttendance(attendanceId: number) {
  const supabase = createServiceClient();
  const { data } = await supabase
    .from("attendances")
    .select("id, drop_id, participant_id, status, message_prepared_at")
    .eq("id", attendanceId)
    .maybeSingle();
  return (data as AttendanceRow | null) ?? null;
}

async function loadItems(attendanceId: number) {
  const { data } = await createServiceClient()
    .from("attendance_items")
    .select("id, attendance_id, piece_id, queue_entry_id, outcome, pass_reason, destination, fulfillment")
    .eq("attendance_id", attendanceId);
  return (data ?? []) as ItemRow[];
}

async function recordBehavior(attendance: AttendanceRow, items: ItemRow[], reason: PassReason) {
  if (reason === "declined") return;
  const pending = items.some((item) => item.outcome === "pending");
  if (reason !== "withdrew" && pending) return;
  const anySold = items.some((item) => item.outcome === "sold");
  const kind = reason === "withdrew" || items.some((item) => item.pass_reason === "withdrew") ? "withdrew" : "no_response";
  if (kind === "no_response" && (anySold || !items.some((item) => item.pass_reason === "no_response"))) return;
  if (kind === "withdrew" && reason !== "withdrew" && !items.some((item) => item.pass_reason === "withdrew")) return;

  const { error } = await createServiceClient().from("client_events").insert({
    participant_id: attendance.participant_id,
    drop_id: attendance.drop_id,
    attendance_id: attendance.id,
    kind,
  });
  if (error && !isUnique(error)) return error.message;
  return null;
}

async function refreshStatus(attendance: AttendanceRow) {
  const items = await loadItems(attendance.id);
  const next = resolveAttendanceStatus(attendance.status, items.map((item) => ({
    outcome: item.outcome,
    passReason: item.pass_reason,
  })));
  if (next !== attendance.status) {
    await createServiceClient().from("attendances").update({ status: next }).eq("id", attendance.id);
  }
  return { items, status: next };
}

export async function prepareMessage(attendanceId: number) {
  const attendance = await loadAttendance(attendanceId);
  if (!attendance) return { error: "Atendimento não encontrado.", href: null };
  if (attendance.status !== "not_started" && attendance.status !== "in_progress") {
    return { error: "Esse atendimento não está aberto para mensagem.", href: null };
  }

  const items = await loadItems(attendanceId);
  const pending = items.filter((item) => item.outcome === "pending");
  if (pending.length === 0) return { error: "Não há peças pendentes para enviar.", href: null };

  const supabase = createServiceClient();
  const { data: person } = await supabase
    .from("participants")
    .select("name, whatsapp")
    .eq("id", attendance.participant_id)
    .maybeSingle();
  if (!person?.whatsapp) return { error: "Cliente sem WhatsApp.", href: null };

  const pieceIds = pending.map((item) => item.piece_id);
  const { data: pieces } = await supabase.from("pieces").select("id, position, name, price").in("id", pieceIds);
  const ordered = (pieces ?? [])
    .map((piece) => ({ position: piece.position, name: piece.name, price: Number(piece.price) }))
    .sort((a, b) => a.position - b.position);

  const { data: shop } = await supabase.from("shop").select("attendance_message_template").eq("id", 1).maybeSingle();
  const template =
    shop && typeof shop.attendance_message_template === "string" && shop.attendance_message_template.trim()
      ? shop.attendance_message_template
      : DEFAULT_ATTENDANCE_TEMPLATE;
  const href = whatsappHref(person.whatsapp, renderAttendanceMessage(template, person.name, ordered));

  if (!attendance.message_prepared_at || attendance.status === "not_started") {
    const now = await serverNow();
    const { error } = await supabase
      .from("attendances")
      .update({
        status: "in_progress",
        message_prepared_at: attendance.message_prepared_at ?? now,
      })
      .eq("id", attendance.id);
    if (error) return { error: error.message, href: null };
  }

  return { error: null, href };
}

async function offerToNext(dropId: number, pieceId: number) {
  const supabase = createServiceClient();
  const { data: entryRows } = await supabase
    .from("queue_entries")
    .select("id, piece_id, participant_id, standing, status, joined_at")
    .eq("piece_id", pieceId);
  const entries: QueueCandidate[] = (entryRows ?? []).map((row) => ({
    id: row.id,
    pieceId: row.piece_id,
    participantId: row.participant_id,
    standing: row.standing === "reduced" ? "reduced" : "normal",
    status: row.status,
    joinedAt: row.joined_at,
  }));
  const next = nextInLine(entries, pieceId);
  if (!next) return null;

  const { data: claimed } = await supabase
    .from("queue_entries")
    .update({ status: "offered" })
    .eq("id", next.id)
    .eq("status", "waiting")
    .select("id");
  if (!claimed?.length) return offerToNext(dropId, pieceId);

  const { data: open } = await supabase
    .from("attendances")
    .select("id")
    .eq("drop_id", dropId)
    .eq("participant_id", next.participantId)
    .in("status", ["not_started", "in_progress"])
    .maybeSingle();

  let attendanceId = open?.id ?? null;
  if (!attendanceId) {
    const created = await supabase
      .from("attendances")
      .insert({ drop_id: dropId, participant_id: next.participantId, status: "not_started" })
      .select("id")
      .single();
    if (created.error || !created.data) {
      if (isUnique(created.error)) {
        const { data: again } = await supabase
          .from("attendances")
          .select("id")
          .eq("drop_id", dropId)
          .eq("participant_id", next.participantId)
          .in("status", ["not_started", "in_progress"])
          .maybeSingle();
        attendanceId = again?.id ?? null;
      }
    } else {
      attendanceId = created.data.id;
    }
  }

  if (!attendanceId) {
    await supabase.from("queue_entries").update({ status: "waiting" }).eq("id", next.id);
    return "Não consegui abrir o atendimento da próxima cliente.";
  }

  const { error } = await supabase.from("attendance_items").insert({
    attendance_id: attendanceId,
    piece_id: pieceId,
    queue_entry_id: next.id,
    outcome: "pending",
  });
  if (error && !isUnique(error)) {
    await supabase.from("queue_entries").update({ status: "waiting" }).eq("id", next.id).eq("status", "offered");
    return error.message;
  }
  return null;
}

export async function passItem(itemId: number) {
  const supabase = createServiceClient();
  const { data: item } = await supabase
    .from("attendance_items")
    .select("id, attendance_id, piece_id, queue_entry_id, outcome, pass_reason, destination, fulfillment")
    .eq("id", itemId)
    .maybeSingle();
  if (!item) return "Peça não encontrada.";
  if (item.outcome !== "pending") return "Essa peça já saiu da oferta.";

  const attendance = await loadAttendance(item.attendance_id);
  if (!attendance) return "Atendimento não encontrado.";
  const items = await loadItems(attendance.id);
  const now = await serverNow();
  const reason = passReasonFor({
    status: attendance.status,
    messagePreparedAt: attendance.message_prepared_at,
    nowMs: new Date(now).getTime(),
    anySold: items.some((row) => row.outcome === "sold"),
  });
  if (!reason) return "Envie a mensagem ou marque desistência antes de passar a vez.";

  const { error: passError } = await supabase
    .from("attendance_items")
    .update({ outcome: "passed", pass_reason: reason })
    .eq("id", item.id)
    .eq("outcome", "pending");
  if (passError) return passError.message;

  await supabase.from("queue_entries").update({ status: "skipped" }).eq("id", item.queue_entry_id);
  const offerProblem = await offerToNext(attendance.drop_id, item.piece_id);
  if (offerProblem) return offerProblem;

  const refreshed = await refreshStatus(attendance);
  const behavior = await recordBehavior(attendance, refreshed.items, reason);
  return behavior ?? null;
}

export async function passRemaining(attendanceId: number) {
  const attendance = await loadAttendance(attendanceId);
  if (!attendance) return "Atendimento não encontrado.";
  if (attendance.status !== "withdrew") return "Marque desistência antes de seguir a fila.";
  const pending = (await loadItems(attendanceId)).filter((item) => item.outcome === "pending");
  for (const item of pending) {
    const problem = await passItem(item.id);
    if (problem) return problem;
  }
  return null;
}

export async function sellItem(itemId: number, destination: Destination) {
  const supabase = createServiceClient();
  const { data: item } = await supabase
    .from("attendance_items")
    .select("id, attendance_id, piece_id, queue_entry_id, outcome")
    .eq("id", itemId)
    .maybeSingle();
  if (!item) return "Peça não encontrada.";
  if (item.outcome !== "pending") return "Essa peça já saiu da oferta.";

  const attendance = await loadAttendance(item.attendance_id);
  if (!attendance?.message_prepared_at) return "Envie a mensagem antes de marcar a venda.";

  const fulfillment: Fulfillment = destination === "bag" ? "in_bag" : "awaiting_shipment";
  const { error } = await supabase
    .from("attendance_items")
    .update({ outcome: "sold", destination, fulfillment, pass_reason: null })
    .eq("id", item.id)
    .eq("outcome", "pending");
  if (error) return error.message;

  await supabase.from("queue_entries").update({ status: "sold" }).eq("id", item.queue_entry_id);
  const { error: saleError } = await supabase.from("sales").upsert(
    {
      drop_id: attendance.drop_id,
      piece_id: item.piece_id,
      participant_id: attendance.participant_id,
      queue_entry_id: item.queue_entry_id,
    },
    { onConflict: "queue_entry_id" },
  );
  if (saleError) return saleError.message;

  const refreshed = await refreshStatus(attendance);
  const behavior = await recordBehavior(attendance, refreshed.items, "declined");
  return behavior ?? null;
}

export async function chooseDestination(itemId: number, destination: Destination) {
  const fulfillment: Fulfillment = destination === "bag" ? "in_bag" : "awaiting_shipment";
  const { error } = await createServiceClient()
    .from("attendance_items")
    .update({ destination, fulfillment })
    .eq("id", itemId)
    .eq("outcome", "sold");
  if (error) return error.message;
  return null;
}

export async function updateFulfillment(itemId: number, fulfillment: Fulfillment) {
  const destination = fulfillment === "in_bag" ? "bag" : "ship_now";
  const { error } = await createServiceClient()
    .from("attendance_items")
    .update({ fulfillment, destination })
    .eq("id", itemId)
    .eq("outcome", "sold");
  if (error) return error.message;
  return null;
}

export async function markWithdrawal(attendanceId: number) {
  const attendance = await loadAttendance(attendanceId);
  if (!attendance) return "Atendimento não encontrado.";
  const pending = (await loadItems(attendanceId)).some((item) => item.outcome === "pending");
  if (!pending) return "Não há peças pendentes neste atendimento.";
  const { error } = await createServiceClient()
    .from("attendances")
    .update({ status: "withdrew" })
    .eq("id", attendanceId);
  if (error) return error.message;
  return null;
}

export async function resumeAttendance(attendanceId: number) {
  const attendance = await loadAttendance(attendanceId);
  if (!attendance) return "Atendimento não encontrado.";
  if (attendance.status !== "withdrew") return null;
  const items = await loadItems(attendanceId);
  if (items.some((item) => item.pass_reason === "withdrew")) {
    return "A fila dessa desistência já andou.";
  }
  const status: AttendanceStatus = attendance.message_prepared_at ? "in_progress" : "not_started";
  const { error } = await createServiceClient().from("attendances").update({ status }).eq("id", attendanceId);
  if (error) return error.message;
  return null;
}

export type ClientHistory = {
  id: number;
  name: string;
  whatsapp: string;
  stats: ClientStats;
  indicators: ReturnType<typeof indicatorsFor>;
  events: { id: number; kind: "no_response" | "withdrew"; createdAt: string; dropTitle: string }[];
  purchases: { pieceId: number; name: string; price: number; dropTitle: string; fulfillment: Fulfillment | null }[];
};

export async function loadClientHistory(participantId: number): Promise<ClientHistory | null> {
  const supabase = createServiceClient();
  const { data: person } = await supabase
    .from("participants")
    .select("id, name, whatsapp")
    .eq("id", participantId)
    .maybeSingle();
  if (!person) return null;

  const statsMap = await loadStats([participantId]);
  const stats = statsMap.get(participantId) ?? { drops: 0, piecesBought: 0, noResponse: 0, withdrew: 0 };

  const { data: events } = await supabase
    .from("client_events")
    .select("id, kind, created_at, drop_id")
    .eq("participant_id", participantId)
    .order("created_at", { ascending: false });

  const { data: attendances } = await supabase
    .from("attendances")
    .select("id, drop_id")
    .eq("participant_id", participantId);
  const attendanceIds = (attendances ?? []).map((row) => row.id);
  const { data: soldItems } = attendanceIds.length
    ? await supabase
        .from("attendance_items")
        .select("piece_id, fulfillment")
        .in("attendance_id", attendanceIds)
        .eq("outcome", "sold")
    : { data: [] as { piece_id: number; fulfillment: Fulfillment | null }[] };

  const { data: sales } = await supabase
    .from("sales")
    .select("piece_id")
    .eq("participant_id", participantId);

  const fulfillmentByPiece = new Map((soldItems ?? []).map((item) => [item.piece_id, item.fulfillment]));
  const pieceIds = [
    ...new Set([...(soldItems ?? []).map((item) => item.piece_id), ...(sales ?? []).map((sale) => sale.piece_id)]),
  ];
  const dropIds = [
    ...new Set([
      ...(events ?? []).map((event) => event.drop_id),
      ...(attendances ?? []).map((row) => row.drop_id),
    ]),
  ];

  const [{ data: pieces }, { data: drops }] = await Promise.all([
    pieceIds.length
      ? supabase.from("pieces").select("id, name, price, drop_id").in("id", pieceIds)
      : Promise.resolve({ data: [] as { id: number; name: string; price: number; drop_id: number }[] }),
    dropIds.length
      ? supabase.from("drops").select("id, title").in("id", dropIds)
      : Promise.resolve({ data: [] as { id: number; title: string }[] }),
  ]);
  const dropTitle = new Map((drops ?? []).map((drop) => [drop.id, drop.title]));
  const pieceById = new Map((pieces ?? []).map((piece) => [piece.id, piece]));
  const missingDropIds = [...new Set((pieces ?? []).map((piece) => piece.drop_id))].filter((id) => !dropTitle.has(id));
  if (missingDropIds.length) {
    const { data: moreDrops } = await supabase.from("drops").select("id, title").in("id", missingDropIds);
    for (const drop of moreDrops ?? []) dropTitle.set(drop.id, drop.title);
  }

  return {
    id: person.id,
    name: person.name,
    whatsapp: person.whatsapp,
    stats,
    indicators: indicatorsFor(stats),
    events: (events ?? []).map((event) => ({
      id: event.id,
      kind: event.kind,
      createdAt: event.created_at,
      dropTitle: dropTitle.get(event.drop_id) ?? "Drop",
    })),
    purchases: pieceIds.map((pieceId) => {
      const piece = pieceById.get(pieceId);
      return {
        pieceId,
        name: piece?.name ?? "Peça",
        price: Number(piece?.price ?? 0),
        dropTitle: dropTitle.get(piece?.drop_id ?? 0) ?? "Drop",
        fulfillment: fulfillmentByPiece.get(pieceId) ?? null,
      };
    }),
  };
}
