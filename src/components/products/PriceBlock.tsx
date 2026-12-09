import { formatDatum, formatEur, type Cijene } from "@/lib/cjenik";

export default function PriceBlock({ cijene }: { cijene: Cijene }) {
  const imaBaznu = cijene.redovi.some((r) => r.bazna !== null);
  const imaOznaku = cijene.redovi.some((r) => r.oznaka);
  return (
    <div className="rounded-2xl border border-green-100 bg-white px-5 py-4">
      <h2 className="text-base font-semibold text-green-900 font-heading mb-3">Cijena</h2>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-gray-500">
            {imaOznaku && <th className="font-normal pb-2 pr-4">Pakiranje</th>}
            <th className="font-normal pb-2 pr-4">Cijena</th>
            {imaBaznu && <th className="font-normal pb-2">Bazna cijena</th>}
          </tr>
        </thead>
        <tbody>
          {cijene.redovi.map((r, i) => (
            <tr key={`${r.oznaka}-${i}`} className="border-t border-green-50">
              {imaOznaku && <td className="py-2 pr-4 text-gray-700">{r.oznaka}</td>}
              <td className="py-2 pr-4 font-semibold text-green-900">{formatEur(r.mpc)}</td>
              {imaBaznu && (
                <td className="py-2 text-gray-700">{r.bazna !== null ? formatEur(r.bazna) : "–"}</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-gray-500">Cijene vrijede na dan {formatDatum(cijene.datum)}</p>
    </div>
  );
}
