import { useState, useEffect, useRef } from "react";
import { Chess, type Square } from "chess.js";
import {
  Lightbulb,
  ArrowRight,
  Eye,
  Timer,
  ChartNoAxesColumn,
  Repeat2,
  ExternalLink,
  CheckCircle2,
  Scan,
  ArrowLeft,
} from "lucide-react";
import { Piece } from "./Piece";
import { clock, step, type Attempt, type Puzzle, type Cluster } from "./coach";

const names = {
  n: "caballo",
  p: "peón",
  q: "dama",
  k: "rey",
  b: "alfil",
  r: "torre",
};
export function Trainer({
  p,
  c,
  save,
  next,
}: {
  p: Puzzle;
  c: Cluster;
  save: (a: Attempt) => void;
  next: (a?: Attempt) => void;
}) {
  const [game] = useState(() => new Chess(p.fen));
  const [flip, setFlip] = useState(game.turn() === "b");
  const [selected, select] = useState<Square>();
  const [index, setIndex] = useState(0);
  const [message, tell] = useState("");
  const [hint, setHint] = useState(0);
  const [promotion, promote] = useState("");
  const [end, finish] = useState("");
  const [seconds, tick] = useState(0);
  const [review, show] = useState(0);
  const start = useRef(Date.now());
  const assisted = useRef(false);
  const failed = useRef(false);
  const expected = p.moves[index];
  const waiting = !end && index % 2 === 1;
  const elapsed = () => Math.round((Date.now() - start.current) / 1000);
  useEffect(() => {
    if (end) return;
    const id = setInterval(() => tick(elapsed()), 500);
    return () => clearInterval(id);
  }, [end]);
  useEffect(() => {
    if (!waiting) return;
    const id = setTimeout(() => {
      game.move(expected);
      setIndex(index + 1);
      tell("Bien. Busca la continuación.");
    }, 520);
    return () => clearTimeout(id);
  }, [waiting, index, game, expected]);
  function record(outcome: string) {
    const seconds = elapsed();
    finish(outcome);
    tick(seconds);
    select(undefined);
    promote("");
    tell("");
    setHint(0);
    const attempt = {
      id: p.id,
      cluster: p.cluster,
      rating: p.rating,
      seconds,
      ok: outcome === "Resuelto",
      outcome,
      date: Date.now(),
    };
    save(attempt);
    return attempt;
  }
  function play(uci: string) {
    if (end || waiting) return;
    const result = step(game, expected, uci);
    select(undefined);
    promote("");
    if (result === "illegal") {
      tell("Movimiento ilegal. Prueba otra casilla.");
      return;
    }
    if (result === "wrong") {
      failed.current = true;
      tell(
        "Es legal, pero hay otra jugada en la solución. Inténtalo de nuevo.",
      );
      return;
    }
    setHint(0);
    if (index + 1 === p.moves.length || result === "mate") {
      record(
        failed.current
          ? "Resuelto tras errores"
          : assisted.current
            ? "Resuelto con ayuda"
            : "Resuelto",
      );
      return;
    }
    setIndex(index + 1);
    tell("¡Bien! Responde el rival…");
  }
  function choose(s: Square, from = selected) {
    if (end || waiting || promotion) return;
    if (game.get(s)?.color === game.turn()) {
      select(s === from ? undefined : s);
      return;
    }
    if (!from) {
      tell("Selecciona una pieza de tu color.");
      return;
    }
    if (
      game
        .moves({ square: from, verbose: true })
        .some((m) => m.to === s && m.promotion)
    )
      promote(from + s);
    else play(from + s);
  }
  const board = end === "Solución vista" ? new Chess(p.fen) : game;
  if (board !== game) p.moves.slice(0, review).forEach((m) => board.move(m));
  const moves = board.history({ verbose: true });
  const last = moves.at(-1);
  const squares = board.board().flat();
  if (flip) squares.reverse();
  const targets = selected
    ? game.moves({ square: selected, verbose: true }).map((m) => m.to)
    : [];
  const side = p.fen.split(" ")[1] === "w" ? "blancas" : "negras";
  return (
    <div className="arena">
      <div className="boardWrap">
        <div className="board" aria-label="Tablero de ajedrez">
          {squares.map((piece, i) => {
            const pos = flip ? 63 - i : i;
            const sq = ("abcdefgh"[pos % 8] +
              (8 - Math.floor(pos / 8))) as Square;
            const marked =
              sq === selected ||
              (hint > 0 && sq === expected?.slice(0, 2)) ||
              (hint > 1 && sq === expected?.slice(2));
            return (
              <button
                key={sq}
                aria-label={
                  sq +
                  (piece
                    ? " " +
                      names[piece.type] +
                      (piece.color === "b" ? " de negras" : " de blancas")
                    : "")
                }
                className={[
                  (i + Math.floor(i / 8)) % 2 ? "dark" : "light",
                  marked
                    ? "marked"
                    : sq === last?.to || sq === last?.from
                      ? "last"
                      : "",
                  targets.includes(sq) ? (piece ? "capture" : "dot") : "",
                ].join(" ")}
                onClick={() => choose(sq)}
                draggable={!!piece && piece.color === game.turn()}
                onDragStart={(e) => {
                  e.dataTransfer.setData("text/plain", sq);
                  select(sq);
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  choose(sq, selected);
                }}
              >
                {i % 8 === 0 && <span className="rank">{sq[1]}</span>}
                {i >= 56 && <span className="file">{sq[0]}</span>}
                {piece && <Piece {...piece} />}
              </button>
            );
          })}
        </div>
        {promotion && (
          <div className="promotion">
            Promociona a{" "}
            {(["q", "r", "b", "n"] as const).map((t) => (
              <button key={t} onClick={() => play(promotion + t)}>
                {names[t]}
              </button>
            ))}
            <button onClick={() => promote("")}>Cancelar</button>
          </div>
        )}
        <div className="between caption">
          <a
            href={"https://lichess.org/training/" + p.id}
            target="_blank"
            rel="noreferrer"
          >
            Lichess · #{p.id} <ExternalLink size={14} />
          </a>
          <button onClick={() => setFlip(!flip)}>
            <Repeat2 size={17} /> Girar tablero
          </button>
        </div>
      </div>
      <aside>
        <div className="mainPanel">
          <div className="between">
            <span>
              <ChartNoAxesColumn size={17} /> Rating <b>{p.rating}</b>
            </span>
            <span>
              <Timer size={17} />
              {clock(seconds)}
            </span>
          </div>
          <h2>
            {end ? <CheckCircle2 /> : <i className={side} />}{" "}
            {end || "Juegan " + side}
          </h2>
          <p role="status">
            {end
              ? end === "Solución vista"
                ? "Recorre la línea de Lichess paso a paso."
                : end === "Resuelto"
                  ? "¡Excelente! Completaste la línea sin ayuda."
                  : "Completaste la línea. Practica otra posición para afianzarla."
              : message || "Encuentra la mejor jugada para las " + side + "."}
          </p>
          <div className="line">
            {moves.length ? (
              moves.map((m, i) => <span key={i}>{m.san}</span>)
            ) : (
              <em>Los movimientos aparecerán aquí</em>
            )}
          </div>
          {end === "Solución vista" ? (
            <div className="pair">
              <button disabled={!review} onClick={() => show(review - 1)}>
                <ArrowLeft />
                Atrás
              </button>
              <button
                disabled={review >= p.moves.length}
                onClick={() => show(review + 1)}
              >
                Avanzar
                <ArrowRight />
              </button>
            </div>
          ) : (
            !end && (
              <div className="pair">
                <button
                  disabled={waiting || hint >= 2}
                  onClick={() => {
                    assisted.current = true;
                    setHint(hint + 1);
                    tell(
                      hint
                        ? "Juega de " +
                            expected.slice(0, 2) +
                            " a " +
                            expected.slice(2, 4) +
                            "."
                        : "Mueve la pieza de " + expected.slice(0, 2) + ".",
                    );
                  }}
                >
                  <Lightbulb />
                  {hint ? "Destino" : "Pista"}
                </button>
                <button
                  disabled={waiting}
                  onClick={() => {
                    show(index + 1);
                    record("Solución vista");
                  }}
                >
                  <Eye />
                  Ver solución
                </button>
              </div>
            )
          )}
          <button
            className="primary wide"
            disabled={waiting}
            onClick={() => {
              next(end ? undefined : record("Omitido"));
            }}
          >
            {end ? "Siguiente ejercicio" : "Saltar ejercicio"}
            <ArrowRight />
          </button>
        </div>
        <div className="profile">
          <small>
            <Scan /> PERFIL TÁCTICO
          </small>
          <h3>{c.name}</h3>
          <p>{c.description}</p>
        </div>
      </aside>
    </div>
  );
}
