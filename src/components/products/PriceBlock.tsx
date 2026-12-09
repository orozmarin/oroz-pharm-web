import { formatDatum, formatEur, type Cijene } from "@/lib/cjenik";

export default function PriceBlock({ cijene }: { cijene: Cijene }) {
  // Glavno je prvo pakiranje u adminu (ono prikazano na fotografiji proizvoda).
  const [glavno, ...ostala] = cijene.redovi;

  return (
    <div className="pt-5 border-t border-green-100">
      <p className="text-sm text-gray-500">
        {glavno.oznaka ? `Cijena, pakiranje ${glavno.oznaka}` : "Cijena"}
      </p>
      <p className="mt-1 text-4xl font-bold text-green-900 font-heading leading-none">
        {formatEur(glavno.mpc)}
      </p>
      {glavno.bazna !== null && (
        <p className="mt-2 text-sm text-gray-500">Bazna cijena: {formatEur(glavno.bazna)}</p>
      )}

      {ostala.length > 0 && (
        <div className="mt-6">
          <p className="text-sm font-semibold text-green-900">Ostala pakiranja</p>
          <ul className="mt-2 divide-y divide-green-100 text-sm">
            {ostala.map((r, i) => (
              <li key={`${r.oznaka}-${i}`} className="flex items-baseline justify-between gap-4 py-2">
                <span className="text-gray-700">{r.oznaka || "Pakiranje"}</span>
                <span className="text-right">
                  <span className="font-semibold text-green-900">{formatEur(r.mpc)}</span>
                  {r.bazna !== null && (
                    <span className="ml-3 text-gray-500">bazna {formatEur(r.bazna)}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="mt-4 text-xs text-gray-400">Cijene vrijede na dan {formatDatum(cijene.datum)}</p>
    </div>
  );
}
