import { redirect } from "next/navigation";

export default async function FilaDropRedirect({
  params,
}: {
  params: Promise<{ dropId: string }>;
}) {
  const { dropId } = await params;
  redirect(`/admin/roupas/${dropId}`);
}
