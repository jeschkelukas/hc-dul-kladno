// Club data migrated from the old website (data/club/*.json, written by scripts/migrate). Files are
// read through import.meta.glob so a missing file means "no data" instead of a broken build.
import { fixUrl } from "./external-links.mjs";
import type { CommitteeMember, DocumentItem, LinkItem, MinutesItem, Partner } from "./schema";

const files = import.meta.glob<{ default: unknown }>("../../data/club/*.json", { eager: true });
const read = <T>(name: string, fallback: T): T => (files[`../../data/club/${name}.json`]?.default as T) ?? fallback;

export interface Contact { legalName: string; address: string; phone: string; email: string; ico?: string; bank?: string; other?: string[] }

export const contact: Contact = {
  legalName: "Hokejový klub Lány, z.s.",
  address: "Berounská 56, 270 61 Lány",
  phone: "731 189 216",
  email: "hclany@seznam.cz",
  ...read<Partial<Contact>>("contact", {}),
};
// Tolerate small glitches from the migration ("Berounská 56, , 270 61 Lány").
contact.address = contact.address.replace(/(,\s*)+,/g, ",").replace(/\s+/g, " ").trim();

const FALLBACK_PARTNERS: Partner[] = [
  { name: "Obec Lány", url: "https://www.obec-lany.cz/", main: true },
  { name: "Hospoda Narpa Lány", url: "https://restaurace-narpa.cz/" },
  { name: "Renesance s.r.o.", url: "https://www.renesancecz.cz/" },
  { name: "Stekostav", url: "https://steko-stav.cz/" },
  { name: "Hořejší interiéry", url: "https://www.horejsi-interiery.cz/" },
  { name: "Autotreid spol. s r.o.", url: "https://www.autotreid.cz/" },
  { name: "Open solution s.r.o.", url: "https://www.opensolution.cz/" },
  { name: "Ludvík Hnízdil – zemní a výkopové práce Beroun", url: null },
  { name: "Destro spol. s r.o.", url: "https://www.destro.cz/" },
  { name: "Pa & Ha s.r.o.", url: "https://www.pa-ha.cz/" },
];

export const partners: Partner[] = read<Partner[]>("partners", FALLBACK_PARTNERS).map((p) => ({ ...p, url: p.url ? fixUrl(p.url) : null }));
export const committee: CommitteeMember[] = read<CommitteeMember[]>("committee", []);
// A group heading without letters (a "_____" separator on the old page) is no heading.
export const documents: DocumentItem[] = read<DocumentItem[]>("documents", []).map((d) => ({ ...d, group: d.group && /\p{L}/u.test(d.group) ? d.group : undefined }));
export const minutes: MinutesItem[] = read<MinutesItem[]>("minutes", []);
export const links: LinkItem[] = read<LinkItem[]>("links", []).map((l) => ({ ...l, url: fixUrl(l.url) }));
export const historyImages: { file: string; caption?: string }[] = read("history-images", []);

export const VENUES = {
  rakovnik: { name: "Zimní stadion Rakovník", map: "https://www.google.com/maps/search/?api=1&query=Zimn%C3%AD+stadion+Rakovn%C3%ADk" },
  lany: { name: "Lány (sídlo klubu)", map: "https://www.google.com/maps/search/?api=1&query=Berounsk%C3%A1+56%2C+270+61+L%C3%A1ny" },
  dobris: { name: "Zimní stadion Dobříš", map: "https://maps.app.goo.gl/dA5oLW4G2pE94ee38" },
};
