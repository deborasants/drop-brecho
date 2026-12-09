"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { friendlyDbError } from "@/lib/format";
import { normalizeWhatsapp } from "@/lib/phone";
import {
  clearParticipantCookie,
  readParticipantId,
  writeParticipantCookie,
} from "@/lib/session";
import { pickKeyword, type ClaimMode } from "@/lib/keywords";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

function fail(message: string): { error: string | null } {
  return { error: friendlyDbError(message) };
}

function ok(): { error: string | null } {
  return { error: null };
}

export async function enterDrop(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2) return fail("Diga como podemos te chamar.");

  let phone = "";
  try {
    phone = normalizeWhatsapp(String(formData.get("whatsapp") ?? ""));
  } catch (error) {
    return fail(error instanceof Error ? error.message : "WhatsApp inválido.");
  }

  const supabase = createServiceClient();
  const { data: existing } = await supabase
    .from("participants")
    .select("id, name, standing")
    .eq("whatsapp", phone)
    .maybeSingle();

  if (existing?.standing === "blocked") {
    return fail("Este WhatsApp está na lista negra e não entra na disputa.");
  }

  let id = existing?.id;
  if (!id) {
    const { data, error } = await supabase
      .from("participants")
      .insert({ name, whatsapp: phone })
      .select("id")
      .single();
    if (error || !data) return fail(error?.message ?? "Não consegui salvar seu cadastro.");
    id = data.id;
  } else if (existing && existing.name !== name) {
    await supabase.from("participants").update({ name }).eq("id", id);
  }

  await writeParticipantCookie(id);
  redirect("/sala");
}

export async function leaveDrop() {
  await clearParticipantCookie();
  redirect("/entrar");
}

export async function tickDrop(dropId: number) {
  const { error } = await createServiceClient().rpc("tick_drop", { p_drop_id: dropId });
  if (error) return fail(error.message);
  revalidatePath("/sala");
  revalidatePath("/");
  return ok();
}

export async function joinKeyword(keyword: string) {
  const participantId = await readParticipantId();
  if (!participantId) return fail("Entre com seu nome e WhatsApp.");
  const { error } = await createServiceClient().rpc("join_with_keyword", {
    p_participant_id: participantId,
    p_keyword: keyword,
  });
  if (error) return fail(error.message);
  revalidatePath("/sala");
  return ok();
}

export async function withdraw(entryId: number) {
  const participantId = await readParticipantId();
  if (!participantId) return fail("Sua sessão expirou. Entre de novo.");
  const { error } = await createServiceClient().rpc("withdraw_entry", {
    p_entry_id: entryId,
    p_participant_id: participantId,
  });
  if (error) return fail(error.message);
  revalidatePath("/sala");
  return ok();
}

async function demo(fn: "demo_release_countdown" | "demo_go_live" | "demo_reset", dropId: number) {
  const { error } = await createServiceClient().rpc(fn, { p_drop_id: dropId });
  if (error) return fail(error.message);
  revalidatePath("/");
  revalidatePath("/sala");
  revalidatePath("/admin");
  return ok();
}

export async function releaseCountdown(dropId: number) {
  return demo("demo_release_countdown", dropId);
}

export async function goLive(dropId: number) {
  return demo("demo_go_live", dropId);
}

export async function resetDrop(dropId: number) {
  return demo("demo_reset", dropId);
}

export async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.app_metadata?.role !== "admin") {
    redirect("/admin/login");
  }
  return user;
}

export async function signOutAdmin() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

function claimModeFrom(formData: FormData): ClaimMode {
  return formData.get("claimMode") === "keyword" ? "keyword" : "button";
}

async function ensurePieceKeywords(dropId: number) {
  const supabase = createServiceClient();
  const { data: pieces } = await supabase.from("pieces").select("id, keyword").eq("drop_id", dropId);
  const used = (pieces ?? []).map((piece) => piece.keyword);
  for (const piece of pieces ?? []) {
    if (piece.keyword) continue;
    const keyword = pickKeyword(used);
    used.push(keyword);
    const { error } = await supabase.from("pieces").update({ keyword }).eq("id", piece.id);
    if (error) return error.message;
  }
  return null;
}

function revalidateAdminDrop(dropId?: number) {
  revalidatePath("/");
  revalidatePath("/sala");
  revalidatePath("/admin");
  revalidatePath("/admin/fila");
  revalidatePath("/admin/relatorios");
  if (dropId) revalidatePath(`/admin/fila/${dropId}`);
}

