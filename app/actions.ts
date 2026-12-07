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

export async function saveDrop(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  const title = String(formData.get("title") ?? "").trim();
  const keyword = String(formData.get("keyword") ?? "").trim();
  const whatsappGroupUrl = String(formData.get("whatsappGroupUrl") ?? "").trim();
  const readSeconds = Number(formData.get("readSeconds"));
  const disputeSeconds = Number(formData.get("disputeSeconds"));
  const scheduledRaw = String(formData.get("scheduledFor") ?? "");

  if (!title || !keyword || !whatsappGroupUrl) {
    return fail("Preencha título, palavra-chave e link do grupo.");
  }
  if (!Number.isInteger(readSeconds) || readSeconds < 5 || disputeSeconds < 5) {
    return fail("Os tempos de leitura e disputa precisam ter pelo menos 5 segundos.");
  }

  const supabase = createServiceClient();
  const { data: current } = await supabase
    .from("drops")
    .select("status, phase")
    .eq("id", id)
    .single();

  const patch: Record<string, string | number> = {
    title,
    keyword,
    whatsapp_group_url: whatsappGroupUrl,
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
  revalidatePath("/");
  revalidatePath("/sala");
  revalidatePath("/admin");
  return ok();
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
  revalidatePath("/admin/fila");
  revalidatePath("/admin/relatorios");
  revalidatePath("/sala");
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
      keyword: source.keyword,
      read_seconds: source.read_seconds,
      dispute_seconds: source.dispute_seconds,
    })
    .select("id")
    .single();
  if (error || !created) return fail(error?.message ?? "Não consegui criar o próximo drop.");

  const { data: pieces } = await supabase
    .from("pieces")
    .select("id, position, name, price, size, measurements")
    .eq("drop_id", source.id);

  for (const piece of pieces ?? []) {
    const { data: inserted } = await supabase
      .from("pieces")
      .insert({
        drop_id: created.id,
        position: piece.position,
        name: piece.name,
        price: piece.price,
        size: piece.size,
        measurements: piece.measurements,
      })
      .select("id")
      .single();
    if (!inserted) continue;
    const { data: photos } = await supabase
      .from("piece_photos")
      .select("position, alt")
      .eq("piece_id", piece.id);
    if (photos?.length) {
      await supabase.from("piece_photos").insert(
        photos.map((photo) => ({ ...photo, piece_id: inserted.id })),
      );
    }
  }

  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/relatorios");
  return ok();
}
