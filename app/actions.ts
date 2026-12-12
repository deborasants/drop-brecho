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
import { parseShopColor } from "@/lib/shop";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

function fail(message: string): { error: string | null } {
  return { error: friendlyDbError(message) };
}

function ok(): { error: string | null } {
  return { error: null };
}

async function demo(fn: "demo_release_countdown" | "demo_go_live" | "demo_reset", dropId: number) {
  if (process.env.NODE_ENV === "production") {
    return fail("A demonstração só existe no ambiente local.");
  }
  const { error } = await createServiceClient().rpc(fn, { p_drop_id: dropId });
  if (error) return fail(error.message);
  revalidatePath("/");
  revalidatePath("/sala");
  revalidatePath("/admin");
  revalidatePath(`/admin/roupas/${dropId}`);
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

function loginFailureMessage(status: number | null) {
  if (status === 400 || status === 401) return "E-mail ou senha não conferem.";
  if (status && status !== 200) return `Não foi possível entrar (status ${status}).`;
  return "Não foi possível entrar. Tente de novo.";
}

export async function signInAdmin(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  const status =
    error && typeof error === "object" && "status" in error && typeof error.status === "number"
      ? error.status
      : null;

  if (!error && data.session && data.user?.app_metadata?.role === "admin") {
    redirect("/admin");
  }

  if (!error && data.user) {
    await supabase.auth.signOut();
    redirect(`/admin/login?erro=${encodeURIComponent("Esta conta não é da loja.")}`);
  }

  redirect(`/admin/login?erro=${encodeURIComponent(loginFailureMessage(status))}`);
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

const LOGO_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export async function saveShop(formData: FormData) {
  await requireAdmin();
  const accent = parseShopColor(String(formData.get("accent") ?? ""));
  const ink = parseShopColor(String(formData.get("ink") ?? ""));
  const paper = parseShopColor(String(formData.get("paper") ?? ""));
  if (!accent || !ink || !paper) return fail("Escolha as três cores.");

  const supabase = createServiceClient();
  const { data: current } = await supabase.from("shop").select("logo_path").eq("id", 1).maybeSingle();
  let logoPath = (current?.logo_path as string | null) ?? null;
  const file = formData.get("logo");
  const removeLogo = formData.get("removeLogo") === "1";

  if (file instanceof File && file.size > 0) {
    const extension = LOGO_TYPES[file.type];
    if (!extension) return fail("A logo precisa ser PNG, JPG ou WebP.");
    if (file.size > 2 * 1024 * 1024) return fail("A logo pode ter no máximo 2 MB.");
    const nextPath = `logo.${extension}`;
    const { error: uploadError } = await supabase.storage.from("shop").upload(nextPath, file, {
      upsert: true,
      contentType: file.type,
      cacheControl: "3600",
    });
    if (uploadError) return fail(uploadError.message);
    if (logoPath && logoPath !== nextPath) {
      await supabase.storage.from("shop").remove([logoPath]);
    }
    logoPath = nextPath;
  } else if (removeLogo && logoPath) {
    await supabase.storage.from("shop").remove([logoPath]);
    logoPath = null;
  }

  const { error } = await supabase.from("shop").upsert({
    id: 1,
    accent,
    ink,
    paper,
    logo_path: logoPath,
    updated_at: new Date().toISOString(),
  });
  if (error) return fail(error.message);

  revalidatePath("/", "layout");
  return ok();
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
  revalidatePath("/admin/pessoas");
  if (dropId) revalidatePath(`/admin/roupas/${dropId}`);
}

function optionalGroupUrl(value: string): { ok: true; url: string } | { ok: false; error: string } {
  if (!value) return { ok: true, url: "" };
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { ok: false, error: "O link do grupo precisa começar com https." };
    }
    return { ok: true, url: value };
  } catch {
    return { ok: false, error: "O link do grupo não parece um endereço." };
  }
}

function durationsFrom(formData: FormData) {
  const prepMinutes = Number(formData.get("prepMinutes"));
  const readSeconds = Number(formData.get("readSeconds"));
  const disputeSeconds = Number(formData.get("disputeSeconds"));
  if (
    !Number.isInteger(prepMinutes) ||
    prepMinutes < 1 ||
    !Number.isInteger(readSeconds) ||
    readSeconds < 5 ||
    !Number.isInteger(disputeSeconds) ||
    disputeSeconds < 5
  ) {
    return null;
  }
  return { prepSeconds: prepMinutes * 60, readSeconds, disputeSeconds };
}