export async function saveDrop(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  const title = String(formData.get("title") ?? "").trim();
  const claimMode = claimModeFrom(formData);
  const whatsappGroupUrl = String(formData.get("whatsappGroupUrl") ?? "").trim();
  const prepSeconds = Number(formData.get("prepSeconds"));
  const readSeconds = Number(formData.get("readSeconds"));
  const disputeSeconds = Number(formData.get("disputeSeconds"));
  const scheduledRaw = String(formData.get("scheduledFor") ?? "");

  if (!title || !whatsappGroupUrl) {
    return fail("Preencha título e link do grupo.");
  }
  if (
    !Number.isInteger(prepSeconds) ||
    prepSeconds < 30 ||
    !Number.isInteger(readSeconds) ||
    readSeconds < 5 ||
    !Number.isInteger(disputeSeconds) ||
    disputeSeconds < 5
  ) {
    return fail("Preparativos ≥ 30s; leitura e disputa ≥ 5s.");
  }

  const supabase = createServiceClient();
  const { data: current } = await supabase
    .from("drops")
    .select("status, phase")
    .eq("id", id)
    .single();

  const patch: Record<string, string | number> = {
    title,
    claim_mode: claimMode,
    whatsapp_group_url: whatsappGroupUrl,
    prep_seconds: prepSeconds,
    read_seconds: readSeconds,
    dispute_seconds: disputeSeconds,
  };

  if (scheduledRaw && current?.status === "scheduled" && current.phase === "waiting") {
    const scheduled = new Date(scheduledRaw).toISOString();
    patch.scheduled_for = scheduled;
    patch.starts_at = scheduled;
  }

  const { error } = await supabase.from("drops").update(patch).eq("id", id);
  if (error) return fail(error.message);
  if (claimMode === "keyword") {
    const keywordError = await ensurePieceKeywords(id);
    if (keywordError) return fail(keywordError);
  }
  revalidateAdminDrop(id);
  return ok();
}

export async function startDrop(dropId: number) {
  await requireAdmin();
  const supabase = createServiceClient();
  const { data: drop } = await supabase
    .from("drops")
    .select("id, status, prep_seconds")
    .eq("id", dropId)
    .maybeSingle();
  if (!drop) return fail("Drop não encontrado.");
  if (drop.status !== "scheduled") return fail("Só dá para começar um drop agendado.");

  const prep = drop.prep_seconds ?? 300;
  const { error } = await supabase
    .from("drops")
    .update({
      status: "live",
      phase: "waiting",
      current_position: 1,
      starts_at: new Date().toISOString(),
      phase_ends_at: new Date(Date.now() + prep * 1000).toISOString(),
    })
    .eq("id", dropId)
    .eq("status", "scheduled");
  if (error) return fail(error.message);
  revalidateAdminDrop(dropId);
  return ok();
}

export async function createFirstDrop(formData: FormData) {
  await requireAdmin();
  const title = String(formData.get("title") ?? "").trim() || "Drop de sábado";
  const claimMode = claimModeFrom(formData);
  const whatsappGroupUrl =
    String(formData.get("whatsappGroupUrl") ?? "").trim() || "https://chat.whatsapp.com/";
  const scheduledRaw = String(formData.get("scheduledFor") ?? "");
  const scheduled = scheduledRaw
    ? new Date(scheduledRaw).toISOString()
    : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const { data, error } = await createServiceClient()
    .from("drops")
    .insert({
      title,
      scheduled_for: scheduled,
      starts_at: scheduled,
      status: "scheduled",
      phase: "waiting",
      whatsapp_group_url: whatsappGroupUrl,
      keyword: "quero",
      claim_mode: claimMode,
      prep_seconds: 300,
      read_seconds: 30,
      dispute_seconds: 30,
    })
    .select("id")
    .single();
  if (error || !data) return fail(error?.message ?? "Não consegui criar o drop.");
  revalidateAdminDrop(data.id);
  redirect(`/admin?dropId=${data.id}`);
}

export async function setStanding(participantId: number, standing: "ok" | "reduced" | "blocked") {
  await requireAdmin();
  const { error } = await createServiceClient()
    .from("participants")
    .update({ standing })
    .eq("id", participantId);
  if (error) return fail(error.message);
  revalidatePath("/admin/pessoas");
  revalidatePath("/sala");
  return ok();
}

export async function registerCall(entryId: number) {
  await requireAdmin();
  const supabase = createServiceClient();
  const { data: entry } = await supabase
    .from("queue_entries")
    .select("id, piece_id, participant_id, status")
    .eq("id", entryId)
    .maybeSingle();
  if (!entry || entry.status === "withdrawn") return ok();

  const { data: piece } = await supabase
    .from("pieces")
    .select("drop_id")
    .eq("id", entry.piece_id)
    .single();
  if (!piece) return fail("Peça não encontrada.");

  if (entry.status !== "called") {
    await supabase.from("queue_entries").update({ status: "called" }).eq("id", entry.id);
  }

  const { error } = await supabase.from("sales").upsert(
    {
      drop_id: piece.drop_id,
      piece_id: entry.piece_id,
      participant_id: entry.participant_id,
      queue_entry_id: entry.id,
    },
    { onConflict: "queue_entry_id" },
  );
  if (error) return fail(error.message);
  revalidateAdminDrop(piece.drop_id);
  return ok();
}

