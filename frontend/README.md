# TactiCoach web

React + TypeScript + Vite, con rutas relativas para servir `dist/` desde GitHub Pages. Desde este directorio, con Node 22.15 o superior, ejecutar `npm ci`, `npm test`, `npm run build` y `npm run preview`. El catálogo estático en `public/catalog.json` contiene las posiciones **después** de la jugada previa y la secuencia UCI desde el turno del jugador. Vitest comprueba todas las líneas con chess.js. En otra terminal ejecutar `node browser.mjs http://localhost:4173/` con Google Chrome instalado. Esta prueba usa contextos limpios, resuelve un ejercicio, pide ayuda, revisa el historial tras recargar y abre un ejemplo del explorador en escritorio y móvil.

## Perfiles y recomendaciones

El modelo agrupa ejercicios fuera del navegador. La web consume las asignaciones, ejemplos y estadísticas agregadas. Las proporciones de jaques y capturas describen las soluciones. Los promedios son de la muestra analizada, que es mayor que el catálogo jugable. El usuario puede elegir libremente un perfil o una franja.

El entrenador registra ejercicio, perfil, rating, fecha, duración y resultado en `localStorage` bajo `tacticoach.attempts.v1`. Se pierde al borrar datos del sitio. No se sincroniza entre dispositivos. La solución está disponible en el cliente porque se trata de autoentrenamiento. Una jugada legal fuera de la línea se puede volver a intentar, pero afecta la precisión. Se aceptan también mates inmediatos alternativos. Una jugada ilegal se bloquea. Omitir, pedir la solución o completar con ayudas no suma aciertos. El tiempo medio incluye los intentos resueltos, con y sin asistencia.

Para reducir el efecto de la memorización se usan los últimos 100 ejercicios distintos según su primer resultado. Se buscan tres por perfil en el diagnóstico, con prioridad a los menos practicados y desempate por solución media más corta. El rating objetivo parte de 1200, suma 50 por acierto y resta 75 por fallo dentro de [500, 2700]. Es una heurística de práctica, no una estimación de Elo.

Al comparar perfiles, cada resultado se centra restando la proporción de aciertos en otros perfiles a ±150 puntos, con al menos cinco referencias. Para un perfil con n ≥ 5 resultados comparables se divide la suma de diferencias por n + 3 para moderar valores extremos. Se prioriza la mayor brecha negativa de al menos 15 puntos porcentuales. Este criterio exploratorio puede reutilizar referencias y no demuestra una debilidad estadísticamente significativa. Sin evidencia se rota por cobertura. Entre ejercicios inéditos que cumplen los filtros se minimiza la distancia al rating objetivo, añadiendo 350 puntos de penalización fuera del perfil preferido. Las franjas manuales usan objetivos 950, 1400, 1800 y 2200. Los umbrales requieren validación con jugadores.

## Referencias de interacción

Se consultaron la navegación de [Lichess](https://lichess.org/training), la sección de [problemas de Chess.com](https://www.chess.com/puzzles) y los [gráficos de barras de Datawrapper](https://www.datawrapper.de/charts/bar-chart). Se separan práctica, exploración y progreso. Las barras se acompañan de valores numéricos. Las piezas son dibujos SVG originales. El tablero admite clic, toque, arrastre y activación por teclado.

