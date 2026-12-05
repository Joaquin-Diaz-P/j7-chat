# J7 Chat: estado de cada código

Registro histórico de las etapas y verificación actual. Actualizado por la sesión principal a petición del usuario el 11 de noviembre de 2026.

| Símbolo | Significado |
|---|---|
| ⬜ | Pendiente |
| 🔨 | En construcción |
| ✅ | Comprobado |
| ❌ | Falló (con nota) |
| ⏸ | En pausa por una causa externa |

| Etapa | Códigos | Estado | Notas |
|---|---|---|---|
| 0 | Adaptador de Claude | ✅ | Bloqueo, instrucciones, imagen, PDF nativo, retomar, esfuerzo y web comprobados |
| 0 | Adaptador de Codex | ✅ | Igual que Claude, salvo PDF: va como texto extraído. Shell desactivado |
| 0 | Adaptador de Gemini | ✓ | Conectado mediante Antigravity CLI 1.5.6; Flash, imágenes, PDF como texto, continuidad y web validados. Ver [Antigravity](antigravity.md) |
| 0 | Adaptador de OpenCode Zen | ⏸ | Código listo. El límite gratis seguía agotado el 5 de noviembre (error de cuota en 1,4 s). El catálogo sí lista 8 modelos gratis |
| 1a | A1 A3 A6 · B1 B3 B4 B5 B6 B7 B9 B10 (`⌘ N`, `⌘ .`) B11 · C1 C2 C4 · E3 · M2 M3 M5 | ✅ | Comprobados con la app real (CDP y CoreGraphics). El revisor corrigió B4 |
| 1a | A2 | ⏸ | "Ajustes…" muestra un aviso provisional hasta la etapa 6 (esperado) |
| 1a | B2 B12 | ✅ | Probados a mano por el usuario: vidrio, cambio de tema, foco de vuelta a la app anterior y posición en cada monitor |
| 1b | B10 (`⌘ ⇧ C`) · C3 · E1 E2 E5 E6 E11 · L1 L4 · Claude real | ✅ | El revisor corrigió E6 (shiki no coloreaba por la CSP; ahora usa su motor de JavaScript) |
| 1b | E7 | ❌ | `$$…$$` y `\[…\]` en una sola línea se ven como fórmula en línea. Se corrige en la etapa 2 |
| 1b | L3 | ❌ | La animación corre solo la primera vez, no cada vez que aparece la barra. Se corrige en la etapa 2 |
| 1b | M1 | ❌ | Los mensajes de error de los proveedores están escritos directamente en `claude.ts` y `runtime.ts`. Se corrige en la etapa 2 (E4) |
| 1b | L2 | ✅ | Probado a mano por el usuario: el texto se lee sobre el vidrio |
| 1b | Riesgos | ❌ | Al arrancar, J7 espera a Claude sin tiempo límite, y salir durante el arranque deja el proceso de Claude vivo. Se corrige en la etapa 2 |
| 2 | C5 C6 · D1 D2 D3 D4 D5 D6 D7 · E4 E9 E10 · F1 F2 F3 F4 F5 F6 | ✅ | Con el mock y la app real. Traspaso real Claude Haiku → GPT‑6‑Luna comprobado. El revisor corrigió D3 |
| 2 | E7 · L3 · M1 · A6 (salir durante el arranque) · arranque sin bloqueo | ✅ | Correcciones de la etapa 1b comprobadas |
| 2 | E8 | ❌ | "Preguntar a otro modelo…" repite la pregunta del usuario. Se corrige en la etapa 3 |
| 2 | F7 | ❌ | `getStatus` no tiene tiempo límite; un programa colgado bloquea su cola. Se corrige en la etapa 3 |
| 2 | E4 (detalle) | ❌ | Un error `auth` de Zen mostraría el comando de inicio de sesión del mock. Se corrige en la etapa 3 |
| 3 | G1 G2 G3 G5 G6 G7 G8 G9 · E12 · E8 F7 E4 (correcciones) | ✅ | Con el mock y la app real. PDF real comprobado con Claude Haiku (nativo) y GPT‑6‑Luna (texto). El revisor corrigió G2 (pegar desde Finder) y el test intermitente |
| 3 | G4 | 🔍 | Prueba física del usuario: selección de zona real con ✂︎ |
| 3 | Pendientes menores | ⬜ | Avisar al modelo del recorte y quitar `.env` (etapa 4); adjuntos en SQLite y limpieza de copias huérfanas (etapa 5). Resueltos después; ver [revisión actual](#revisión-actual-de-los-tres-pendientes-históricos) |
| 4 | H3 H5 · G5 G7 (correcciones) | ✅ | Ayudante Swift comprobado (`--self-test`, reinicio tras `kill -9`, solo escucha). Formatos de Hex confirmados |
| 4 | H1 H2 H4 H6 H7 | 🔍 | El código está revisado y tiene tests. Falta la prueba física del usuario (docs/prueba-fisica-voz.md), después de la etapa 5. El revisor corrigió dos huecos en setup.ts |
| 4 | Riesgos del flujo de voz | ⬜ | Cuelgue al salir mientras transcribe, Hex grabando tras cancelar, recuperación con --oldest-first, aviso falso de Hex no instalado, regla de 5 min y mensaje engañoso. Corregidos después en código; H.1 físico sigue en pausa. Ver [revisión actual](#revisión-actual-de-los-tres-pendientes-históricos) |
| 5 | I1 I2 I3 I4 I5 I6 I7 I8 I9 · B8 · B10 (`⌘ B`, `⌘ F`) | ✅ | Con el mock, cuatro reinicios y un `kill -9`. B8 medido con CoreGraphics. El revisor corrigió I3: Apple Intelligence respondía la pregunta en vez de dar un título |
| 5 | Adjuntos en SQLite y copias huérfanas · siete correcciones de voz | ✅ | Comprobados en la app y en el código |
| 5 | Pendientes menores | ⬜ | Título en el idioma de la pregunta y sin comillas, títulos de chats interrumpidos, error ERR_FILE_NOT_FOUND sin capturar y `stop` al salir durante `start`. Resueltos después; ver [revisión actual](#revisión-actual-de-los-tres-pendientes-históricos) |
| 6 | A5 · B10 (`⌘ ,`) · J1 J2 J4 J5 J6 J7 · K1 K2 K3 · M4 · correcciones de la etapa 5 | ✅ | Con la app empaquetada y en desarrollo. El revisor corrigió el idioma de los títulos, el registro de ítems de inicio en desarrollo y siete detalles más |
| 6 | A4 · J3 (el atajo viejo deja de funcionar) | 🔍 | Prueba física del usuario: docs/prueba-final.md, pasos 4 y 8 |
| 4 | H1 H2 H4 H6 H7 | 🔍 | Prueba física del usuario con la app instalada: docs/prueba-final.md, paso 5 |
| — | Pendientes técnicos | ✅ / 🔍 | Parche automático cerrado el 11 de noviembre; pendientes externos y físicos en `ideas-futuras.md`. Ver ampliación al final. |
| 8 | J6 J7 J8 | ✅ | Comprobados con la app real (CDP): sin programas abre en Conexiones con "Descargar" y comandos; con programas listos y sin Grabación de pantalla abre en Permisos; permisos de Hex leídos de `hex status`. El revisor corrigió la sección inicial y que un fallo del chequeo cerrara J7. Pendiente a mano: conceder un permiso y ver que cambia solo al volver |

Al revisar cada etapa, su fila se divide en una línea por código, con su resultado.

## Revisión actual de los tres pendientes históricos

Revisados el 11 de noviembre de 2026 sobre el código de 0.2.7 (`d1d5092`). Los ⬜ de esas tres filas describen el cierre de cada etapa; no son tareas de código todavía abiertas.

| Grupo | Resultado actual y evidencia |
|---|---|
| Etapa 3: recorte, `.env` y adjuntos | Implementados: aviso de PDF recortado en `attachments/policy.ts`, rechazo de `.env` y variantes en `attachments/index.ts`, metadatos en SQLite y resolución después de reiniciar. La limpieza corre al arrancar y elimina copias sin referencia con más de 24 horas; no elimina inmediatamente al pulsar ✕. Cubierto por `tests/capture.test.ts` y `tests/unit/sqlite.test.ts`. |
| Etapa 4: voz | Corregidos en `capture/flows.ts`, `voice/hex.ts` y el flujo de ventanas: cierre acotado, nuevo `stop` tras cancelar un inicio pendiente, recuperación con `--oldest-first`, instalación según existencia del binario, regla de cinco minutos y aviso específico si el modelo no ve imágenes. Cubierto por `tests/capture.test.ts` y `tests/unit/voice-window.test.ts`. La prueba física H.1 sigue en pausa; los tests no la sustituyen. |
| Etapa 5: títulos, archivos ausentes e inicio de voz | Implementados: idioma detectado en el ayudante Swift, limpieza de comillas y punto final, recuperación de títulos vacíos al arrancar y cierre durante un inicio pendiente. Las cargas de ambas ventanas capturan rechazos; el protocolo de adjuntos devuelve 404 y la vista rápida muestra un aviso si falta el archivo. Pruebas de títulos y recuperación en `tests/unit/stage6.test.ts`; inicio/cierre en `tests/capture.test.ts`. La detección de idioma usa español cuando una pregunta breve resulta ambigua; no se probó de nuevo Apple Intelligence en esta revisión. |

Verificación de esta revisión: `npm test` aprobado (336 pruebas, 42 archivos) y `npm run typecheck` aprobado. Revisión de código y pruebas automáticas; no se repitieron pruebas físicas ni recorridos Electron.

## Prueba física con la app firmada (5 de noviembre)

| Código | Estado | Notas |
|---|---|---|
| H1 H2 H4 H6 H7 (captura y voz) | ✅ | Probado por el usuario con la app instalada y firmada con "J7 Chat Local" |
| Zen gratis | ✅ | Funciona a través del servicio de OpenCode, con las herramientas en "ask" y rechazadas |
| H.1 (salir con ⌘ Q mientras transcribe) | ⏸ | En pausa, a pedido del usuario |
| B10 (`⌘ ,` en la barra) | ❌ | No funciona con el teclado real. Al usuario no le importa: usa el menú de la barra de menús |

## Ampliación del 11 de noviembre de 2026

| Código / alcance | Estado | Evidencia y límites |
|---|---|---|
| G10 · Word y PowerPoint | ✅ | 11 pruebas Office nuevas: Word/tablas, orden PPT, UTF-16, CRC/XML, límites, copia local, reinicio SQLite y texto enviado al modelo. Avisos de recorte en interfaz. Ampliado: imágenes incrustadas enviadas a modelos con visión y gráficos convertidos en tablas (2 pruebas nuevas, 13 en total). |
| E13 · Modo comparar | ✅ | Servicio probado con tres modelos, aislamiento, cola, cancelación, error aislado y reinicio SQLite. Recorrido Electron con dos columnas, reinicio y cancelación aprobado. Agrupación de mensajes en un recorrido. Movido al selector de modelos (ícono bajo la estrella); el recorrido lo comprueba. |
| Parche técnico | ✅ | Inicio Hex de 5 s normal/cierre acotado; intercambio de atajos con rollback; Conexiones/mock; plist sin permiso de micrófono sobrante. Tests automáticos aprobados. ⌘ , usa además un interceptor nativo con prueba unitaria; falta teclado físico. |
| Documentación y persistencia | ✅ | Ubicaciones verificadas en código y presencia de base/adjuntos en el Mac, sin leer contenidos personales. Ver `datos-locales.md`. |
| OpenRouter | ⬜ | Primera prioridad después; sin API keys en este trabajo. |
| Carpetas con contexto compartido | — | Solo idea futura; no se construye ahora. |
| Importar historial / memoria global | — | Fuera del alcance por decisión del usuario. |

Las filas anteriores son el registro de cada etapa; una corrección posterior no reescribe el resultado histórico. Zen gratis ya está probado (5 de noviembre). Notarización, prueba física H.1 pausada y comprobaciones manuales de permisos siguen pendientes como se detalla en `ideas-futuras.md`.

### Verificación del parche 0.1.2

- `npm run typecheck`: aprobado.
- `npm test`: 277 pruebas aprobadas en 36 archivos.
- `npm run build:helper` y `npm run build`: aprobados.
- `npx playwright test`: cuatro recorridos Electron aprobados (chat/adjuntos/historial, voz simulada, comparación con reinicio y controles de ventana).
- Pruebas con `J7_MOCK=1` y `J7_DATA_DIR` temporal, sin consumir cuotas reales ni modificar el historial personal.
- El paquete 0.1.2 se compiló antes de los cambios concurrentes de conexión Antigravity. Esa integración sigue en otro hilo y su validación no se atribuye a este parche.

- `npm run dist`: aprobado; versión 0.1.2, DMG de 120.140.101 bytes, firma local verificada con `codesign --verify --deep --strict`.
- Prueba de la app empaquetada con datos temporales: adjuntó un `.docx` y un `.pptx`, extrajo ambos textos y completó dos respuestas de comparación con esos contenidos. Aviso «Solo texto» visible.
- `Info.plist`: versión e identificador correctos, permiso de captura conservado y descripción de micrófono sobrante eliminada.
- Instalador generado en `release/J7 Chat-0.1.2-arm64.dmg`; SHA-256 `04ada915c0cc392ae8b0a513a89caf739363ffc2c6b3371fc5eaada767a38d6b`.
- No se reemplazó la app de `/Applications`, no se publicó una release y no se hicieron commits ni push.

### Conexión Antigravity completada (11 de noviembre)

Gemini ya se conecta por `agy acp` con la sesión local de Google. Se instaló Antigravity CLI 1.5.6, se validaron respuestas reales de Flash, imágenes, PDF como texto, continuidad y búsqueda web, y se recompiló e instaló J7 0.1.2 incluyendo esta integración. Typecheck y 278 pruebas pasaron. Detalles y límites de la comprobación del paquete: [Antigravity](antigravity.md).

### Ajustes posteriores al 0.1.2 (sin empaquetar)

- Word y PowerPoint: imágenes incrustadas marcadas como «[Imagen N]» y enviadas a los modelos con visión (hasta 20, caché en `<adjunto>.media/`); gráficos nativos convertidos en tablas de datos. Adjuntos antiguos se releen desde la copia local al enviarlos.
- Comparar: el botón fijo del compositor se reemplazó por un ícono en la barra lateral del selector, bajo la estrella de favoritos; el botón del modelo muestra «Comparar · N» mientras está activo.
- Verificación: `npm run typecheck`, `npm test` (299 pruebas) y `npx playwright test` (4 recorridos) aprobados. No se generó un nuevo DMG porque la integración de Gemini sigue en curso en el mismo árbol de trabajo.

### Versión 0.2.0 (11 de noviembre)

Reúne Gemini por Antigravity, Word y PowerPoint con imágenes y gráficos, Comparar en el selector, la pestaña Conexiones y el arreglo de la barra y Ajustes que se abrían juntas. Se corrigieron los 9 hallazgos de la revisión de ventanas y Conexiones. Además:

- OpenCode 2.x: Conexiones reconoce el nuevo formato de `opencode auth list` (una fila «… stored» por credencial). Antes lo mostraba como «Sin sesión».
- Cierre sin errores: los mensajes que llegan de una ventana que se está cerrando se ignoran. Antes salía el diálogo «Object has been destroyed» al salir de J7, sobre todo en las pruebas automáticas.
- Un solo proceso `j7-helper` atiende títulos, captura, voz y Ajustes. Antes había hasta tres. «Volver a la app anterior» funciona desde el arranque.
- Un servicio desactivado muestra «Desactivado» en lugar de «Modelos 0».
- Verificación: `npm run typecheck`, `npm test` (336 pruebas) y `npx playwright test` (4 recorridos) aprobados.
- Pendiente de comprobar a mano: iniciar y cerrar sesión de verdad desde Conexiones (Claude, Codex y Antigravity), y el foco al cerrar la barra con Ajustes abierto.

### Versión 0.2.1 (11 de noviembre)

- Se retiró el modo comparar: el usuario no le vio suficiente uso. Queda como idea futura transformado en «modo council» (ver `ideas-futuras.md`). La columna `compare_models` de la base de datos se conserva para que las migraciones sigan en orden; ya no se usa.
- Íconos: Gemini usa el arco de Antigravity, el mismo dibujo que usa T3 Code. Hex tiene su logo en Conexiones, sin el fondo de la app, como OpenCode.
- Al dictar, ya sea con el botón del micrófono o con `⌥` derecho mantenido o con doble toque, una onda de puntos al estilo de Hex reemplaza el campo de texto. Es solo visual: Hex sigue grabando y transcribiendo, y J7 no abre el micrófono.
- Verificación: `npm run typecheck`, `npm test` (331 pruebas) y `npx playwright test` (3 recorridos) aprobados. Capturas revisadas de la onda y de la tarjeta de Hex.

### Visor de Hex oculto al dictar en J7 (11 de noviembre)

- Al empezar un dictado desde J7, J7 guarda la posición del visor de Hex (`indicator_position`, arriba o abajo) en su `settings.json` y lo oculta, porque la barra ya muestra la onda. Lo devuelve a su lugar al terminar, cancelar o fallar. Si J7 se cierra a mitad de un dictado, lo restaura al abrirse otra vez. Los dictados hechos con Hex fuera de J7 siguen mostrando su visor.
- Si Hex ya estaba dictando por su cuenta, J7 no toca el visor.
- Verificación: `npm test` (335 pruebas, 4 nuevas con un Hex falso) y `npx playwright test` (3 recorridos) aprobados. La sintaxis de `hex settings set indicator_position` se comprobó con el Hex instalado (3.4.0) sin cambiar su valor.

### J7 sin Hex instalado (11 de noviembre)

- Sin Hex, la voz queda desactivada sin dar errores: no aparece el botón del micrófono, `⌥` derecho mantenido o con doble toque no inicia nada (antes sacaba una captura y fallaba), J7 no pide el permiso de Monitoreo de entrada y desaparece el aviso rojo permanente «Hex no está instalado». La tarjeta Voz de Conexiones sigue ofreciendo descargarlo.
- Cada actualización de estado de la voz vuelve a comprobar si Hex está instalado, así que instalarlo activa el micrófono sin reiniciar J7.
- El ocultamiento del visor de Hex no hace nada si Hex no está instalado.
- Verificación: `npm test` (336 pruebas) y `npx playwright test` (4 recorridos, uno nuevo sin Hex) aprobados.

### Voz más limpia en la barra (11 de noviembre)

- Sin frases arriba al dictar: se quitaron «● Escuchando…» (mantenido y con doble toque), «Abriendo Hex…» y «Transcribiendo… Cancelar» de la zona de avisos. Los atajos quedan como ayuda al pasar el cursor sobre la onda: Enter o un toque envían, Esc descarta.
- «Transcribiendo…» aparece donde va a quedar el texto, en el color del placeholder con un leve parpadeo, y «No se escuchó nada» se muestra como placeholder del campo.
- La onda adapta el «Dot scope» de Hex (MIT): dos trazos trenzados que salen del centro, con la estela que se apaga de a poco. Como J7 no abre el micrófono, la sigue la voz sintética que Hex usa para previsualizarla, no tu voz real.
- Verificación: `npm test` (336 pruebas) y `npx playwright test` (4 recorridos) aprobados. Capturas de la onda y de «Transcribiendo…» revisadas.

### Arrastre libre entre pantallas y onda con la voz real (11 de noviembre)

- La barra se puede arrastrar más allá de los bordes, como cualquier ventana de macOS: por los lados o hacia abajo, siempre con al menos 80 px (lados) o 60 px (abajo) visibles para volver a agarrarla. Nunca pasa bajo la barra de menús. Al abrir el historial, la tarjeta ancha no sobresale más de lo que ya sobresalía la compacta.
- Se puede llevar a otro monitor: la pantalla bajo el centro de la tarjeta pasa a ser la suya, y ahí se guarda su posición.
- Arrastre más fluido: como máximo un movimiento por cuadro, y solo se mueve la ventana, sin volver a dibujar la interfaz.
- La onda sigue la voz real. Mientras Hex dicta, J7 mide el volumen del micrófono con el mismo nivel automático de Hex. No graba, no guarda audio y suelta el micrófono al terminar. Si no hay permiso, usa la voz sintética de Hex. El paquete vuelve a incluir `NSMicrophoneUsageDescription`, en español; se borró `scripts/after-pack.cjs`, que la quitaba.
- Permisos web: J7 deniega todos salvo copiar al portapapeles y el micrófono de la barra. Antes Electron aprobaba cualquier permiso.
- Rendimiento medido: unos 2% de CPU mientras se dicta (0,2% en reposo) y 60 cuadros por segundo estables.
- Verificación: `npm test` (336 pruebas) y `npx playwright test` (5 recorridos). Uno nuevo arrastra la tarjeta más allá de los bordes y a otro monitor, y pasó con dos pantallas reales (1920×1080 y 2560×1600).

### Arrastre que no se queda pegado (11 de noviembre)

- Error de la 0.2.5, visto en un video del usuario: al llevar la tarjeta contra un borde, se detenía pero el cursor seguía de largo. Como la ventana deja pasar los clics fuera de la tarjeta, el soltar se perdía y la tarjeta seguía al mouse sin el botón apretado; un clic después la ocultaba.
- Arreglo: mientras se arrastra, la ventana recibe todos los eventos del mouse. La posición se calcula desde donde empezó el arrastre, así la tarjeta vuelve bajo el cursor al regresar del borde. Y si llega un movimiento sin el botón apretado, el arrastre termina.
- Verificación: un recorrido con el mouse real (`tests/e2e/real-drag.spec.ts`, se activa con `J7_REAL_INPUT=1` porque mueve el cursor) arrastra la tarjeta más allá del borde inferior. Comprueba que suelte y que, al mover el mouse sin apretar, la tarjeta quede quieta. Además, `npm test` (336) y `npx playwright test` (5 recorridos) aprobados.

### Sin «pared invisible» al subir la barra (11 de noviembre)

- El usuario no podía subir la barra hasta arriba: el cursor seguía y la tarjeta se quedaba quieta. Causa: la tarjeta vive al fondo de una ventana transparente de 728 px, y macOS no deja que una ventana visible suba por encima del área de trabajo. La ventana se frenaba arriba y la tarjeta se quedaba a unos 600 px del techo. Ahora la ventana se detiene arriba y la tarjeta sigue subiendo dentro de ella hasta el borde de la pantalla.
- Al aparecer, J7 suponía que la tarjeta compacta medía 106 px aunque se dibujaba con 92, y la interfaz no lo corregía porque su medida no cambiaba. Había 14 px de diferencia: la tarjeta no tocaba el borde superior y una franja transparente sobre ella atrapaba clics. Ahora la interfaz vuelve a informar su altura cada vez que aparece la barra.
- La prueba de bordes ahora corre con la barra visible; antes la movía oculta y por eso no vio la pared. Con el mouse real (`J7_REAL_INPUT=1`) se probaron los cuatro bordes, el paso al otro monitor y el regreso. Tras volver de un borde la tarjeta queda bajo el cursor, y moverse sin apretar no la mueve.
- Verificación: `npm test` (336) y `npx playwright test` (5 recorridos, seis veces seguidas sin fallos) aprobados.

## Etapa 8a · Vidrio y tamaño libre (26 de noviembre de 2026)

Encargo: [vidrio-imagenes-artifacts.md](encargos/vidrio-imagenes-artifacts.md). Implementada por GPT‑6.1 Sol (high) y revisada por Claude Opus 5.5. `npm test` 342/342, typecheck y e2e `glass-resize` y `window-controls` en verde.

| Código | Estado | Notas |
|---|---|---|
| P1 | ✅ | `NSVisualEffectView` nativo (addon `native/glass`) limitado a la tarjeta en compacto, chat, historial y llenar. Firmado en la app empaquetada. Si el addon no carga, queda el tinte (corregido por el revisor) |
| P1 | 🔍 | Prueba del usuario: parecido con Foco y legibilidad sobre un escritorio claro |
| P2 | ✅ | Pulgar superpuesto de 6 px (8 px al pasar), sin carril ni pérdida de ancho |
| P3 | ✅ | Interlineado 1.6, separación de listas, títulos y `hr`. Captura `evidence/stage8a-markdown.png` |
| P4 | ✅ | Ocho bordes, mínimo, límite del área de trabajo, tamaño recordado por pantalla, ⤢/⤡ y `⌃⌘F`. El revisor corrigió que llenar se guardaba como tamaño recordado |
| P4 | 🔍 | Prueba del usuario: fluidez al arrastrar y redimensionar, y cruce entre pantallas |
| P5 | ✅ | Causa: Apple Intelligence a veces devuelve cada byte de una letra acentuada como `U+FFFD`. El ayudante reintenta hasta 3 veces y responde `invalid`; `titles.ts` filtra y al arrancar se regeneran los títulos dañados |

## Etapa 8b · Imágenes y artifacts (26 de noviembre de 2026)

Implementada por GPT‑6.1 Sol (high) y revisada por Claude Opus 5.5. `npm test` 348/348, typecheck y e2e `visuals` en verde.

| Código | Estado | Notas |
|---|---|---|
| P6 | ✅ | Imágenes `https` en el mensaje, visor con `Esc`, copiar PNG y guardar solo por diálogo. `http:` y `file:` quedan como enlace |
| P6 | 🔍 | Prueba del usuario: diálogo «Guardar como…» real y visor sobre el vidrio |
| P7 | ✅ | Probado con `gpt-6-luna`: estado de carga, imagen tras reiniciar, borrada con el chat. Codex escribe en `<datos J7>/providers/codex/generated_images/` y J7 borra la imagen y la carpeta tras copiarla; cancelar no deja archivos. El revisor corrigió la carpeta vacía que quedaba |
| P8 | ✅ | iframe `sandbox="allow-scripts"` con origen `null`: sin `window.j7`, sin `parent.document`, sin `fetch` ni navegar J7. Una sola carga por bloque durante el streaming. El revisor corrigió que un script podía abrir enlaces sin clic y la altura en ⤢ |
| P8 | ✅ | Endurecimiento: el artifact se sirve por `j7-artifact://` desde un registro en memoria (claves aleatorias, 8 MiB, 64 entradas) con su propia CSP. La ventana principal vuelve a su CSP, más `img-src https:` y `frame-src j7-artifact:` |
| P9 | ✅ | Instrucciones de imágenes y artifacts; la herramienta de imágenes solo se menciona a GPT. Claude Haiku y GPT‑6‑Luna dibujaron el efecto Bohr |

## Etapa 8c · Fluidez y recursos (26 de noviembre de 2026)

Implementada por GPT‑6.1 Sol (high) y revisada por Claude Opus 5.5. Medidas en [stage8c-medidas.md](evidence/stage8c-medidas.md). `npm test` 353/353, typecheck y e2e en verde (se omite `real-drag`, necesita ratón físico).

| Código | Estado | Notas |
|---|---|---|
| R1 | ✅ | El vidrio sigue la geometría y la opacidad de la tarjeta por rAF solo durante las transiciones (0 cuadros/s en reposo). Frame p95 33,4 → 16,9 ms. El revisor corrigió un bucle que podía quedar corriendo a 61 fps |
| R1 | 🔍 | Prueba del usuario: el vidrio va pegado a la tarjeta en cada transición. Queda un cuadro perdido al abrir o cerrar el historial |
| R2 | ✅ | Sin sondeo de 50 ms. Cambios de contexto del proceso principal: visible 105 → 28/s, oculto 45 → 2,4/s |
| R3 | ✅ | Solo el proveedor elegido queda precargado; los demás se cierran tras 10 min sin uso. El revisor corrigió que cada aparición relanzaba `codex` y `agy` para descubrir modelos |
| R3 | ⬜ | Al arrancar aún se lanzan los otros CLI unos 2 s para listar modelos. Guardar el catálogo en disco con su fecha |
| R4 | ✅ | Dependencias del main empaquetadas, Markdown y Mermaid diferidos. `app.asar` 24,8 → 22,0 MiB, DMG 128 → 115,8 MiB |
| R5 | ✅ | Tokens agrupados por cuadro sin pérdidas ni desorden; Markdown memoizado |
| R6 | ✅ | `npm run dist` y firma correctos |

## Etapa 9 · Pantalla completa, captura, semáforo y bugs (4–5 de diciembre de 2026)

Implementada por Gemini 4 Neon (Antigravity, nivel alto), etapa por etapa. Revisión final de Claude Opus 5.5 (esfuerzo medio); sus tres hallazgos los corrigió la sesión principal. Encargo en [etapa-9.md](encargos/etapa-9.md). `npm test` 391/391 y typecheck en verde. Las e2e pasan salvo la del semáforo, que falla también en el commit anterior cuando la sesión del Mac está bloqueada (la ventana no puede tomar el foco).

| Código | Estado | Notas |
|---|---|---|
| Q1 | ✅ | App accesoria: `lsappinfo` da `UIElement`, sin Dock ni `⌘ Tab`. Panel no activador con `CanJoinAllSpaces` y `FullScreenAuxiliary` |
| Q1 | 🔍 | Prueba del usuario (sección 11 de `prueba-final.md`): con tres apps en pantalla completa, `⌥ Espacio` abre la barra en cada una y escribir funciona sin clic; al esconderla no cambia de Space |
| Q2 | ✅ | Con la barra visible, el atajo la trae a la pantalla del mouse con el mismo chat |
| Q3 | ✅ | La pantalla se elige al apretar el atajo; el ayudante captura por id sin `NSScreen`. Probado en los dos monitores; J7 visible no sale en la imagen |
| Q4 | ✅ | Captura y Hex en paralelo; `begin` ~55 ms y sin parpadeo del HUD. Si la captura falla, el dictado queda en la caja sin enviar; si Hex está ocupado, la captura queda adjunta |
| Q5 | ✅ | Semáforo: rojo esconde, amarillo pliega sin perder el chat ni el 📌, verde llena (`⌃⌘F`). Capturas `stage9c-*` |
| Q6 | ✅ | Borrador y adjuntos sobreviven 5 min aunque no haya chat |
| Q7 | ✅ | Errores con «Antigravity» ya no se confunden con el retiro de Gemini CLI |
| Q8 | ✅ | OpenCode reconecta si su stream se corta |
| Q9 | ✅ | Cancelar no detiene Hex dos veces ni pisa una grabación nueva |
| Q10 | ✅ | Pegado de texto nativo (cursor y `⌘ Z`); archivos e imágenes se siguen adjuntando |
| Q11 | ✅ | Con QuickLook abierto, un clic en la vista previa ya no esconde la barra (comprobado con clic real) |
| Q12 | ✅ | Ajustes refresca programas como máximo cada 30 s al recuperar el foco |
| Q13 | ✅ | `stage8c.mjs`: cuadro máximo 166,7 → 17,2 ms, aparición 148 → 81 ms, CPU del navegador 0,79 → 0,48 |
| Q14 | ✅ | El ayudante solo emite `pointerDown` con la barra visible |
