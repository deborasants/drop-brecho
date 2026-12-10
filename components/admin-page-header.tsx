export function AdminPageHeader({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div>
      <h1 className="font-serif text-4xl text-shop-ink">{title}</h1>
      {description ? <p className="mt-2 text-shop-muted">{description}</p> : null}
    </div>
  );
}
