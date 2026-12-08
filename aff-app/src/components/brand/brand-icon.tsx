/** Logo (carré vert WhatsApp + maillon) dessiné pour ImageResponse : icônes PWA et Apple. */
export function BrandIcon({ size, padding = 0, rounded = true }: { size: number; padding?: number; rounded?: boolean }) {
  const inner = size - padding * 2;
  const glyph = Math.round(inner * 0.55);
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#25d366",
        borderRadius: rounded ? Math.round(size * 0.22) : 0,
      }}
    >
      <svg
        width={glyph}
        height={glyph}
        viewBox="0 0 24 24"
        fill="none"
        stroke="#0b2e1f"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
      </svg>
    </div>
  );
}
