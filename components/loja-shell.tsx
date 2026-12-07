import { cookies } from "next/headers";
import { DemoBar } from "@/components/demo-bar";

export async function LojaShell({
  dropId,
  children,
}: {
  dropId?: number;
  children: React.ReactNode;
}) {
  const hidden = (await cookies()).get("drop_demo")?.value === "0";

  return (
    <div className="min-h-screen pb-24">
      {children}
      {dropId && !hidden ? <DemoBar dropId={dropId} /> : null}
    </div>
  );
}
