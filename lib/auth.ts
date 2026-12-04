import { timingSafeEqual } from "node:crypto";

// Vérifie le code des hauts gradés (variable d'environnement ADMIN_CODE).
export async function checkCode(code: unknown): Promise<"ok" | "bad" | "unset"> {
  const expected = process.env.ADMIN_CODE;
  if (!expected) return "unset";
  const a = Buffer.from(String(code ?? "")), b = Buffer.from(expected);
  if (a.length === b.length && timingSafeEqual(a, b)) return "ok";
  await new Promise((r) => setTimeout(r, 900)); // freine les essais en série
  return "bad";
}

export const json = (status: number, body: unknown) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export const authError = (r: "bad" | "unset") =>
  r === "unset" ? json(500, { error: "ADMIN_CODE non configuré" }) : json(401, { error: "Code incorrect" });

export const cleanName = (v: unknown, fallback = "un haut gradé") =>
  String(v || fallback).replace(/[\r\n]+/g, " ").trim().slice(0, 40) || fallback;
