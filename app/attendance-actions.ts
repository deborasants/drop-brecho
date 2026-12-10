"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/app/actions";
import {
  chooseDestination,
  markWithdrawal,
  passItem,
  passRemaining,
  prepareMessage,
  resumeAttendance as resumeAttendanceRow,
  sellItem,
  updateFulfillment,
} from "@/lib/attendance-data";
import type { Destination, Fulfillment } from "@/lib/attendance";
import { friendlyDbError } from "@/lib/format";
import { createServiceClient } from "@/lib/supabase/service";
import { templateProblem } from "@/lib/whatsapp";

function fail(message: string) {
  return { error: friendlyDbError(message) };
}

function ok() {
  revalidatePath("/admin", "layout");
  return { error: null };
}

export async function prepareAttendanceMessage(attendanceId: number) {
  await requireAdmin();
  const result = await prepareMessage(attendanceId);
  if (result.error) return { error: friendlyDbError(result.error), href: null };
  revalidatePath("/admin", "layout");
  return { error: null, href: result.href };
}

export async function sellAttendanceItem(itemId: number, destination: Destination) {
  await requireAdmin();
  const problem = await sellItem(itemId, destination);
  if (problem) return fail(problem);
  return ok();
}

export async function choosePieceDestination(itemId: number, destination: Destination) {
  await requireAdmin();
  const problem = await chooseDestination(itemId, destination);
  if (problem) return fail(problem);
  return ok();
}

export async function setPieceFulfillment(itemId: number, fulfillment: Fulfillment) {
  await requireAdmin();
  const problem = await updateFulfillment(itemId, fulfillment);
  if (problem) return fail(problem);
  return ok();
}

export async function passAttendanceItem(itemId: number) {
  await requireAdmin();
  const problem = await passItem(itemId);
  if (problem) return fail(problem);
  return ok();
}

export async function passRemainingPieces(attendanceId: number) {
  await requireAdmin();
  const problem = await passRemaining(attendanceId);
  if (problem) return fail(problem);
  return ok();
}

export async function markAttendanceWithdrawal(attendanceId: number) {
  await requireAdmin();
  const problem = await markWithdrawal(attendanceId);
  if (problem) return fail(problem);
  return ok();
}

export async function resumeAttendance(attendanceId: number) {
  await requireAdmin();
  const problem = await resumeAttendanceRow(attendanceId);
  if (problem) return fail(problem);
  return ok();
}

export async function saveAttendanceTemplate(formData: FormData) {
  await requireAdmin();
  const template = String(formData.get("template") ?? "");
  const problem = templateProblem(template);
  if (problem) return fail(problem);
  const { error } = await createServiceClient()
    .from("shop")
    .update({
      attendance_message_template: template,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);
  if (error) return fail(error.message);
  return ok();
}