export async function createNextDrop() {
  await requireAdmin();
  const supabase = createServiceClient();
  const { data: source } = await supabase
    .from("drops")
    .select("*")
    .order("id", { ascending: false })
    .limit(1)
    .single();
  if (!source) return fail("Não há drop para copiar.");

  const next = new Date(new Date(source.scheduled_for).getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const { data: created, error } = await supabase
    .from("drops")
    .insert({
      title: source.title,
      scheduled_for: next,
      starts_at: next,
      status: "scheduled",
      phase: "waiting",
      whatsapp_group_url: source.whatsapp_group_url,
      keyword: "quero",
      claim_mode: source.claim_mode === "keyword" ? "keyword" : "button",
      prep_seconds: source.prep_seconds ?? 300,
      read_seconds: source.read_seconds,
      dispute_seconds: source.dispute_seconds,
    })
    .select("id")
    .single();
  if (error || !created) return fail(error?.message ?? "Não consegui criar o próximo drop.");

  revalidateAdminDrop(created.id);
  redirect(`/admin?dropId=${created.id}`);
}

export async function savePiece(formData: FormData) {
  await requireAdmin();
  const dropId = Number(formData.get("dropId"));
  const pieceId = Number(formData.get("pieceId") || 0);
  const name = String(formData.get("name") ?? "").trim();
  const size = String(formData.get("size") ?? "").trim();
  const measurements = String(formData.get("measurements") ?? "").trim();
  const price = Number(String(formData.get("price") ?? "").replace(",", "."));

  if (!dropId || !name || !size || !measurements || !Number.isFinite(price) || price < 0) {
    return fail("Preencha nome, preço, tamanho e medidas.");
  }

  const supabase = createServiceClient();

  if (pieceId) {
    const { error } = await supabase
      .from("pieces")
      .update({ name, price, size, measurements })
      .eq("id", pieceId)
      .eq("drop_id", dropId);
    if (error) return fail(error.message);
  } else {
    const { data: last } = await supabase
      .from("pieces")
      .select("position")
      .eq("drop_id", dropId)
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    const position = (last?.position ?? 0) + 1;
    const { data: drop } = await supabase.from("drops").select("claim_mode").eq("id", dropId).maybeSingle();
    let keyword: string | null = null;
    if (drop?.claim_mode === "keyword") {
      const { data: existing } = await supabase.from("pieces").select("keyword").eq("drop_id", dropId);
      keyword = pickKeyword((existing ?? []).map((piece) => piece.keyword));
    }
    const { data: inserted, error } = await supabase
      .from("pieces")
      .insert({ drop_id: dropId, position, name, price, size, measurements, keyword })
      .select("id")
      .single();
    if (error || !inserted) return fail(error?.message ?? "Não consegui criar a peça.");
    await supabase.from("piece_photos").insert({
      piece_id: inserted.id,
      position: 1,
      alt: name,
    });
  }

  revalidateAdminDrop(dropId);
  return ok();
}

export async function deletePiece(pieceId: number, dropId: number) {
  await requireAdmin();
  const { error } = await createServiceClient().from("pieces").delete().eq("id", pieceId).eq("drop_id", dropId);
  if (error) return fail(error.message);

  const supabase = createServiceClient();
  const { data: remaining } = await supabase
    .from("pieces")
    .select("id")
    .eq("drop_id", dropId)
    .order("position");
  for (const [index, piece] of (remaining ?? []).entries()) {
    await supabase.from("pieces").update({ position: index + 1 }).eq("id", piece.id);
  }

  revalidateAdminDrop(dropId);
  return ok();
}

export async function movePiece(pieceId: number, dropId: number, direction: "up" | "down") {
  await requireAdmin();
  const supabase = createServiceClient();
  const { data: pieces } = await supabase
    .from("pieces")
    .select("id, position")
    .eq("drop_id", dropId)
    .order("position");
  const list = pieces ?? [];
  const index = list.findIndex((piece) => piece.id === pieceId);
  if (index < 0) return fail("Peça não encontrada.");
  const swapWith = direction === "up" ? index - 1 : index + 1;
  if (swapWith < 0 || swapWith >= list.length) return ok();

  const a = list[index];
  const b = list[swapWith];
  const temp = Math.max(...list.map((piece) => piece.position)) + 1;
  const { error: e0 } = await supabase.from("pieces").update({ position: temp }).eq("id", a.id);
  const { error: e1 } = await supabase.from("pieces").update({ position: a.position }).eq("id", b.id);
  const { error: e2 } = await supabase.from("pieces").update({ position: b.position }).eq("id", a.id);
  if (e0 || e1 || e2) return fail(e0?.message ?? e1?.message ?? e2?.message ?? "Não consegui reordenar.");

  revalidateAdminDrop(dropId);
  return ok();
}
