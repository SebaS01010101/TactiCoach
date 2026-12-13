# Datos de TactiCoach

## Procedencia

- Fuente: [Lichess Open Puzzle Database](https://database.lichess.org/#puzzles),
  licencia CC0.
- Archivo: `lichess_db_puzzle.csv.zst`, versión publicada el 2 oct 2026
  (6.157.341 puzzles), descargada el 18 oct 2026 en `data/raw/` sin
  modificar.
- Los puzzles provienen de posiciones de partidas reales de Lichess. Lichess
  genera la solución con un motor, estima la dificultad con Glicko-2 a partir
  de los intentos de sus usuarios y asigna temas con un etiquetador automático.

## Qué es un registro

Un puzzle táctico. Columnas originales usadas:

| Columna | Descripción |
|---|---|
| `PuzzleId` | identificador; el puzzle se abre en `https://lichess.org/training/<PuzzleId>` |
| `FEN` | posición **antes** de la jugada del rival que provoca el puzzle |
| `Moves` | jugadas en UCI: la primera es del rival; luego alternan jugador y rival |
| `Rating`, `RatingDeviation` | dificultad Glicko-2 y su incertidumbre |
| `Popularity` | valoración de los usuarios (−100 a 100) |
| `NbPlays` | número de intentos |
| `Themes` | temas separados por espacio (p. ej. `fork mateIn2 endgame`) |
| `GameUrl`, `OpeningTags` | partida de origen y apertura (excluidas del ajuste) |

## Filtro y muestra

`scripts/prepare_data.py` conserva los puzzles con:

- `NbPlays >= 1000`: suficientes intentos para que el rating sea fiable;
- `RatingDeviation <= 90`: dificultad estable;
- `Popularity >= 80`: ejercicios bien valorados (los que se mostrarían en la app).

Quedan 1.712.171 puzzles (28 %). El análisis usa una muestra aleatoria de
50.000 (semilla 42). Salidas en `data/processed/`:

- `puzzles_sample.parquet`: columnas originales de la muestra;
- `features.parquet`: variables derivadas (índice `PuzzleId`);
- `population_summary.json`: parámetros, conteos, rating y frecuencia de
  temas de **toda** la base.

## Variables derivadas

Calculadas en `src/tacticoach/features.py` con `python-chess`, desde el punto
de vista de quien resuelve. No usan `Themes`.

**Punto de partida:** la posición tras la jugada del rival. Esa jugada suele
ser una captura que funciona como cebo, por lo que `start_balance` es
negativo en promedio (≈ −2) y `material_gain` mide cuánto se recupera o gana.

Valores de material: peón 1, caballo 3, alfil 3, torre 5, dama 9, rey 0.

| Variable | Tipo | Definición |
|---|---|---|
| `solution_moves` | entero | jugadas propias en la solución |
| `n_pieces` | entero | piezas en el tablero al inicio (incluye reyes) |
| `phase` | real 0–1 | material total / 78 (apertura ≈ 1, final ≈ 0) |
| `start_balance` | entero | material propio − rival al inicio |
| `material_gain` | entero | balance al final − balance al inicio |
| `sacrifice_depth` | entero ≥ 0 | cuánto baja el balance por debajo del inicial durante la solución |
| `frac_checks` | real 0–1 | proporción de jugadas propias que dan jaque |
| `frac_captures` | real 0–1 | proporción de jugadas propias que capturan |
| `has_promotion` | 0/1 | alguna jugada propia corona |
| `ends_in_mate` | 0/1 | la solución termina en jaque mate |
| `first_capture` | 0/1 | la primera jugada propia captura |
| `first_check` | 0/1 | la primera jugada propia da jaque |
| `first_quiet` | 0/1 | la primera jugada propia no captura ni da jaque |
| `first_piece` | categórica | pieza que mueve primero (pawn … king) |
| `mobility` | entero | jugadas legales disponibles al inicio |
| `in_check_start` | 0/1 | el jugador parte en jaque |

## Limitaciones conocidas

- El rating refleja a la población de Lichess, no una dificultad absoluta.
- Los temas los asigna un etiquetador automático: sirven para interpretar los
  grupos, no como verdad de referencia.
- La muestra está sesgada hacia puzzles populares y muy jugados; los grupos
  podrían diferir en el resto de la base.
- Las amenazas se aproximan mediante ataques geométricos, incluso de piezas clavadas. No hay búsqueda de motor para determinar el valor de una combinación.
- En 02 se cuentan por bando los seis tipos de piezas, casillas centrales controladas, vecinos atacados de cada rey, peones adyacentes y piezas atacadas sin defensa. Estos indicadores enriquecen la interpretación. El modelo final usa una selección compacta.
- La suma de material dividida por 78 es una aproximación continua a la fase y puede superar 1 por promociones.

## Alcance de los controles

El CSV incluye también DailyDate, ajena a la pregunta. El lector selecciona diez campos en bloques de 250.000, conserva identificadores y ratings para la auditoría y acumula solo filas elegibles completas. La memoria aún crece con el número de registros. Se detectaron 4.932.426 aperturas ausentes y cero ausencias en los otros nueve campos. No se imputa apertura porque se excluye del ajuste. No hubo identificadores repetidos ni violaciones de los controles básicos de rango y presencia. La validación ajedrecística completa se limita a la muestra. Quince repeticiones de posición sin relojes podrían conectar entrenamiento y validación.

El archivo local se reutilizó según la fecha de descarga registrada por el proyecto. [Auditoría](../data/processed/audit.json) identifica la copia por SHA-256 y registra parámetros y salidas. Las versiones mensuales cambian. En un clon nuevo se puede reproducir directamente con los dos Parquet incluidos. Para actualizar, ejecutar el script en una copia de trabajo independiente. Si falta el comprimido se descarga la versión vigente. El programa verifica la caché por huellas y acepta --force para recalcular. Si cambian los perfiles se requiere revisar los nombres editoriales antes de exportar.
