import { useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Crosshair,
  ChartNoAxesCombined,
  Layers3,
  CircleHelp,
  X,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import {
  analysis,
  readHistory,
  saveHistory,
  accuracy,
  clock,
  levels,
  recommend,
  validate,
  type Catalog,
  type Puzzle,
  type Attempt,
} from "./coach";
import { Trainer } from "./Trainer";
import { Piece } from "./Piece";
import "@fontsource-variable/plus-jakarta-sans";
import "./styles.css";

const fmt = (n: number) =>
  n.toLocaleString("es-CL", { maximumFractionDigits: 1 });
function App({ data }: { data: Catalog }) {
  const { clusters } = data;
  const [page, tab] = useState(0);
  const [warn, warning] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const [cluster, group] = useState<number | null>(null);
  const [level, setLevel] = useState(0);
  const [history, update] = useState<Attempt[]>(() => {
    try {
      return readHistory(localStorage);
    } catch {
      warning("No se pudo leer el historial. El progreso quedará en memoria.");
      return [];
    }
  });
  const [puzzle, load] = useState(() => recommend(data, history, null, 0));
  const [selected, highlight] = useState(clusters[0]);
  const [limit, expand] = useState(15);
  const { weak, focus, initial, target, rows } = analysis(clusters, history);
  function save(a: Attempt) {
    const list = [...history, a];
    update(list);
    if (!warn)
      try {
        saveHistory(localStorage, list);
      } catch {
        warning(
          "No se pudo guardar en este navegador. El progreso quedará en memoria.",
        );
      }
  }
  function open(p: Puzzle | undefined, c: number | null = null, l = 0) {
    group(c);
    setLevel(l);
    load(p);
    tab(0);
    window.scrollTo(0, 0);
  }
  function filter(c: number | null, l: number) {
    open(recommend(data, history, c, l), c, l);
  }
  const total = clusters.reduce((n, c) => n + c.count, 0);
  const name = (id: number) => clusters.find((c) => c.id === id)?.name;
  const batches = Array.from(
    { length: Math.ceil(history.length / 5) },
    (_, i) => history.slice(i * 5, i * 5 + 5),
  );
  return (
    <>
      <header>
        <div className="shell">
          <strong>
            <i>
              <Piece type="n" color="w" />
            </i>
            Tacti<span>Coach</span>
          </strong>
          <nav>
            {[Crosshair, Layers3, ChartNoAxesCombined].map((Icon, i) => (
              <button
                key={i}
                aria-current={i === page ? "page" : undefined}
                onClick={() => tab(i)}
              >
                <Icon />
                {["Entrenar", "Perfiles", "Progreso"][i]}
              </button>
            ))}
          </nav>
          <button className="help" onClick={() => dialog.current?.showModal()}>
            <CircleHelp />
            Ayuda
          </button>
        </div>
      </header>
      <dialog ref={dialog}>
        <button
          className="close"
          aria-label="Cerrar"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        <h2>Cómo entrenar</h2>
        <p>
          La posición ya incluye la última jugada rival. Pulsa origen y destino
          o arrastra tu pieza. El rival responde automáticamente. Validamos la
          línea de Lichess y mates alternativos inmediatos.
        </p>
        <p>
          Un acierto exige resolver sin errores legales ni pistas. Ver la
          solución y saltar cuentan como intentos fallidos. Cambiar los filtros
          reinicia el tablero sin registrar el ejercicio pendiente.
        </p>
        <p>
          Los perfiles provienen del clustering. Una regla independiente alterna
          perfiles para el diagnóstico y adapta el rating desde 1200 (+50 por
          acierto, −75 por fallo). Prioriza perfiles con dificultades y excluye
          intentos anteriores, salvo que elijas repetir.
        </p>
        <p>
          Se usan hasta 100 ejercicios distintos, con su primer resultado.
          Comparamos cada uno con al menos cinco de otros perfiles a ±150
          puntos. Una brecha de 15 puntos porcentuales tras suavizar con tres
          empates y al menos cinco comparaciones sugiere una posible dificultad.
          Es una señal orientativa.
        </p>
        <p>
          El historial solo se guarda en este navegador. El cronómetro sigue al
          cambiar de pestaña.
        </p>
      </dialog>
      <main className="shell">
        {warn && <p role="alert">{warn}</p>}
        <div hidden={page !== 0}>
          <div className="heading">
            <h1>Entrenamiento</h1>
            <div className="filters">
              <label>
                Perfil
                <select
                  value={cluster ?? ""}
                  onChange={(e) =>
                    filter(
                      e.target.value === "" ? null : Number(e.target.value),
                      level,
                    )
                  }
                >
                  <option value="">Personalizado</option>
                  {clusters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Dificultad
                <select
                  value={level}
                  onChange={(e) => filter(cluster, Number(e.target.value))}
                >
                  {levels.map((l, i) => (
                    <option key={l} value={i}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          {puzzle ? (
            <Trainer
              key={puzzle.id + "-" + cluster + "-" + level}
              p={puzzle}
              c={clusters.find((c) => c.id === puzzle.cluster)!}
              save={save}
              next={(a) =>
                open(
                  recommend(
                    data,
                    a ? [...history, a] : history,
                    cluster,
                    level,
                    puzzle.id,
                  ),
                  cluster,
                  level,
                )
              }
            />
          ) : (
            <section>
              <h2>Sin ejercicios nuevos para esta selección</h2>
              <p>Prueba otros filtros o repite un ejemplo desde Perfiles.</p>
              <button className="primary" onClick={() => tab(1)}>
                Explorar perfiles
              </button>
            </section>
          )}
          {cluster === null && (
            <p className="note">
              <Sparkles />
              {initial
                ? "Diagnóstico inicial · Buscamos tres intentos por perfil."
                : "Recomendación · " + focus.name}{" "}
              {level === 0 && "Objetivo de rating " + target + "."}
            </p>
          )}
        </div>
        {page === 0 ? null : page === 1 ? (
          <>
            <h1>Perfiles tácticos</h1>
            <p>
              El modelo agrupó {fmt(total)} ejercicios por similitud. Los
              límites son aproximados. Selecciona un perfil para ver ejemplos.
            </p>
            <section>
              <h2>Distribución de ejercicios</h2>
              {clusters.map((c) => (
                <button
                  key={c.id}
                  className="bar"
                  aria-pressed={selected === c}
                  onClick={() => highlight(c)}
                >
                  <b>{c.name}</b>
                  <meter min={0} max={total} value={c.count} />
                  <span>
                    {fmt(c.count)} · {fmt((c.count * 100) / total)} %
                  </span>
                </button>
              ))}
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Promedios</th>
                      <th>Rating</th>
                      <th>Piezas</th>
                      <th>Jugadas propias</th>
                      <th>Jaques</th>
                      <th>Capturas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {clusters.map((c) => (
                      <tr key={c.id}>
                        <td>{c.name}</td>
                        <td>{fmt(c.rating)}</td>
                        <td>{fmt(c.pieces)}</td>
                        <td>{fmt(c.length)}</td>
                        <td>{fmt(100 * c.checks)} %</td>
                        <td>{fmt(100 * c.captures)} %</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            <section>
              <h2>{selected.name}</h2>
              <p>{selected.description}</p>
              <button
                className="primary"
                onClick={() => filter(selected.id, 0)}
              >
                Entrenar perfil <ArrowRight />
              </button>
              <h3>Ejercicios representativos</h3>
              <div className="examples">
                {data.puzzles
                  .filter((p) => p.cluster === selected.id && p.representative)
                  .slice(0, 5)
                  .map((p) => (
                    <button key={p.id} onClick={() => open(p, p.cluster)}>
                      #{p.id} · {p.rating} <ArrowRight />
                    </button>
                  ))}
              </div>
            </section>
          </>
        ) : (
          <>
            <h1>Mi progreso</h1>
            <p>
              Datos de este navegador · Los aciertos excluyen ayudas, errores y
              omisiones.
            </p>
            <section>
              <h2>
                {initial
                  ? "Diagnóstico inicial"
                  : weak
                    ? "Posible dificultad en " + weak.name
                    : "Práctica equilibrada"}
              </h2>
              <p>
                {initial
                  ? "Completa tres ejercicios distintos por perfil para empezar a comparar."
                  : weak
                    ? "Menos aciertos que en otros perfiles a dificultad similar."
                    : "Aún no se detecta una diferencia suficiente entre perfiles comparables."}
              </p>
              <button className="primary" onClick={() => filter(null, 0)}>
                Practicar · {focus.name}
                <ArrowRight />
              </button>
            </section>
            {!!history.length && (
              <>
                <section>
                  <h2>
                    {history.length} intentos · {accuracy(history)} % de
                    aciertos
                  </h2>
                  <p>
                    Tiempo medio de resolución{" "}
                    {!history.some((a) => a.outcome.startsWith("Resuelto"))
                      ? "Sin resoluciones"
                      : clock(
                          Math.round(
                            history
                              .filter((a) => a.outcome.startsWith("Resuelto"))
                              .reduce((s, a) => s + a.seconds, 0) /
                              (history.filter((a) =>
                                a.outcome.startsWith("Resuelto"),
                              ).length || 1),
                          ),
                        )}
                  </p>
                  {rows.map((r) => {
                    const list = history.filter((a) => a.cluster === r.id);
                    return (
                      <div key={r.id} className="bar">
                        <b>{r.name}</b>
                        <meter min="0" max="100" value={accuracy(list)} />
                        <span>
                          {list.length
                            ? accuracy(list) +
                              " % · " +
                              list.length +
                              " intentos"
                            : "Sin intentos"}
                        </span>
                      </div>
                    );
                  })}
                  <h3>Evolución · últimos bloques de 5 intentos</h3>
                  {batches.slice(-6).map((list, i) => {
                    const start = Math.max(batches.length - 6, 0) * 5 + i * 5;
                    return (
                      <div className="bar" key={i}>
                        <b>
                          Intentos {start + 1}–{start + list.length}
                        </b>
                        <meter max="100" value={accuracy(list)} />
                        <span>{accuracy(list)} %</span>
                      </div>
                    );
                  })}
                </section>
                <section>
                  <h2>Historial</h2>
                  <div className="scroll">
                    <table>
                      <thead>
                        <tr>
                          {[
                            "Fecha",
                            "Ejercicio",
                            "Perfil",
                            "Rating",
                            "Tiempo",
                            "Resultado",
                          ].map((s) => (
                            <th key={s}>{s}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {history
                          .slice(-limit)
                          .reverse()
                          .map((a, i) => (
                            <tr key={i}>
                              <td>
                                {new Date(a.date).toLocaleDateString("es-CL")}
                              </td>
                              <td>#{a.id}</td>
                              <td>{name(a.cluster)}</td>
                              <td>{a.rating}</td>
                              <td>{clock(a.seconds)}</td>
                              <td>{a.outcome}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                  {limit < history.length && (
                    <button onClick={() => expand(limit + 15)}>
                      Mostrar más
                    </button>
                  )}
                </section>
              </>
            )}
          </>
        )}
      </main>
    </>
  );
}
const root = createRoot(document.getElementById("root")!);
fetch("./catalog.json")
  .then((r) => r.json())
  .then((data: Catalog) => {
    if (!data.clusters.length || !data.puzzles.length) throw Error();
    for (const c of data.clusters) {
      const p = data.puzzles.find((p) => p.cluster === c.id);
      if (!p) throw Error();
      validate(p);
    }
    root.render(<App data={data} />);
  })
  .catch(() =>
    root.render(
      <main>
        <h1>No se pudo cargar el catálogo</h1>
        <button onClick={() => location.reload()}>Reintentar</button>
      </main>,
    ),
  );
