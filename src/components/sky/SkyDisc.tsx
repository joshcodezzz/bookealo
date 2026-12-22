import { bodyPosition, skyGradient } from "@/lib/sky";

/**
 * El cielo de una hora en un círculo. Va junto a cada turno: la mañana, la tarde y la noche se
 * distinguen de un vistazo, antes de leer el número.
 */
export function SkyDisc({ minute, size = 18, className = "" }: { minute: number; size?: number; className?: string }) {
  const { day, x, y } = bodyPosition(minute);
  const dot = Math.max(4, size * 0.3);
  return (
    <span aria-hidden="true" className={`relative inline-block shrink-0 overflow-hidden rounded-full ${className}`} style={{ width: size, height: size, background: skyGradient(minute) }}>
      <span
        className="absolute rounded-full"
        style={{
          width: dot,
          height: dot,
          background: day ? "#fff3d0" : "#e9eeff",
          left: `${14 + (day ? x : x) * 72 - (dot / size) * 50}%`,
          bottom: `${10 + y * 56}%`,
        }}
      />
    </span>
  );
}
