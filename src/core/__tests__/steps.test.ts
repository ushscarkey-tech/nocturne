import { describe, expect, it } from "vitest";
import { exportBackup, parseBackup } from "@/data/backup";
import { toRow } from "@/data/supabase";
import { decode, encode } from "../../../mcp/firestore";
import * as ops from "../ops";
import { normalizeData } from "../types";
import { add, at, byTitle, evenings, traveller } from "./helpers";

const base = () => add(add(traveller(evenings("19:00", "22:00")), "essay", 60), "maths", 60);
const steps = (d: ReturnType<typeof base>) => byTitle(d, "essay").steps;

describe("steps", () => {
  it("are added, ticked, renamed and removed without touching minutes or the route", () => {
    const d0 = base();
    const id = byTitle(d0, "essay").id;
    let d = ops.addStep(d0, id, "  outline ", at(13));
    d = ops.addStep(d, id, "draft", at(13));
    expect(steps(d)!.map((s) => [s.title, s.done])).toEqual([["outline", false], ["draft", false]]);
    const [a, b] = steps(d)!;
    d = ops.toggleStep(d, id, a.id, at(14));
    d = ops.renameStep(d, id, b.id, "first draft", at(14));
    expect(steps(d)!.map((s) => [s.title, s.done])).toEqual([["outline", true], ["first draft", false]]);
    expect(d.sessions).toBe(d0.sessions);
    expect(byTitle(d, "essay")).toMatchObject({ estimatedMinutes: 60, remainingMinutes: 60, status: "active" });
    expect(steps(ops.toggleStep(d, id, a.id, at(14)))![0].done).toBe(false);
    d = ops.removeStep(d, id, a.id, at(15));
    d = ops.removeStep(d, id, b.id, at(15));
    expect(steps(d)).toEqual([]);
  });

  it("ignore empty names and steps that are not there", () => {
    const d = ops.addStep(base(), byTitle(base(), "x")?.id ?? "nope", "a", at(13));
    expect(d.tasks.every((t) => !t.steps)).toBe(true);
    const d1 = ops.addStep(d, byTitle(d, "essay").id, "a", at(13));
    const id = byTitle(d1, "essay").id;
    expect(ops.addStep(d1, id, "   ", at(13))).toBe(d1);
    expect(ops.renameStep(d1, id, steps(d1)![0].id, " ", at(13))).toBe(d1);
    expect(ops.toggleStep(d1, id, "missing", at(13))).toBe(d1);
    expect(ops.removeStep(d1, id, "missing", at(13))).toBe(d1);
  });

  it("start over for a repeating task on a new night, not for others", () => {
    let d = add(base(), "stretch", 20, { deadline: null, recurrence: { freq: "daily" }, minSessionMinutes: 15 });
    for (const title of ["stretch", "essay"]) {
      const id = byTitle(d, title).id;
      d = ops.addStep(d, id, "a", at(13));
      d = ops.toggleStep(d, id, byTitle(d, title).steps![0].id, at(23));
    }
    expect(byTitle(ops.ensureDay(d, at(1, 0, 27)), "stretch").steps![0].done).toBe(true);
    const next = ops.ensureDay(d, at(9, 0, 27));
    expect(byTitle(next, "stretch").steps![0].done).toBe(false);
    expect(byTitle(next, "essay").steps![0].done).toBe(true);
  });

  it("survive a backup, a cloud document and a database row; old data loads without them", () => {
    let d = base();
    const id = byTitle(d, "essay").id;
    d = ops.addStep(d, id, "outline", at(13));
    const kept = steps(d);
    expect(byTitle(parseBackup(exportBackup(d))!, "essay").steps).toEqual(kept);
    expect(decode(encode(kept)!)).toEqual(kept);
    expect(toRow("tasks", byTitle(d, "essay")).steps).toEqual(kept);
    // No key at all where there are none: Firestore refuses `undefined`, and an old table has no column.
    expect("steps" in byTitle(d, "maths")).toBe(false);
    expect("steps" in toRow("tasks", byTitle(d, "maths"))).toBe(false);
  });

  it("damaged lists are dropped, not shown", () => {
    const d = base();
    const broken = { ...d, tasks: d.tasks.map((t, i) => ({ ...t, steps: (i === 0 ? null : [{ id: 1 }, { id: "ok", title: "ok", done: false }]) as never })) };
    const [a, b] = normalizeData(broken).tasks;
    expect("steps" in a).toBe(false);
    expect(b.steps).toEqual([{ id: "ok", title: "ok", done: false }]);
  });
});
