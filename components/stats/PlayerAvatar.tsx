export default function PlayerAvatar({
  name,
  photoUrl,
  size = 48,
}: {
  name: string;
  photoUrl: string | null;
  size?: number;
}) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  if (photoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={photoUrl}
        alt={name}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className="shrink-0 rounded-full border border-court-line object-cover"
      />
    );
  }
  return (
    <div
      aria-label={name}
      style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size / 3)) }}
      className="flex shrink-0 items-center justify-center rounded-full border border-court-line bg-court-black font-display text-white/60"
    >
      {initials}
    </div>
  );
}
