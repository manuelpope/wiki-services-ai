# Wiki: Arquitectura de Microservicios

Wiki interactiva para entrenarse en arquitectura de microservicios, patrones y
buenas prácticas. Documento autocontenido: funciona sin conexión, sin CDN y
sin dependencias externas.

## Cómo abrirla

```bash
open index.html
```

## Estructura

```
wiki-microservicios/
├── index.html              # contenido + markup
├── assets/
│   ├── styles.css          # paleta, layout, animaciones CSS, motor 3D
│   ├── app.js              # tema, scroll-spy, exploradores, simuladores
│   ├── lab3d.js            # motor CSS 3D, laboratorio de fallos, tarjetas, retos
│   ├── favicon.svg         # icono del sitio
│   └── og-image.png        # tarjeta para compartir (1200x630)
├── verify-wiki-split.py    # verificador (30 checks)
├── set-domain.py           # cambia el dominio público en las etiquetas
├── render.yaml             # blueprint de Render (Static Site)
├── robots.txt              # directivas para buscadores
├── sitemap.xml             # mapa del sitio
├── .github/workflows/      # CI: ejecuta el verificador en cada push
└── README.md
```

Rutas **relativas** a propósito: la carpeta se puede mover, comprimir o subir a
un hosting estático sin tocar nada.

## Contenido

33 secciones · 70 diagramas SVG animados · 3 escenas 3D · 12 exploradores · 36 iconos.

| # | Sección | Qué trae |
|---|---------|----------|
| 1 | Panorama y anti-monolito | Qué resuelve un microservicio, cuándo no hacerlo, 3 umbrales de decisión |
| 2 | Anatomía de un microservicio | Explorador clicable de las 6 piezas + **vista 3D explosionada** de las capas |
| 3 | Límites y contratos | Contexto delimitado vs. módulo genérico vs. capa técnica; versionado de contratos |
| 4 | Comunicación sync y async | Latencia y disponibilidad comparadas; cuándo usar cada una |
| 5 | Saga y procesos | Coreografada vs. orquestada; tabla de compensaciones + **torre 3D de compensaciones** |
| 6 | CQRS y Event Sourcing | Simple vs. completa; proyección y replay |
| 7 | Datos y consistencias | CAP con las palabras correctas; patrón Outbox paso a paso |
| 8 | Resiliencia | Simulador 2D de cascadas + **laboratorio 3D de fallos** con 8 escenarios reales |
| 9 | Observabilidad | Logs, métricas, trazas; propagación de trace_id; RED |
| 10 | Despliegue y CI/CD | Pipeline por servicio; expand / migrate / contract |
| 11 | Seguridad | Perímetro por servicio, mTLS, secretos, mínimo privilegio |
| 12 | Antipatrones | 6 antipatrones con su solución; la prueba de las tres preguntas |
| 13 | Ruta de aprendizaje | Plan de 9 semanas, libros, checklist de autoevaluación |
| 14 | Glosario | 27 términos con definición precisa |
| 15 | Catálogo de patrones | Los 10 patrones con anatomía completa (problema → fuerzas → solución), tablero con "cuándo no usarlo", **tarjetas que giran** con el error real de cada patrón, orden de apilado y patrones de Kubernetes |
| 16 | Preguntas de diseño en entrevistas | 30 preguntas de system design filtrables, con respuesta modelo, señales de respuesta correcta y red flags; rúbrica de 4 niveles y autoevaluación de 12 dominios |
| 17 | Catálogo de fallos en producción | 18 fallos con el log literal, la métrica que los delata, el patrón que los arregla y el antipatrón que los provoca |
| 18 | Retos: predice qué pasa | 14 escenarios con tres opciones, veredicto y explicación enlazada al patrón |
| 19 | Ejercicios guiados | 6 prácticas reproducibles en local: cascada, doble cobro, hueco del outbox, partición atascada, contrato roto y la métrica que faltaba |
| 20 | Agentes como servicios: A2A | Por qué un endpoint que devuelve texto no es un contrato; JSON-RPC 2.0, agent cards, ciclo de vida de la task, push notifications; A2A vs MCP; qué no resuelve A2A |
| 21 | Discovery de agentes | Registro central vs. descubrimiento pasivo vs. gossip; agent card como pista y no como contrato; TTL, jitter y caché negativa; descubrimiento envenenado |
| 22 | Tooling: el contrato de las herramientas | Nombre, descripción y JSON Schema como API pública; degradación de precisión con muchas tools; errores como contrato; validación y mínimo privilegio |
| 23 | Roundtrip: el bucle multi-vuelta | Anatomía de un turno en tokens; crecimiento del contexto; paralelo vs. secuencial; condiciones de terminación y presupuesto; **simulador de coste de sesión** |
| 24 | LLM Proxy: el gateway de los modelos | Las 8 responsabilidades del proxy; routing por modelo y cascada; caché exacta y semántica; retry vs. failover; cuotas y guardarraíles |
| 25 | Type-safe AI | JSON Schema como contrato; validación en runtime; uniones discriminadas; generación de tipos; qué garantiza cada capa y qué no |
| 26 | Self-correctness | Autocrítica, verificación externa y reparación en bucle; taxonomía de errores del agente; cuándo NO autocorregir; human-in-the-loop |
| 27 | Optimización de tokens | Las nueve palancas por impacto; prompt caching, compactación, enrutado por modelo; **calculadora de coste por estrategia** |
| 28 | Kafka vs RabbitMQ | Log distribuido frente a cola con enrutado, tabla de 20 dimensiones, consumer groups y rebalanceo, cuándo usar cada uno y cuándo ninguno |
| 29 | Idempotencia | Las tres garantías de entrega, idempotencia en productor/broker/consumidor, patrón Inbox frente a Outbox, idempotencia en HTTP y catálogo de duplicados |
| 30 | Commit en dos fases | 2PC con coordinador y participantes, el bloqueo, XA y qué motores lo soportan, y las alternativas (TCC, Saga, Outbox, coreografía) |
| 31 | Load balancer y gateway | L4 frente a L7, algoritmos de reparto, health checks y draining, API gateway, service mesh, rate limiting y las capas del borde |
| 32 | Consistencia lineal y quorum | PACELC, la aritmética R+W>N, lecturas obsoletas y read repair, elección de líder, split brain y fencing tokens, réplicas y RPO/RTO |
| 33 | Particionado de datos | Motivos reales para particionar, hash frente a rangos, claves calientes y sus estrategias, rebalanceo sin downtime y scatter-gather |

