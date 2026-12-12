const DEFAULT_LOGO = "/brand/drop-brecho-logo.jpg";

export function ShopLogo({
  src,
  className = "h-20 w-auto max-w-[12rem] object-contain",
}: {
  src: string | null;
  className?: string;
}) {
  return <img src={src || DEFAULT_LOGO} alt="Logo do brechó" className={className} />;
}
