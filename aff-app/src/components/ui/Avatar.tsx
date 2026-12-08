const FILLS = ["bg-wa text-green-ink", "bg-gold-light text-gold-deep", "bg-[#cdefd8] text-green-ink"];

/** Avatar rond avec initiale ; fond choisi de façon stable selon le nom. */
export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const initial = name.trim().charAt(0).toUpperCase() || "?";
  const fill = FILLS[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % FILLS.length];
  return (
    <span
      className={`flex flex-none items-center justify-center rounded-full font-bold ${fill}`}
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
}
