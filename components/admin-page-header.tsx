export function AdminPageHeader({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div>
      <h1 className="font-serif text-4xl text-[#241c18]">{title}</h1>
      {description ? <p className="mt-2 text-[#5c534c]">{description}</p> : null}
    </div>
  );
}
