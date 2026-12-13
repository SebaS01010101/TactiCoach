import { it, expect } from "vitest";
import { Chess } from "chess.js";
import data from "../public/catalog.json";
import { step, analysis, recommend, validate, type Attempt } from "./coach";
it("reproduce las líneas completas del catálogo", () => {
  const ids = new Set(data.clusters.map((c) => c.id));
  for (const p of data.puzzles) {
    expect(ids.has(p.cluster)).toBe(true);
    validate(p);
  }
  expect(new Set(data.puzzles.map((p) => p.id)).size).toBe(data.puzzles.length);
}, 60000);
it("distingue jugadas ilegales, alternativas y correctas", () => {
  const game = new Chess();
  expect(step(game, "e2e4", "e2e5")).toBe("illegal");
  expect(step(game, "e2e4", "d2d4")).toBe("wrong");
  expect(step(game, "e2e4", "e2e4")).toBe("correct");
  expect(game.turn()).toBe("b");
});
function sample(cluster: number, ok: boolean, rating = 1200): Attempt[] {
  return Array.from({ length: 5 }, (_, i) => ({
    id: cluster + "-" + i,
    cluster,
    ok,
    rating,
    seconds: 10,
    date: i,
    outcome: "Resuelto",
  }));
}
it("exige muestras suficientes y rating comparable", () => {
  const bad = sample(0, false),
    good = sample(1, true);
  const run = (h: Attempt[]) => analysis(data.clusters, h);
  expect(run([...bad, ...good]).weak?.id).toBe(0);
  expect(run([...bad, ...sample(1, true, 1800)]).weak).toBeUndefined();
  expect(run([...bad.slice(1), ...good]).weak).toBeUndefined();
  expect(run([...bad, ...good, ...sample(2, true)]).focus.id).toBe(0);
  expect(run(good).target).toBeGreaterThan(run(bad).target);
});
it("evita repeticiones y respeta ambos filtros", () => {
  const p = recommend(data, [], 1, 2)!;
  expect(p.rating).toBeGreaterThanOrEqual(1200);
  expect(p.rating).toBeLessThan(1600);
  expect(p.cluster).toBe(1);
  expect(
    recommend(data, [{ ...sample(1, true)[0], id: p.id }], 1, 2)?.id,
  ).not.toBe(p.id);
});
