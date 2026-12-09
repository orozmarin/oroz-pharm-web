import type { Media } from "@/payload-types";

export function cn(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(" ");
}

export function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString("hr-HR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function getImageUrl(
  media: number | Media | null | undefined,
  fallback: string
): string {
  if (typeof media === "object" && media !== null && media.url) {
    return media.url;
  }
  return fallback;
}

/** Uklanja Excelove escape sekvence (npr. "_x000D_" = CR) iz uvezenih tekstova. */
export function cleanText(text: string | null | undefined): string {
  return (text ?? "")
    .replace(/_x000D_\r?\n?/gi, "\n")
    .replace(/_x000A_/gi, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

/** Naziv proizvoda za prikaz na webu, bez veličine (br. 45, vel. 10) i oznake dobavljača. */
export function displayName(name: string): string {
  let s = name;
  s = s.replace(/[\s,]*\bbr(?:\.\s*|\s+)\d{2}(?:-\d{2})?\b/gi, "");
  s = s.replace(/[\s,]*\b(?:vel\.?|v-)\s*-?\s*\d{1,2}(?:-\d{2})?\b/gi, "");
  if (/^(čizme|cipele|kaljače)/i.test(s)) s = s.replace(/[\s,-]+\d{2}$/, "");
  return s
    .replace(/\s*-\s*Salva\s*$/i, "")
    .replace(/[\s,-]+$/, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}
