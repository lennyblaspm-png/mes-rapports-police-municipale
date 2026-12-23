import type { Signature } from "@/lib/reports/types";
import { SIGNATURE_BOX } from "@/lib/reports/validate";

/** Relie les points par des courbes passant au milieu de chaque segment. */
export function strokePath(points: number[]): string {
  if (points.length < 4) return "";
  let path = `M${points[0]} ${points[1]}`;
  for (let i = 2; i < points.length - 2; i += 2) {
    const midX = Math.round((points[i] + points[i + 2]) * 5) / 10;
    const midY = Math.round((points[i + 1] + points[i + 3]) * 5) / 10;
    path += `Q${points[i]} ${points[i + 1]} ${midX} ${midY}`;
  }
  return `${path}L${points[points.length - 2]} ${points[points.length - 1]}`;
}

export function SignatureImage({ signature, name }: { signature: Signature; name: string }) {
  if (signature.mode === "texte") {
    return (
      <p className="font-plume px-4 py-3 text-6xl leading-tight text-stylo">{signature.texte}</p>
    );
  }
  return (
    <svg
      viewBox={`0 0 ${SIGNATURE_BOX.width} ${SIGNATURE_BOX.height}`}
      className="block w-full max-w-md"
      role="img"
      aria-label={`Signature de ${name}`}
    >
      {signature.traits.map((points, index) => (
        <path
          key={index}
          d={strokePath(points)}
          fill="none"
          stroke="#1b35c0"
          strokeWidth={3.4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}
