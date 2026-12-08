export function AdminCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-[24px] border border-black/10 bg-white p-5 ${className}`.trim()}>
      {children}
    </div>
  );
}
