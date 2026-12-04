import type { Config } from "@netlify/functions";
import { inArray, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { registre } from "../../db/schema.js";
import { authError, checkCode, cleanName, json } from "../../lib/auth.js";

const SECTIONS = ["verdicts", "articles", "avis"] as const;
const LIMITS = { verdicts: 300, articles: 500, avis: 300 };
type Section = (typeof SECTIONS)[number];

const isList = (v: unknown, max: number) =>
  Array.isArray(v) && v.length <= max && v.every((o) => o && typeof o === "object" && !Array.isArray(o));

async function readAll() {
  const rows = await db.select().from(registre).where(inArray(registre.section, [...SECTIONS]));
  const out: Record<Section, unknown[]> & { updatedAt?: string } = { verdicts: [], articles: [], avis: [] };
  let last = 0;
  for (const r of rows) {
    out[r.section as Section] = Array.isArray(r.items) ? r.items : [];
    last = Math.max(last, r.updatedAt.getTime());
  }
  if (last) out.updatedAt = new Date(last).toISOString();
  return out;
}

async function write(section: Section, items: unknown[], by: string) {
  await db
    .insert(registre)
    .values({ section, items, updatedBy: by })
    .onConflictDoUpdate({ target: registre.section, set: { items, updatedBy: by, updatedAt: sql`now()` } });
}

export default async (req: Request) => {
  if (req.method === "GET") return json(200, await readAll());
  if (req.method !== "POST") return json(405, { error: "Méthode non autorisée" });

  let b: any;
  try { b = await req.json(); } catch { return json(400, { error: "JSON invalide" }); }

  const auth = await checkCode(b?.code);
  if (auth !== "ok") return authError(auth);
  const who = cleanName(b.name);

  if (b.action === "check") return json(200, { ok: true, live: true });

  if (b.action === "save") {
    const d = b.data;
    if (!d || !SECTIONS.every((s) => isList(d[s] ?? [], LIMITS[s]))) return json(400, { error: "Données invalides" });
    if (JSON.stringify(d).length > 400_000) return json(413, { error: "Données trop volumineuses" });
    for (const s of SECTIONS) await write(s, d[s] ?? [], who);
    return json(200, { ok: true, data: await readAll() });
  }

  if (b.action === "add-avis") {
    const a = b.avis;
    if (!a || typeof a !== "object" || Array.isArray(a) || !String(a.nom || "").trim()) return json(400, { error: "Avis invalide" });
    if (JSON.stringify(a).length > 8000) return json(413, { error: "Avis trop volumineux" });
    const cur = (await readAll()).avis;
    if (cur.length >= LIMITS.avis) return json(400, { error: "Trop d’avis enregistrés" });
    await write("avis", [a, ...cur], who);
    return json(200, { ok: true });
  }

  return json(400, { error: "Action inconnue" });
};

export const config: Config = { path: "/api/registre" };
