# TactiCoach

Aplicación web que identifica **perfiles de ejercicios tácticos de ajedrez**
mediante clustering, permite resolver puzzles y analiza el rendimiento del
usuario en cada perfil para orientar su entrenamiento.

Proyecto semestral de ICC732-1 Ingeniería de Datos (UFRO, 2026-2) —
técnica: **clustering**. Integrantes: Martin Sanhueza y Sebastián Sandoval.

## Datos

[Lichess Open Puzzle Database](https://database.lichess.org/#puzzles)
(CC0): ~6,2 millones de puzzles con posición (FEN), solución, rating,
popularidad, número de intentos y temas. Procedencia, filtro, diccionario
de variables y limitaciones en [docs/datos.md](docs/datos.md).

## Estado

- [x] Piloto de viabilidad: `notebooks/01_piloto_viabilidad.ipynb`
- [ ] Entrega 1: análisis exploratorio completo
- [ ] Entrega 2: experimento comparativo y aplicación web

## Reproducir

Requiere Python 3.11 o superior.

    python3 -m venv .venv
    source .venv/bin/activate
    pip install -e ".[notebooks]"

    # Descargar la base original (~300 MB, no se versiona)
    mkdir -p data/raw
    curl -L -o data/raw/lichess_db_puzzle.csv.zst \
      https://database.lichess.org/lichess_db_puzzle.csv.zst

    # Filtrar, muestrear y calcular variables (~30 s)
    python scripts/prepare_data.py --sample-size 50000 --seed 42

    # Ejecutar el notebook de principio a fin
    jupyter nbconvert --to notebook --execute --inplace \
      notebooks/01_piloto_viabilidad.ipynb

## Estructura

    docs/                diccionario de datos y decisiones
    data/raw/            base original de Lichess (sin modificar, ignorada)
    data/processed/      muestra, variables y resumen de la población
    notebooks/           análisis y experimentos
    scripts/             preparación de datos
    src/tacticoach/      extracción de variables desde FEN + jugadas
