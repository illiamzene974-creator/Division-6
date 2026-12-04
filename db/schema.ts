import { pgTable, serial, text, jsonb, boolean, timestamp } from "drizzle-orm/pg-core";

// Registre public : une ligne par rubrique (verdicts, articles, avis), contenu en JSON ordonné.
export const registre = pgTable("registre", {
  section: text().primaryKey(),
  items: jsonb().notNull().default([]),
  updatedBy: text("updated_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// Demandes d'ouverture de Senkaimon (Art. 3.6)
export const senkaimon = pgTable("senkaimon", {
  id: serial().primaryKey(),
  motif: text().notNull(),
  destination: text().notNull(),
  shinigami: text().notNull().default(""),
  personnes: text().notNull().default(""),
  duree: text().notNull().default(""),
  materiel: text().notNull().default(""),
  urgence: boolean().notNull().default(false),
  statut: text().notNull().default("attente"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