## Despliegue

La wiki es estática y autocontenida: no hay backend, ni build, ni variables de
entorno. Sirve en cualquier hosting estático.

### Render (Static Site)

1. Sube el proyecto a un repositorio de GitHub (o GitLab/Bitbucket).
2. En Render: **New → Static Site**, conecta el repositorio y deja:
   - **Build Command**: `node --check assets/app.js && node --check assets/lab3d.js`
     (no hay compilación real; sólo evita publicar JS roto)
   - **Publish Path**: `./`
3. Ojo con el nombre: `render.yaml` usa `runtime: static` y `staticPublishPath`.
   Si Render lo rechaza, créalo a mano en el panel y rellena esos dos campos.

El blueprint completo está en `render.yaml`:

```yaml
services:
  - type: web
    name: wiki-services-ai
    runtime: static
    buildCommand: node --check assets/app.js && node --check assets/lab3d.js
    staticPublishPath: ./
```

### Lo que hay que cambiar al publicar

| Qué | Dónde | Por qué |
|-----|-------|---------|
| Dominio | `index.html`, `robots.txt` y `sitemap.xml` | La URL por defecto de Render es `wiki-services-ai.onrender.com` (sale del nombre del servicio en `render.yaml`); con dominio propio hay que sustituirla |
| Imagen de portada | `assets/og-image.png` | Se regenera cuando cambia el titular; el SVG de origen queda en `assets/og-image.svg` |

Para cambiar el dominio hay un script, que además actualiza las etiquetas de
publicación de una sola vez:

```bash
python3 set-domain.py https://mi-dominio.com
```

