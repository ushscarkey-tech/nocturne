import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createSeedData } from "@/core/seed";
import type { CollectionName, NocturneData } from "@/core/types";
import { COLLECTIONS } from "../repository";
import { INTEGER_COLUMNS, profileToRow, TABLES, toRow } from "../supabase";

/**
 * Every key `toRow` writes must be a column the migrations create; PostgREST
 * rejects the whole upsert otherwise ("Could not find the 'x' column").
 */

type Columns = Map<string, Map<string, string>>; // table -> column -> type

function splitTopLevel(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const c of body) {
    if (c === "(") depth++;
    if (c === ")") depth--;
    if (c === "," && depth === 0) {
      parts.push(current);
      current = "";
    } else current += c;
  }
  parts.push(current);
  return parts.map((p) => p.trim()).filter(Boolean);
}

function migratedColumns(): Columns {
  const dir = join(process.cwd(), "supabase/migrations");
  const sql = readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((f) => readFileSync(join(dir, f), "utf8").replace(/--.*$/gm, ""))
    .join("\n");
  const tables: Columns = new Map();
  const table = (name: string) => tables.get(name) ?? tables.set(name, new Map()).get(name)!;
  const NOT_COLUMNS = /^(check|unique|primary|constraint|foreign|exclude)\b/i;

  for (const m of sql.matchAll(/create table if not exists public\.(\w+)\s*\(([\s\S]*?)\n\);/gi)) {
    for (const def of splitTopLevel(m[2])) {
      if (NOT_COLUMNS.test(def)) continue;
      const [col, type] = def.split(/\s+/);
      table(m[1]).set(col, type.toLowerCase());
    }
  }
  for (const m of sql.matchAll(/alter table public\.(\w+)\s+([\s\S]*?);/gi)) {
    for (const clause of splitTopLevel(m[2])) {
      const add = clause.match(/^add column (?:if not exists )?(\w+)\s+(\w+)/i);
      if (add) table(m[1]).set(add[1], add[2].toLowerCase());
      const drop = clause.match(/^drop column (?:if exists )?(\w+)/i);
      if (drop) table(m[1]).delete(drop[1]);
    }
  }
  return tables;
}

/** Seed data plus the optional fields the engine adds later (seed data never has them). */
function sample(): NocturneData {
  const data = createSeedData(new Date(2026, 8, 26, 20, 0), { onboardedAt: "2026-09-01T00:00:00.000Z", skyMode: "journey" });
  return { ...data, tasks: data.tasks.map((t) => ({ ...t, trimmedMinutes: 10 })) };
}

describe("supabase schema", () => {
  const columns = migratedColumns();

  it("parses the migrations", () => {
    expect(columns.get("tasks")?.has("title")).toBe(true);
    expect(columns.get("study_sessions")?.get("elapsed_seconds")).toBe("integer");
  });

  it.each(COLLECTIONS)("has a column for every key toRow writes to %s", (name) => {
    const data = sample();
    const table = columns.get(TABLES[name])!;
    expect(table, TABLES[name]).toBeDefined();
    const keys = new Set((data[name] as object[]).flatMap((e) => Object.keys(toRow(name, e))));
    expect(keys.size).toBeGreaterThan(0);
    expect([...keys].filter((k) => !table.has(k))).toEqual([]);
  });

  it("has a column for every profile field saved", () => {
    const table = columns.get("profiles")!;
    expect(Object.keys(profileToRow(sample().profile)).filter((k) => !table.has(k))).toEqual([]);
  });

  it.each(COLLECTIONS)("rounds exactly the integer columns of %s", (name: CollectionName) => {
    const table = columns.get(TABLES[name])!;
    const integers = [...table].filter(([, type]) => type === "integer" || type === "smallint").map(([col]) => col);
    expect([...INTEGER_COLUMNS[name]].sort()).toEqual(integers.filter((c) => c !== "id").sort());
  });

  it("rounds fractional numbers before they reach an integer column", () => {
    const session = { ...sample().sessions[0], elapsedSeconds: 754.318, completedMinutes: 12.6, workMinutes: 25 };
    const row = toRow("sessions", session);
    expect(row.elapsed_seconds).toBe(754);
    expect(row.completed_minutes).toBe(13);
    expect(row.work_minutes).toBe(25);
    const task = toRow("tasks", { ...sample().tasks[0], remainingMinutes: -0.4, userEstimatedMinutes: null });
    expect(task.remaining_minutes).toBe(0);
    expect(task.user_estimated_minutes).toBeNull();
  });
});
