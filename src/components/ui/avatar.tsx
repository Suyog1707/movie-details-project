/** Initials on a colour that is always the same for the same person. */
export function Avatar({ name, seed, className = "size-9 text-sm" }: { name: string; seed: string; className?: string }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
  const hue = [...seed].reduce((total, char) => (total * 31 + char.charCodeAt(0)) % 360, 7);
  return (
    <span
      aria-hidden
      className={`inline-grid shrink-0 place-items-center rounded-lg font-semibold text-white ${className}`}
      style={{ backgroundColor: `oklch(0.45 0.09 ${hue})` }}
    >
      {initials}
    </span>
  );
}
