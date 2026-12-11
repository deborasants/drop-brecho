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
  const showDemo = process.env.NODE_ENV === "development" && Boolean(dropId) && !hidden;

  return (
    <div className={showDemo ? "min-h-screen pb-24" : "min-h-screen"}>
      {children}
      {showDemo && dropId ? <DemoBar dropId={dropId} /> : null}
    </div>
  );
}
