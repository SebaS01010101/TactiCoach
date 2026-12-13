import { Chess } from "chess.js";
export type Cluster = {
  id: number;
  name: string;
  description: string;
  count: number;
  rating: number;
  pieces: number;
  length: number;
  checks: number;
  captures: number;
};
export type Puzzle = {
  id: string;
  fen: string;
  moves: string[];
  rating: number;
  cluster: number;
  representative: boolean;
};
export type Catalog = { clusters: Cluster[]; puzzles: Puzzle[] };
export type Attempt = {
  id: string;
  cluster: number;
  rating: number;
  seconds: number;
  ok: boolean;
  date: number;
  outcome: string;
};
export const key = "tacticoach.attempts.v1";
export function readHistory(storage: Storage): Attempt[] {
  const list = JSON.parse(storage.getItem(key) ?? "[]");
  if (
    !Array.isArray(list) ||
    !list.every(
      (a) =>
        typeof a?.id === "string" &&
        typeof a.ok === "boolean" &&
        typeof a.outcome === "string" &&
        [a.cluster, a.rating, a.seconds, a.date].every(Number.isFinite),
    )
  )
    throw Error("Historial dañado");
  return list;
}
export function saveHistory(storage: Storage, list: Attempt[]) {
  storage.setItem(key, JSON.stringify(list));
}
export const accuracy = (list: Attempt[]) =>
  list.length
    ? Math.round((100 * list.filter((a) => a.ok).length) / list.length)
    : 0;
export const clock = (n: number) =>
  [Math.floor(n / 60), n % 60].map((x) => String(x).padStart(2, "0")).join(":");
export const levels = [
  "Adaptativa",
  "Hasta 1199",
  "1200 a 1599",
  "1600 a 1999",
  "2000 o más",
];
export const band = (r: number) =>
  r < 1200 ? 1 : r < 1600 ? 2 : r < 2000 ? 3 : 4;

export function analysis(clusters: Cluster[], history: Attempt[]) {
  // Repetir una línea de memoria no debe contar como nueva evidencia.
  const seen = new Set<string>();
  const first = history.filter((a) => {
    if (seen.has(a.id)) return false;
    seen.add(a.id);
    return true;
  });
  const recent = first.slice(-100);
  const target = recent.reduce(
    (r, a) => Math.min(2700, Math.max(500, r + (a.ok ? 50 : -75))),
    1200,
  );
  const rows = clusters.map((c) => {
    const own = recent.filter((a) => a.cluster === c.id);
    const other = recent.filter((a) => a.cluster !== c.id);
    let n = 0,
      sum = 0;
    for (const a of own) {
      const comparable = other.filter(
        (b) => Math.abs(a.rating - b.rating) <= 150,
      );
      if (comparable.length >= 5) {
        n++;
        sum += Number(a.ok) - accuracy(comparable) / 100;
      }
    }
    return { ...c, n, seen: own.length, gap: n >= 5 ? sum / (n + 3) : null };
  });
  // En caso de empate empieza por el perfil con soluciones más cortas.
  rows.sort((a, b) => a.seen - b.seen || a.length - b.length);
  const initial = rows.some((c) => c.seen < 3);
  const weak = rows
    .filter((r) => r.gap !== null && r.gap <= -0.15)
    .sort((a, b) => a.gap! - b.gap!)[0];
  return {
    rows,
    target,
    initial,
    weak,
    focus: initial ? rows[0] : (weak ?? rows[0]),
  };
}
export function recommend(
  data: Catalog,
  h: Attempt[],
  cluster: number | null,
  level: number,
  skip?: string,
) {
  const done = new Set(h.map((a) => a.id));
  const { focus, target } = analysis(data.clusters, h);
  const candidates = data.puzzles.filter(
    (p) =>
      (cluster === null || p.cluster === cluster) &&
      (!level || level === band(p.rating)) &&
      !done.has(p.id) &&
      p.id !== skip,
  );
  const goal = level ? [0, 950, 1400, 1800, 2200][level] : target;
  const cost = (p: Puzzle) =>
    Math.abs(p.rating - goal) + (p.cluster === focus?.id ? 0 : 350);
  return candidates.reduce<Puzzle | undefined>(
    (best, p) => (!best || cost(p) < cost(best) ? p : best),
    undefined,
  );
}
export function validate(p: Puzzle) {
  const game = new Chess(p.fen);
  if (!p.moves.length || p.moves.length % 2 === 0)
    throw Error("Secuencia incompleta");
  for (const move of p.moves) game.move(move);
}
export function step(game: Chess, expected: string, uci: string) {
  const test = new Chess(game.fen());
  try {
    test.move(uci);
  } catch {
    return "illegal";
  }
  if (uci !== expected && !test.isCheckmate()) return "wrong";
  game.move(uci);
  return game.isCheckmate() ? "mate" : "correct";
}
