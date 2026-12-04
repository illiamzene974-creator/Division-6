import type { Config } from "@netlify/functions";
import { desc, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { senkaimon } from "../../db/schema.js";
import { authError, checkCode, json } from "../../lib/auth.js";

const STATUTS = ["attente", "parti", "revenu", "refuse"];
const DESTS = ["Karakura Town", "Monde des Humains", "Hueco Mundo", "Autre territoire"];
const str = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export default async (req: Request) => {
  if (req.method === "GET") {
    const rows = await db.select().from(senkaimon).orderBy(desc(senkaimon.createdAt)).limit(100);
    return json(200, rows);
  }

  let b: any;
  try { b = await req.json(); } catch { return json(400, { error: "JSON invalide" }); }

  // Nouvelle demande : ouverte à tous
  if (req.method === "POST") {
    const motif = str(b.motif, 200);
    if (!motif) return json(400, { error: "Motif obligatoire" });
    const [row] = await db
      .insert(senkaimon)
      .values({
        motif,
        destination: DESTS.includes(b.destination) ? b.destination : "Autre territoire",
        shinigami: str(b.shinigami, 600),
        personnes: str(b.personnes, 20),
        duree: str(b.duree, 60),
        materiel: str(b.materiel, 300),
        urgence: !!b.urgence,
      })
      .returning();
    return json(201, row);
  }

  // Changement de statut ou suppression : réservé aux hauts gradés
  if (req.method === "PATCH" || req.method === "DELETE") {
    const auth = await checkCode(b.code);
    if (auth !== "ok") return authError(auth);
    const id = Number(b.id);
    if (!Number.isInteger(id)) return json(400, { error: "Identifiant invalide" });
    if (req.method === "DELETE") {
      await db.delete(senkaimon).where(eq(senkaimon.id, id));
      return json(200, { ok: true });
    }
    if (!STATUTS.includes(b.statut)) return json(400, { error: "Statut invalide" });
    const [row] = await db.update(senkaimon).set({ statut: b.statut }).where(eq(senkaimon.id, id)).returning();
    return row ? json(200, row) : json(404, { error: "Demande introuvable" });
  }

  return json(405, { error: "Méthode non autorisée" });
};

export const config: Config = { path: "/api/senkaimon" };
