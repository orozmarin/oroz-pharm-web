import { formatDatum, formatEur, type Cijene } from "@/lib/cjenik";

export default function PriceBlock({ cijene }: { cijene: Cijene }) {
  // Glavno je prvo pakiranje u adminu (ono prikazano na fotografiji proizvoda).
  const [glavno, ...ostala] = cijene.redovi;

  return (
    <div className="flex flex-col gap-1.5 border-t border-[#dcebd9] pt-[22px] font-sans">
      <p className="text-sm text-[#6b7280]">
        {glavno.oznaka ? `Cijena, pakiranje ${glavno.oznaka}` : "Cijena"}
      </p>
      <p className="text-[46px] font-semibold leading-none tabular-nums text-[#1a3a1c]">
        {formatEur(glavno.mpc)}
      </p>
      {glavno.bazna !== null && (
        <p className="mt-1 text-sm text-[#6b7280]">Bazna cijena: {formatEur(glavno.bazna)}</p>
      )}

      {ostala.length > 0 && (
        <div className="mt-[22px]">
          <p className="pb-1.5 text-sm font-semibold text-[#1a3a1c]">Ostala pakiranja</p>
          <div className="grid grid-cols-[1fr_auto_auto] text-[15px] tabular-nums">
            <span className="border-t border-[#e6f0e3] pb-1 pr-8 pt-2.5 text-xs text-[#6b7280]">Pakiranje</span>
            <span className="border-t border-[#e6f0e3] pb-1 pr-8 pt-2.5 text-right text-xs text-[#6b7280]">Cijena</span>
            <span className="border-t border-[#e6f0e3] pb-1 pt-2.5 text-right text-xs text-[#6b7280]">Bazna cijena</span>
            {ostala.map((r, i) => (
              <div key={`${r.oznaka}-${i}`} className="contents">
                <span className={`${i > 0 ? "border-t border-[#e6f0e3] " : ""}py-2.5 pr-8 text-[#374151]`}>{r.oznaka || "Pakiranje"}</span>
                <b className={`${i > 0 ? "border-t border-[#e6f0e3] " : ""}py-2.5 pr-8 text-right font-semibold text-[#1a3a1c]`}>
                  {formatEur(r.mpc)}
                </b>
                <span className={`${i > 0 ? "border-t border-[#e6f0e3] " : ""}py-2.5 text-right text-[#6b7280]`}>
                  {r.bazna !== null ? formatEur(r.bazna) : "—"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="mt-3 text-xs text-[#6b7280]">Cijene vrijede na dan {formatDatum(cijene.datum)}.</p>
    </div>
  );
}
