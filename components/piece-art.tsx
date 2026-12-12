import Image from "next/image";
import { PhotoImg } from "@/components/photo-img";

const mockPhotos: Record<number, [string, string]> = {
  1: ["/pieces/piece-1.jpg", "/pieces/piece-1b.jpg"],
  2: ["/pieces/piece-2.jpg", "/pieces/piece-2b.jpg"],
  3: ["/pieces/piece-3.jpg", "/pieces/piece-3b.jpg"],
  4: ["/pieces/piece-4.jpg", "/pieces/piece-4b.jpg"],
  5: ["/pieces/piece-5.jpg", "/pieces/piece-5b.jpg"],
  6: ["/pieces/piece-6.jpg", "/pieces/piece-6b.jpg"],
};

export function PieceArt({
  piece,
  frame,
  label,
  src,
}: {
  piece: number;
  frame: number;
  label: string;
  src?: string | null;
}) {
  if (src) {
    return (
      <PhotoImg src={src} alt={label} width={1200} loading="eager" className="h-full w-full object-cover" />
    );
  }

  const photos = mockPhotos[((piece - 1) % 6) + 1];
  const mock = photos[Math.min(Math.max(frame, 1), 2) - 1];

  return (
    <Image
      src={mock}
      alt={label}
      width={800}
      height={800}
      className="h-full w-full object-cover"
      sizes="(max-width: 512px) 100vw, 512px"
      priority={frame === 1}
    />
  );
}
