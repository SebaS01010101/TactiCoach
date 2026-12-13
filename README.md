# TactiCoach

[Entrenar en la web](https://sebas01010101.github.io/TactiCoach/) · [Guía de estudio](docs/guia.md) · [Datos y diccionario](docs/datos.md) · [Integración continua](https://github.com/SebaS01010101/TactiCoach/actions)

**Martin Sanhueza y Sebastian Sandoval** · Ingeniería de Datos, Universidad de La Frontera · 2026

Un porcentaje global de aciertos puede ocultar que un jugador calcula bien los jaques pero pierde material al intercambiar piezas. TactiCoach ayuda a principiantes e intermedios a decidir qué practicar. Agrupa ejercicios de ajedrez por el tablero y las decisiones de la solución, registra intentos y sugiere práctica con dificultad comparable.

## Recorrido de la investigación

| Notebook ejecutado | Pregunta |
|---|---|
| [01 · Exploración](notebooks/01_eda.ipynb) | ¿Qué sesgos introducen los filtros y cómo cambia la dificultad? |
| [02 · Variables](notebooks/02_feature_engineering.ipynb) | ¿Qué conocemos antes de resolver y qué exige conocer la solución? |
| [03 · Experimentos](notebooks/03_clustering_experiments.ipynb) | ¿Qué combinación ofrece separación, estabilidad y utilidad? |
| [04 · Interpretación](notebooks/04_cluster_analysis.ipynb) | ¿Qué distingue los grupos y dónde fallan sus fronteras? |

Esta secuencia contiene los resultados finales. Los demás notebooks corresponden al trabajo exploratorio previo y usan criterios distintos.

## Datos y hallazgos

Usamos la [base oficial de ejercicios de Lichess](https://database.lichess.org/#puzzles), CC0. La descarga documentada del 18 de octubre de 2026 contiene 6.157.341 ejercicios. El procesamiento Zstandard por bloques retiene 1.712.171 con al menos 1.000 intentos, desviación de rating hasta 90 y popularidad desde 80. La muestra aleatoria sin reemplazo de 50.000 (semilla 42) representa ese subconjunto. Su rating medio fue 1.581,66 frente a 1.582,18 entre elegibles y 1.468,88 en la base. El filtro favorece ejercicios conocidos y más difíciles.

- La auditoría global no detectó identificadores repetidos. Faltan 4.932.426 etiquetas de apertura, excluidas del modelo. Las 50.000 líneas muestreadas se pudieron reproducir legalmente.
- Las medianas de rating para una, dos, tres y cuatro jugadas propias fueron 1.252,5, 1.474, 1.655 y 1.867. Hay dispersión dentro de cada longitud.
- De 2.871 ejercicios con atracción, 1.749 también llevan la etiqueta sacrificio. Los temas se superponen.
- Cuando el jugador no atacaba casillas vecinas al rey rival, un 4,4 % de las líneas terminaba en mate. Con cinco o más casillas atacadas, la proporción fue 47,3 %. Es una asociación observacional.

![Distribución de dificultad](reports/eda_dificultad.png)

La FEN original precede al movimiento del rival. Lo aplicamos con python-chess antes de contar piezas, medir balance y movilidad. A estas tres variables agregamos cinco derivadas de la continuación conocida — longitud propia, fracciones de jaques y capturas, ganancia neta y caída máxima de material. Esto permite clasificar un catálogo resuelto. Para una FEN nueva se necesitaría también una línea. Los temas sirven para interpretación externa.

## Selección de modelo

Se cruzaron tres representaciones, inclusión o exclusión del rating, dos algoritmos y k de 3 a 5. Las 36 configuraciones usan las mismas 40.000 filas de ajuste y 10.000 de validación. Se estandariza con el ajuste y se repite con semillas 42, 73 y 101. Para comparar espacios se calcula la silueta común en las mismas 2.000 filas con las ocho variables sin rating. DB y CH se calculan en el espacio propio de cada variante.

Exigimos al menos 5 % por grupo, ARI medio ≥ 0,80, η² medio ≥ 0,10 tanto en posición como en táctica, y η² de rating < 0,40. Así se penalizan grupos diminutos, inestables o limitados a una dimensión del entrenamiento. Entre elegibles se maximiza la silueta común. Estos umbrales definen una preferencia pedagógica y no prueban que un jugador vaya a mejorar.

| Algoritmo y variables | k | Silueta común ↑ | DB ↓ | CH ↑ | ARI ↑ | Elegible |
|---|---:|---:|---:|---:|---:|---|
| **K-Means mixto** | **3** | **0,204** | 1,690 | 2.172 | 0,994 | Sí |
| K-Means mixto con rating | 3 | 0,201 | 1,817 | 1.903 | 0,996 | Sí |
| K-Means mixto | 4 | 0,193 | 1,630 | 1.996 | 0,995 | Sí |
| MiniBatch mixto | 3 | 0,193 | 1,783 | 2.036 | 0,622 | No |
| K-Means posición | 3 | 0,174 | 0,921 | 6.813 | 0,996 | No |
| K-Means táctica | 3 | 0,146 | 1,502 | 2.740 | 0,975 | No |

[36 configuraciones y tiempos](reports/comparison.csv) · [108 ejecuciones](reports/runs.csv) · [Parámetros finales](models/centroids.json) · [Asignaciones y márgenes](reports/assignments.csv)

![Comparación de configuraciones](reports/comparison.png)

K-Means mixto sin rating distingue ambos tipos de características y solo separa el 4,02 % de la varianza del rating en validación. La pequeña ventaja sobre incluir rating favorece el modelo más sencillo. Cuatro grupos mejoran DB, pero pierden silueta común. El ajuste final usa las 50.000 filas y semilla 42.

| Perfil | Ejercicios | Evidencia media | Qué practicar |
|---|---:|---|---|
| Maniobra con pocas piezas | 12.156 (24,31 %) | 12,12 piezas y 15,26 opciones legales | Comparar rutas y respuestas |
| Jaques encadenados | 13.560 (27,12 %) | 95,11 % de jugadas propias con jaque y 73,86 % de líneas con mate | Comprobar escapes y bloqueos |
| Capturas y material | 24.284 (48,57 %) | 70,57 % de capturas y +4,62 de material | Calcular recapturas hasta el final |

![Contraste de perfiles](reports/profiles.png)

La silueta modesta indica solapamiento. Son tendencias, con ejemplos ambiguos en el notebook 04. Hay 15 repeticiones de posición sin relojes y la separación aleatoria no controla partida o fecha. La validación participó en la selección. Queda por medir transferencia a otras versiones y aprendizaje con usuarios reales.

## Aplicación y privacidad

React, TypeScript y chess.js reproducen las líneas de un catálogo de 3.000 ejercicios, 1.000 por grupo, incluidos los cinco más próximos a cada centro. El explorador describe la muestra de 50.000. Precalcular las asignaciones permite publicar gratuitamente en Pages sin enviar partidas ni mantener una API. El navegador guarda los intentos en localStorage. Borrar los datos del sitio elimina el historial. No hay sincronización entre dispositivos ni secretos de configuración.

El recomendador es una regla independiente del clustering. Busca tres primeros intentos por grupo para comenzar, evita ejercicios completados y ajusta el objetivo desde 1.200 puntos (+50 por éxito, −75 en otro caso). Solo resolver sin ayuda ni errores cuenta como acierto. Para sugerir una dificultad relativa exige al menos cinco observaciones comparables con referencias de otros perfiles a ±150 puntos. Ver [fórmula y límites](docs/guia.md).

## Reproducir desde un clon

Requisitos locales para todo el flujo — Git, uv, Python 3.13 y Node 24 con npm. La muestra Parquet y sus variables están incluidas. Ejecutar desde la raíz, sin descargar otra versión de Lichess.

~~~sh
git clone https://github.com/SebaS01010101/TactiCoach.git
cd TactiCoach
uv sync --locked --extra notebooks
uv run --locked --extra notebooks python -m nbconvert --execute --inplace --to notebook --ExecutePreprocessor.timeout=600 notebooks/01_eda.ipynb notebooks/02_feature_engineering.ipynb notebooks/03_clustering_experiments.ipynb notebooks/04_cluster_analysis.ipynb
uv run --locked python -m unittest discover -s tests -v
cd frontend
npm ci
npm test
npm run build
npm run dev
~~~

Para ajustar y exportar sin Jupyter desde la raíz, ejecutar en orden `uv run --locked python -m tacticoach.experiment` y `uv run --locked python -m tacticoach.catalog`. Los tiempos varían y las bibliotecas numéricas pueden producir pequeñas diferencias. Para probar la web pública con Chrome instalado, ejecutar desde frontend `node browser.mjs https://sebas01010101.github.io/TactiCoach/`.

**Actualización opcional de datos.** En otro clon ejecutar `uv run --locked python scripts/prepare_data.py`. Si falta el archivo en data/raw se descargará el vigente, que puede cambiar los resultados. Para reconstruir exactamente la extracción original se necesita el comprimido con el [hash registrado](data/processed/audit.json). El script reemplaza las tablas procesadas. Repetir después la secuencia de análisis y revisar nombres y tamaños de perfiles antes de publicar.