export async function saveDrop(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  const title = String(formData.get("title") ?? "").trim();
  const claimMode = claimModeFrom(formData);
  const whatsappGroupUrl = String(formData.get("whatsappGroupUrl") ?? "").trim();
  const durations = durationsFrom(formData);
  const scheduledRaw = String(formData.get("scheduledFor") ?? "");

  const groupUrl = optionalGroupUrl(whatsappGroupUrl);
  if (!title) return fail("Preencha o título.");
  if (!groupUrl.ok) return fail(groupUrl.error);
  if (!durations) {
    return fail("Contagem regressiva em minutos inteiros, no mínimo 1. Leitura e disputa com no mínimo 5 segundos.");
  }
  const { prepSeconds, readSeconds, disputeSeconds } = durations;

  const supabase = createServiceClient();
  const { data: current } = await supabase
    .from("drops")
    .select("status, phase")
    .eq("id", id)
    .single();

  const patch: Record<string, string | number> = {
    title,
    claim_mode: claimMode,
    whatsapp_group_url: groupUrl.url,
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

export async function deleteDrop(dropId: number) {
  await requireAdmin();
  const supabase = createServiceClient();
  const { data: pieces } = await supabase.from("pieces").select("id").eq("drop_id", dropId);
  const pieceIds = (pieces ?? []).map((piece) => piece.id);
  if (pieceIds.length) {
    const { data: photos } = await supabase
      .from("piece_photos")
      .select("storage_path")
      .in("piece_id", pieceIds);
    const paths = (photos ?? [])
      .map((photo) => photo.storage_path)
      .filter((path): path is string => typeof path === "string" && path.length > 0);
    if (paths.length) await supabase.storage.from("pieces").remove(paths);
  }

  const { data, error } = await supabase.from("drops").delete().eq("id", dropId).select("id");
  if (error) return fail(error.message);
  if (!data?.length) return fail("Drop não encontrado.");
  revalidateAdminDrop(dropId);
  redirect("/admin");
}

export async function createDrop(formData: FormData) {
  await requireAdmin();
  const title = String(formData.get("title") ?? "").trim();
  const claimMode = claimModeFrom(formData);
  const whatsappGroupUrl = String(formData.get("whatsappGroupUrl") ?? "").trim();
  const scheduledRaw = String(formData.get("scheduledFor") ?? "");
  const durations = durationsFrom(formData);

  const groupUrl = optionalGroupUrl(whatsappGroupUrl);
  if (!title) return fail("Preencha o título.");
  if (!groupUrl.ok) return fail(groupUrl.error);
  if (!scheduledRaw || Number.isNaN(new Date(scheduledRaw).getTime())) {
    return fail("Escolha a data do drop.");
  }
  if (!durations) {
    return fail("Contagem regressiva em minutos inteiros, no mínimo 1. Leitura e disputa com no mínimo 5 segundos.");
  }
  const { prepSeconds, readSeconds, disputeSeconds } = durations;

  const scheduled = new Date(scheduledRaw).toISOString();
  const { data, error } = await createServiceClient()
    .from("drops")
    .insert({
      title,
      scheduled_for: scheduled,
      starts_at: scheduled,
      status: "scheduled",
      phase: "waiting",
      whatsapp_group_url: groupUrl.url,
      keyword: "quero",
      claim_mode: claimMode,
      prep_seconds: prepSeconds,
      read_seconds: readSeconds,
      dispute_seconds: disputeSeconds,
    })
    .select("id")
    .single();
  if (error || !data) return fail(error?.message ?? "Não consegui criar o drop.");
  revalidateAdminDrop(data.id);
  redirect(`/admin/roupas/${data.id}`);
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

const PHOTO_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/pjpeg": "jpg",
  "image/webp": "webp",
};

function photoExtension(file: File) {
  const fromType = PHOTO_TYPES[file.type];
  if (fromType) return fromType;
  const name = file.name.toLowerCase();
  if (name.endsWith(".png")) return "png";
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "jpg";
  if (name.endsWith(".webp")) return "webp";
  return null;
}

async function savePiecePhotos(
  pieceId: number,
  files: FormDataEntryValue[],
  startAt: number,
) {
  const supabase = createServiceClient();
  const ready: { file: File; position: number; extension: string }[] = [];
  let position = startAt;
  for (const entry of files) {
    if (!(entry instanceof File) || entry.size === 0) continue;
    const extension = photoExtension(entry);
    if (!extension) return "As fotos precisam ser PNG, JPG ou WebP.";
    if (entry.size > 5 * 1024 * 1024) return "Cada foto pode ter no máximo 5 MB.";
    ready.push({ file: entry, position, extension });
    position += 1;
  }
  if (ready.length === 0) return null;

  let uploaded: { piece_id: number; position: number; alt: string; storage_path: string }[];
  try {
    uploaded = await Promise.all(
      ready.map(async ({ file, position: photoPosition, extension }) => {
        const path = `${pieceId}/${photoPosition}.${extension}`;
        const { error } = await supabase.storage.from("pieces").upload(path, file, {
          upsert: true,
          contentType: file.type,
          cacheControl: "86400",
        });
        if (error) throw new Error(error.message);
        return {
          piece_id: pieceId,
          position: photoPosition,
          alt: file.name || "Foto",
          storage_path: path,
        };
      }),
    );
  } catch (error) {
    return error instanceof Error ? error.message : "Não consegui enviar as fotos.";
  }

  const { error } = await supabase.from("piece_photos").insert(uploaded);
  if (error) return error.message;
  return null;
}

export async function savePiece(formData: FormData) {
  await requireAdmin();
  const dropId = Number(formData.get("dropId"));
  const pieceId = Number(formData.get("pieceId") || 0);
  const name = String(formData.get("name") ?? "").trim();
  const size = String(formData.get("size") ?? "").trim();
  const measurements = String(formData.get("measurements") ?? "").trim();
  const details = String(formData.get("details") ?? "").trim();
  const price = Number(String(formData.get("price") ?? "").replace(",", "."));

  if (!dropId || !name || !size || !measurements || !Number.isFinite(price) || price < 0) {
    return fail("Preencha nome, preço, tamanho e medidas.");
  }

  const supabase = createServiceClient();

  if (pieceId) {
    const { error } = await supabase
      .from("pieces")
      .update({ name, price, size, measurements, details })
      .eq("id", pieceId)
      .eq("drop_id", dropId);
    if (error) return fail(error.message);
  } else {
    const [{ data: last }, { data: drop }] = await Promise.all([
      supabase
        .from("pieces")
        .select("position")
        .eq("drop_id", dropId)
        .order("position", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase.from("drops").select("claim_mode").eq("id", dropId).maybeSingle(),
    ]);
    const position = (last?.position ?? 0) + 1;
    let keyword: string | null = null;
    if (drop?.claim_mode === "keyword") {
      const { data: existing } = await supabase.from("pieces").select("keyword").eq("drop_id", dropId);
      keyword = pickKeyword((existing ?? []).map((piece) => piece.keyword));
    }
    const { data: inserted, error } = await supabase
      .from("pieces")
      .insert({ drop_id: dropId, position, name, price, size, measurements, details, keyword })
      .select("id")
      .single();
    if (error || !inserted) return fail(error?.message ?? "Não consegui criar a peça.");
    revalidateAdminDrop(dropId);
    return { error: null, pieceId: inserted.id };
  }

  revalidateAdminDrop(dropId);
  return { error: null, pieceId };
}

export async function addPiecePhoto(pieceId: number, dropId: number, formData: FormData) {
  await requireAdmin();
  const files = formData.getAll("photo");
  if (!files.some((file) => file instanceof File && file.size > 0)) return ok();

  const supabase = createServiceClient();
  const { data: piece } = await supabase
    .from("pieces")
    .select("id")
    .eq("id", pieceId)
    .eq("drop_id", dropId)
    .maybeSingle();
  if (!piece) return fail("Peça não encontrada.");

  const { data: lastPhoto } = await supabase
    .from("piece_photos")
    .select("position")
    .eq("piece_id", pieceId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  const photoError = await savePiecePhotos(pieceId, files, (lastPhoto?.position ?? 0) + 1);
  if (photoError) return fail(photoError);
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
  await Promise.all(
    (remaining ?? []).map((piece, index) =>
      supabase.from("pieces").update({ position: index + 1 }).eq("id", piece.id),
    ),
  );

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