Detecta el host que usa ahora la wiki y lo sustituye en el `canonical`, las
metas `og:url`, `og:image` y `twitter:image`, el `Sitemap:` de `robots.txt` y
el `<loc>` de `sitemap.xml`. No toca las URLs de ejemplo que hay dentro del
contenido. El CI falla si se queda más de un dominio en esas etiquetas.

### Lo que NO hace falta

- **No** hay `404.html`: la wiki es una única página y todo el enrutado va por
  anclas (`#s20`), que el servidor nunca ve.
- **No** hay cabeceras de caché personalizadas: Render sirve el estático con su
  propia política y los `assets/` no cambian entre despliegues sin versionar.
- **No** hay paso de build real: no hay bundler, ni npm, ni framework.

## Estilo de las secciones de arquitectura avanzada (28-33)

- **Cinco figuras por sección**: cada una explica algo que el texto no deja claro a
  simple vista (una secuencia, una comparación lado a lado o un estado antes/después).
- **Negrita contenida**: la prosa no la lleva. Sólo se usa en la primera columna de las
  tablas (el término), en los títulos de los callouts y en las etiquetas de las figuras.
  El énfasis se consigue con la estructura, no pintando media página.

## Paleta de los diagramas

Cada actor tiene un color saturado (para bordes y trazos) y un tinte suave (para el
relleno de las cajas). Los tintes son variables CSS (`--soft-client`, `--soft-service`,
`--soft-danger`…) con su propia versión para el tema oscuro, de modo que el texto
dentro de las cajas mantiene el contraste en los dos temas.

## Tipografía

El texto está optimizado para lectura larga, no para que quepa más en pantalla:

- **Cuerpo de 16 px** con interlineado 1,7.
- **Medida de ~78 caracteres** por línea: la prosa no se estira de lado a lado en
  pantallas anchas, que es lo que hace que el ojo pierda el principio de la línea.
- **Contraste por encima de AA**: los grises (`--muted`, `--muted-2`) se oscurecieron
  hasta 4,5:1 en tema claro y 5:1 en el oscuro.
- Las cadenas largas (URLs, comandos, JSON) **parten donde haga falta** en lugar de
  desbordar la caja.

## Interacciones

**Botones de diagrama** — cada figura conmutada cambia de estado en vivo:
- Fig. 1: monolito → extracción → microservicios
- Fig. 3: buen límite / módulo genérico / capa técnica
- Fig. 5: síncrona vs. asíncrona (latencia y disponibilidad)
- Fig. 6: saga coreografada vs. orquestada
- Fig. 7: CQRS simple vs. completa
- Fig. 9: CAP con y sin partición de red

**Exploradores** (5 + 3 escenas 3D):
- Anatomía del microservicio — clic en cada pieza
- Compatibilidad de contratos — 5 tipos de cambio
- Simulador de cascadas — latencia, tasa de error y protecciones
- Exploradores de comparación con explicación que cambia bajo el diagrama
- Catálogo de patrones — selector con explicación problema → fuerzas → solución

**Motor 3D (CSS 3D puro, sin WebGL ni librerías)** — `assets/lab3d.js`:
- **Laboratorio de fallos (sección 8)**: 7 servicios en una ciudad isométrica que
  se gira arrastrando. Ocho fallos inyectables (servicio caído, dependencia
  lenta, tormenta de reintentos, deadlock, partición de red, consumer lag,
  poison pill, OOMKilled) con la cascada real: sin protecciones el daño llega a
  la puerta de entrada; con timeout + circuit breaker + bulkhead se queda en una
  caja. Cada escenario muestra el log literal, la métrica de alerta y el patrón.
- **Anatomía explosionada (sección 2)**: las 6 capas del servicio separadas con
  un deslizador; al pulsar una capa se sincroniza con el explorador 2D.
- **Torre de compensaciones (sección 5)**: los 4 pasos de una Saga y el vaciado
  en orden inverso cuando falla el paso 3.
- **Tarjetas que giran (sección 15)**: 16 patrones (los 10 del catálogo más Saga,
  Outbox, CQRS, API Gateway, Service Discovery y Liveness/Readiness) muestran el
  error literal que aparece si no los usas.
- **Retos (sección 18)**: 14 escenarios, tres opciones, veredicto y contador.

