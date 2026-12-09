/**
 * Dohvat važećeg cjenika iz Store Explorera (Luceed).
 *
 * Javni manifest: https://cjenici.store-explorer.com/oroz-pharm/manifest.json
 * sadrži popis CSV-ova po datumu i poslovnici. Uzimamo najnoviji datum i prvu
 * poslovnicu (Pleternica i Požega imaju isti cjenik). Ako išta pukne, vraća
 * null i stranica jednostavno ne prikazuje cijenu (nikad ne prikazujemo staru
 * ili izmišljenu cijenu).
 */

const MANIFEST_URL = "https://cjenici.store-explorer.com/oroz-pharm/manifest.json";
const REVALIDATE_SECONDS = 900; // 15 min
const TIMEOUT_MS = 8000;

export interface CjenikArtikl {
  sifra: string;
  naziv: string;
  mpc: number | null;
  bazna: number | null;
}

export interface Cjenik {
  /** ISO datum cjenika, npr. 2026-12-09 */
  datum: string;
  artikli: Map<string, CjenikArtikl>;
}

interface ManifestEntry {
  date: string;
  locationName: string;
  url: string;
}

function parseCijena(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = Number(raw.trim().replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/** Minimalni CSV parser (;, navodnici s "" escapeom). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ";") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else cell += c;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

export function parseCjenik(text: string, datum: string): Cjenik {
  const rows = parseCsv(text.replace(/^﻿/, ""));
  const header = rows.shift() ?? [];
  const col = (name: string) => header.findIndex((h) => h.trim() === name);
  const iSifra = col("Šifra proizvoda");
  const iNaziv = col("Naziv proizvoda");
  const iMpc = col("Maloprodajna cijena");
  const iBazna = col("Bazna cijena");
  if (iSifra < 0 || iMpc < 0 || iBazna < 0) {
    throw new Error("Neočekivani stupci u cjeniku");
  }
  const artikli = new Map<string, CjenikArtikl>();
  for (const r of rows) {
    const sifra = r[iSifra]?.trim();
    if (!sifra) continue;
    artikli.set(sifra, {
      sifra,
      naziv: r[iNaziv]?.trim() ?? "",
      mpc: parseCijena(r[iMpc]),
      bazna: parseCijena(r[iBazna]),
    });
  }
  return { datum, artikli };
}

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, {
    next: { revalidate: REVALIDATE_SECONDS },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.text();
}

let memo: { at: number; value: Cjenik | null } | null = null;

export async function getCjenik(): Promise<Cjenik | null> {
  if (memo && Date.now() - memo.at < REVALIDATE_SECONDS * 1000) return memo.value;
  try {
    const manifest = JSON.parse(await fetchText(MANIFEST_URL)) as {
      pricelists?: ManifestEntry[];
    };
    const lists = (manifest.pricelists ?? []).filter((p) => p?.date && p?.url);
    if (!lists.length) throw new Error("Prazan manifest");
    const latest = lists.map((p) => p.date).sort().at(-1)!;
    const entry =
      lists.find((p) => p.date === latest && /pleternica/i.test(p.locationName)) ??
      lists.find((p) => p.date === latest)!;
    const cjenik = parseCjenik(await fetchText(entry.url), latest);
    memo = { at: Date.now(), value: cjenik };
    return cjenik;
  } catch (err) {
    console.error("[cjenik] dohvat nije uspio:", err);
    // Kratko pamtimo i neuspjeh da ne udaramo vanjski servis na svaki zahtjev.
    memo = { at: Date.now() - (REVALIDATE_SECONDS - 60) * 1000, value: null };
    return null;
  }
}

export interface CijenaRedak {
  oznaka: string;
  mpc: number;
  bazna: number | null;
}

export interface Cijene {
  datum: string;
  redovi: CijenaRedak[];
}

/** Cijene za artikle proizvoda; artikli kojih nema u cjeniku (nisu na stanju) se izostavljaju. */
export async function getCijene(
  artikli: { sifra: string; oznaka?: string | null }[] | null | undefined
): Promise<Cijene | null> {
  if (!artikli?.length) return null;
  const cjenik = await getCjenik();
  if (!cjenik) return null;
  const redovi: CijenaRedak[] = [];
  for (const a of artikli) {
    const found = cjenik.artikli.get(a.sifra.trim());
    if (!found || found.mpc === null) continue;
    redovi.push({ oznaka: a.oznaka?.trim() ?? "", mpc: found.mpc, bazna: found.bazna });
  }
  return redovi.length ? { datum: cjenik.datum, redovi } : null;
}

export function formatEur(n: number): string {
  return n.toLocaleString("hr-HR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

export function formatDatum(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}.`;
}

/** Sažeta cijena za karticu proizvoda (props za klijentske komponente). */
export interface KarticaCijena {
  mpc: number;
  bazna: number | null;
  /** Više pakiranja u cjeniku: prikazuje se "od" i najniža MPC. */
  vise: boolean;
}

/**
 * Cijene za kartice više proizvoda odjednom. Cjenik je memoiziran pa je
 * jedan dohvat za cijeli popis. Datum je null ako nijedan proizvod nema cijenu.
 */
export async function getCijeneZaKartice(
  popis: ({ sifra: string; oznaka?: string | null }[] | null | undefined)[]
): Promise<{ datum: string | null; cijene: (KarticaCijena | null)[] }> {
  const rezultati = await Promise.all(popis.map((a) => getCijene(a)));
  let datum: string | null = null;
  const cijene = rezultati.map((c) => {
    if (!c) return null;
    datum = c.datum;
    const najjeftiniji = c.redovi.reduce((a, b) => (b.mpc < a.mpc ? b : a));
    return {
      mpc: najjeftiniji.mpc,
      bazna: najjeftiniji.bazna,
      vise: c.redovi.length > 1,
    };
  });
  return { datum, cijene };
}
