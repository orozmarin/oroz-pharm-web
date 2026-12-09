import { formatDatum } from "@/lib/cjenik";

/** Jedna sitna linija ispod popisa kartica; prikazuje se samo ako je datum poznat. */
export default function CijenaNapomena({ datum }: { datum?: string | null }) {
  if (!datum) return null;
  return (
    <p className="mt-6 text-xs text-[#6b7280]">Cijene vrijede na dan {formatDatum(datum)}</p>
  );
}
