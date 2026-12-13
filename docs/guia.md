# Guía de estudio para Martin y Sebastian

## ¿Qué pregunta responde el modelo?

La unidad es un ejercicio. Queremos agrupar problemas que se parecen en el tablero y en las decisiones que exige su línea principal. Entrenar una persona requiere después observar sus intentos. Con solo los datos de Lichess podemos caracterizar los ejercicios, pero no inferir las debilidades de un jugador concreto.

## Reconstruir una fila

1. Buscar un identificador en el Parquet y abrir su FEN con python-chess. Reproducir el primer UCI del rival. Quien queda al turno es quien resuelve. Medir ahora las piezas, el balance y las alternativas legales.
2. En una secuencia de seis medias jugadas del CSV quedan cinco después del movimiento inicial. Tres corresponden al estudiante. Si dos dan jaque, la fracción de jaques es 2/3. Un jaque con captura cuenta en ambas proporciones.
3. Si el balance pasa de −2 a −5 y acaba en +1, la caída máxima es 3 y la ganancia neta es 3. Son magnitudes diferentes aunque coincidan en este ejemplo didáctico. La caída no prueba intención de sacrificio.
4. Restar la media de cada variable y dividir por su desviación típica. Buscar el centro más cercano por distancia euclídea. Se pueden inspeccionar los parámetros finales en [centroids.json](../models/centroids.json). Para recuperar un centro en unidades humanas, multiplicar por la escala y sumar la media.
5. Comparar las dos distancias menores. Un margen pequeño indica que cambiar poco la posición en el espacio de variables podría alterar la asignación. El margen no es una probabilidad.

## ¿Por qué esos algoritmos?

K-Means alterna asignación al centro más próximo y actualización por medias para reducir la suma de distancias cuadradas internas. Es sensible a escalas, extremos e inicialización y favorece regiones compactas. MiniBatch actualiza con lotes pequeños y ahorra cómputo a cambio de aproximación. Ambos pueden asignar ejercicios nuevos con la misma transformación. Ward jerárquico requiere considerar muchas distancias y carece de una regla nativa equivalente de predicción. DBSCAN podría detectar ruido y formas no convexas, pero requiere definir densidad local y una política para ejercicios nuevos y puntos sin grupo. Son líneas futuras, sin resultados medidos aquí.

## ¿Cómo defender la elección?

- Para una observación, a es la distancia media al propio grupo y b la menor distancia media a otro grupo. La silueta (b−a)/max(a,b) se aproxima a 1 en grupos bien separados. Cerca de cero hay solapamiento. Para comparar representaciones se miden las mismas filas en un espacio común. Una silueta interna de 0,401 en tres variables posicionales baja a 0,174 al medir esa partición con las ocho variables.
- Davies–Bouldin promedia la peor razón entre dispersión intragrupo y separación de centros. Menor es mejor. Calinski–Harabasz compara dispersión entre grupos y dentro de ellos ajustando por grados de libertad. Mayor es mejor. Interpretarlos dentro de la misma geometría.
- El índice Rand ajustado compara pares de asignaciones descontando coincidencias esperadas al azar. Permutar nombres no afecta el resultado. ARI de 0,994 al cambiar la semilla y silueta de 0,204 son compatibles. Se puede repetir una partición aunque sus fronteras sean difusas.
- La razón η² es la varianza de las medias de grupo ponderadas por tamaño dividida por la varianza total. Se usa como indicador de diferenciación. Los umbrales son decisiones de diseño. El rating explica dificultad percibida y podría absorber variación sin aportar información sobre cómo practicar.
- La validación se usó para elegir configuración. No es una estimación independiente posterior a la selección. Variar semillas mide inicialización, no estabilidad ante meses nuevos. Repetir con cortes temporales o por partida permitiría medir transferencia.

## ¿Cómo se conecta al entrenamiento?

En el explorador, comparar un ejemplo central de cada grupo con un caso fronterizo del cuarto notebook. Antes de jugar, formular una pregunta según el perfil. Con pocas piezas, ¿qué rutas quedan disponibles? En jaques, ¿qué escapes conserva el rey? En capturas, ¿quién recaptura al final? Las etiquetas resumen tendencias y no garantizan la respuesta.

El recomendador compara primeros intentos en ejercicios diferentes. Revisa hasta los últimos 100 y busca ejercicios de otros grupos a ±150 puntos de rating. Cada comparación necesita cinco referencias y la estimación necesita cinco comparaciones. Suma las diferencias entre éxito individual y tasa de referencia y divide por n+3 para moderar muestras pequeñas. Una brecha de −0,15 o menor sugiere práctica adicional. Los controles se pueden reutilizar, por lo que no equivalen a observaciones independientes. No hay prueba de significación ni validación pedagógica. Para evaluar aprendizaje haría falta medir progreso con ejercicios inéditos y contrastar con una práctica de referencia.

## Lecturas

- Tan, Steinbach, Karpatne y Kumar, [Introduction to Data Mining, segunda edición](https://www-users.cse.umn.edu/~kumar001/dmbook/index.php). Revisar datos, medidas de proximidad y análisis de grupos.
- Matt Harrison, [Effective Pandas](https://store.metasnake.com/). Lectura complementaria sobre procesamiento tabular. El libro comercial no se incluye.
- [Base abierta de Lichess](https://database.lichess.org/#puzzles). Comprobar el significado del primer movimiento y la codificación de los registros.
