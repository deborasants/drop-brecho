import Link from "next/link";
import { AdminPageHeader } from "@/components/admin-page-header";
import { CreateDropForm } from "@/components/create-drop-form";

export const dynamic = "force-dynamic";

export default function NovoDropPage() {
  return (
    <div className="space-y-6">
      <Link href="/admin" className="text-sm text-shop-muted underline underline-offset-4">
        ← Drops
      </Link>
      <AdminPageHeader title="Criar drop" description="Um drop novo, sem copiar o anterior." />
      <CreateDropForm />
    </div>
  );
}
