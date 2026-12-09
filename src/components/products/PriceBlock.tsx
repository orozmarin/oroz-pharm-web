import { formatDatum, formatEur, type Cijene, type CijenaRedak } from "@/lib/cjenik";

/** Glavno pakiranje: standardno 1 L / 1 kg ako postoji, inače prvo po redoslijedu u adminu. */
function izaberiGlavno(redovi: CijenaRedak[]): number {
  const i = redovi.findIndex((r) => /^1\s?(l|kg)$/i.test(r.oznaka));
  return i >= 0 ? i : 0;
}

export default function PriceBlock({ cijene }: { cijene: Cijene }) {
  const iGlavno = izaberiGlavno(cijene.redovi);
  const glavno = cijene.redovi[iGlavno];
  const ostala = cijene.redovi.filter((_, i) => i !== iGlavno);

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