**Simuladores de IA** (secciones 23 y 27):
- Simulador de roundtrip: turnos, herramientas por turno, contexto base, tokens por
  resultado y modelo. Calcula viajes al modelo, tokens de entrada y salida, coste de
  la sesión, latencia acumulada y cuánto ahorraría compactando el contexto.
- Calculadora de tokens: compara el coste de una sesión de referencia entre cinco
  estrategias (sin optimizar, prompt caching, compactación, enrutado a modelo pequeño
  y salida acotada) y las cinco combinadas.

**Banco de preguntas de entrevista** (sección 16):
- 30 preguntas de system design, cada una con enunciado típico, respuesta
  modelo, señales de respuesta correcta y red flags
- Filtros combinables: nivel (mid / senior), eje temático (8 ejes) y
  búsqueda por clave; contador de resultados en vivo
- Acordeón: la cabecera de cada pregunta despliega la respuesta
- Autoevaluación de 12 dominios con contador "n de 12"
- Rúbrica de 4 niveles (excelente / sólido / parcial / insuficiente)

**Glosario flotante** — 59 términos con tooltip al pasar el ratón.

**Atajos de teclado**: `/` filtrar secciones · `t` tema · `p` pausar animaciones ·
`↑`/`↓` navegar · `Esc` volver arriba.

## Tema

Claro por defecto; el oscuro es opt-in con el botón de la esquina superior
derecha o con la tecla `t`. La preferencia se guarda en `localStorage`.

No se usa `prefers-color-scheme`: el modo claro-forzado es deliberado.

## Verificación

```bash
python3 verify-wiki-split.py .
```

30 checks: estructura, XML válido de los 277 SVG, `node --check` de todos los
scripts del proyecto, rutas relativas, contaminación CJK, splices de caja-mixta,
fallbacks literales en `var()` dentro de SVG, ausencia de tags HTML dentro de
`<text>` (rompe el parser SVG), textos dentro del viewBox, DOM interactivo,
clases de animación y render WebKit a PNG.

Dos cambios en el verificador para acompañar al contenido nuevo:

- El splice scan ignora ahora `<pre>` y `<code>`: un log literal o el nombre de
  una excepción (`SocketTimeoutException`, `UnrecognizedPropertyException`) son
  camelCase por naturaleza y no son corruptelas de prosa.
- `node --check` recorre todos los `<script src="assets/*.js">`, no solo
  `app.js`.

## Espaciado y responsive

El espaciado vertical sigue una escala explícita declarada en un solo
bloque de `styles.css` (h2/h3/h4/p/listas + tabla/diagrama/callout/explorer),
de modo que el ritmo de lectura es homogéneo en las 15 secciones.

Puntos que requirieron atención y ya están resueltos:

- **Sidebar**: los encabezados de grupo usan `margin` (no `padding`), porque
  con `padding` el aire queda dentro de su propia caja y el `<ul>` siguiente
  —sin margen— lo solapaba: separación real de 0 px. Ahora son 22 px.
- **Enlaces del sidebar**: `min-height: 38px` para que un enlace de dos
  líneas no rompa el ritmo vertical del menú.
- **Controles del explorador**: `.ctl` usa `align-items: flex-start` para que
  el `<select>` se dimensione por su contenido. Con `stretch` (por defecto)
  el select se estiraba al ancho de la fila (1048 px) y empujaba el ancho del
  documento: scroll horizontal en toda la página.
- **Tooltip del glosario**: `main { overflow-x: clip }` (no `hidden`, que
  crearía un contenedor de scroll) recorta el desborde sin ensanchar la página.
- **Tablas**: `.table-wrap` con `overflow-x: auto` y `max-width: 100%`; la
  tabla conserva `min-width` para no romper las columnas y se desplaza dentro
  de su caja en pantallas estrechas.
- **Breakpoints**: 900 px (sidebar arriba, main a ancho completo) y 480 px
  (tipografía y controles reducidos).

Verificado sin scroll horizontal en 1440, 820, 390 y 360 px.

## Notas de mantenimiento

