export function ShopLogo({
  src,
  className = "h-10 w-auto max-w-[8rem] object-contain",
}: {
  src: string | null;
  className?: string;
}) {
  if (!src) return null;
  return <img src={src} alt="Logo do brechó" className={className} />;
}
