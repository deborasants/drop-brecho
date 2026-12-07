const looks = [
  { bg: "#efe2d2", ink: "#3d2b22", cloth: "#f7f1e8", accent: "#9c4a32" },
  { bg: "#e7efe4", ink: "#243028", cloth: "#f4f7f2", accent: "#c45b6a" },
  { bg: "#e4e8ef", ink: "#243044", cloth: "#d5dbe6", accent: "#8a6a45" },
  { bg: "#f3ead8", ink: "#3a2e22", cloth: "#e7d3b0", accent: "#6e4b3a" },
  { bg: "#f6e6ea", ink: "#3a2430", cloth: "#f3d5c4", accent: "#8d3d55" },
  { bg: "#e6ece8", ink: "#24302b", cloth: "#c9d2cb", accent: "#5c6b58" },
];

export function PieceArt({
  piece,
  frame,
  label,
}: {
  piece: number;
  frame: number;
  label: string;
}) {
  const look = looks[(piece - 1) % looks.length];
  const shift = frame === 2 ? 18 : 0;

  return (
    <svg viewBox="0 0 400 520" role="img" aria-label={label} className="h-full w-full">
      <rect width="400" height="520" fill={look.bg} />
      <rect x="36" y="36" width="328" height="448" rx="28" fill={look.cloth} />
      <path
        d={`M150 ${88 + shift} h100 l28 36 v250 h-156 v-250 z`}
        fill={look.ink}
        opacity="0.9"
      />
      <path d={`M168 ${124 + shift} h64 v120 h-64 z`} fill={look.accent} />
      <circle cx={200 + shift / 2} cy={150 + shift} r="10" fill={look.bg} />
      <text
        x="200"
        y="470"
        textAnchor="middle"
        fill={look.ink}
        fontFamily="Georgia, serif"
        fontSize="18"
      >
        foto {frame}
      </text>
    </svg>
  );
}