- **Al editar SVG**: escapar `<` `>` `&` en el texto, y dar fallback literal a
  todo `var()` (`var(--d-flow, #57606a)`). Un SVG sin su hoja de estilos se
  renderiza negro si el `var()` no resuelve.
- **Al editar `app.js`**: el decorador de glosario ignora el contenido dentro de
  `<svg>` a propósito — un `<span>` dentro de un `<text>` rompe el XML válido.
- **Al añadir diagramas**: renumerar los captions en orden de documento; el
  verificador no valida la numeración.
- **Nunca uses `<strong>`, `<code>`, `<br>` ni `<span>` dentro de un `<text>`
  de SVG**: el parser HTML abandona el modo SVG y todo lo que viene después se
  renderiza roto. Usa `<tspan font-weight="700">` y `<tspan font-family="...">`.
- **Ningún texto SVG debe pasarse del viewBox**: con `font-size` 11, 100
  caracteres ocupan ~570 px. Parte las frases largas en varias líneas o
  acórtalas. El verificador lo comprueba.
- **Al tocar el espaciado, comprueba el scroll horizontal** en 1440 / 820 /
  390 px: un control flexible sin `align-items` puede estirarse hasta
  duplicar el ancho del documento sin que se note en el escritorio.
- **Barra de filtros de la sección 16**: es una rejilla, no un flex-wrap.
  Con flex, el contador (`margin-left:auto`) saltaba de línea y se solapaba
  con el buscador. El buscador usa `width:100%` porque con `width:auto`
  el `<select>` conserva su ancho intrínseco y se desborda de su pista.
  Debajo de 1180 px el buscador pasa a su propia fila; si no, se queda en
  ~30 px de ancho.
- **Al añadir preguntas a la sección 16**: cada `<article class="q">` necesita
  `data-level` (mid|sen), `data-topic` (uno de los 8 ejes del selector) y
  `data-key` (clave única para el buscador). Si el `data-topic` no existe
  como `<option>`, esa pregunta queda invisible al filtrar por eje.
  El JS puebla el selector de búsqueda a partir de los `data-key`, así que
  basta con declararlos en el HTML.
- **Motor 3D**: cada escena se declara en el HTML con `data-*` y la dibuja
  `lab3d.js`. Nodos: `data-id data-kind data-x data-y data-z data-w data-h
  data-d data-tagx data-label`. Enlaces: `data-a data-b data-id data-async`.
  Para añadir un servicio al laboratorio basta con un `<div class="iso-node">`
  y su `<div class="iso-link">`.
- **Etiquetas del motor 3D**: una etiqueta pegada a la parte superior de una
  caja la tapa la caja de arriba (el orden de pintado en 3D lo decide el
  navegador). En escenas apiladas hay que desplazar lateralmente la etiqueta
  con `data-tagx` (330 en la anatomía, 300 en la torre de la Saga) hasta que
  quede libre; se comprueba con `document.elementFromPoint` sobre el centro de
  la etiqueta.
- **Encuadre de las escenas 3D**: no se calcula con fórmulas, se mide. Al crear
  la escena se renderiza, se mide el rectángulo real de caras, etiquetas y
  enlaces, y se ajustan escala y desplazamiento hasta que encaja. Cualquier
  fórmula de proyección se desvía: la perspectiva del navegador interactúa con
  el orden de las transformaciones.
- **No pongas `opacity`, `filter` ni `overflow` en `.iso-node` o `.iso-world`**:
  son propiedades que agrupan y aplanan el contexto 3D, y la caja se convierte
  en un plano. Los cambios de estado se hacen con clases (`is-slow`, `is-down`)
  que recolorean las caras.
- **El decorador de glosario ignora `[data-nogloss]`**: el tooltip se recortaría
  dentro de las caras 3D y de las tarjetas que giran.
- **Iconos**: todos salen de un sprite SVG en el `<body>` (un `<symbol>` por icono,
  reutilizado con `<use href="#i-..."/>`). Heredan `currentColor`, así que el color
  lo pone el contenedor. Para añadir uno: un `<symbol>` en el sprite y el `<use>` donde
  haga falta. No pongas `<` ni `>` dentro de un comentario HTML: el scan de prose del
  verificador rompe el comentario y falsea el splice scan.
