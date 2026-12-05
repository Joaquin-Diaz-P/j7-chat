# Etapa 9: pantalla completa, captura, semáforo y bugs (códigos Q1–Q14)

Decidido con el usuario el 2026-12-04. Cuatro etapas en orden, cada una con su commit en `desarrollo` (el commit lo hace la sesión principal, no tú):
- **9a** · Q1–Q2: J7 como app accesoria y aparición en el Space correcto.
- **9b** · Q3–Q4: captura de la pantalla del mouse y Hex sin esperas.
- **9c** · Q5: semáforo rojo/amarillo/verde.
- **9d** · Q6–Q14: bugs y optimizaciones.

Haz **solo la etapa que te pidan**.

Reglas comunes:
- No rompas lo ya comprobado: estado compacto, arrastre libre entre pantallas, tamaño libre y llenar (⌃⌘F), vidrio, ocultar al hacer clic fuera, historial, voz, artifacts.
- Los atajos no se tocan: `⌥ Espacio` abre, `⌥ ⇧ Espacio` captura y pregunta, `⌥` derecho mantenido o doble toque dicta. Nada de `⌥ J` en ningún lado.
- J7 no deja archivos sueltos en el Mac: lo temporal se borra y lo que persiste vive en su carpeta de datos.
- Textos visibles en español y en `src/renderer/strings.ts`, no escritos dentro de los componentes.
- `npm run typecheck`, `npm test` y las e2e que toques deben pasar. Si cambias `native/j7-helper/main.swift` o `native/glass/glass.mm`, compílalos con `npm run build:helper`. Agrega tests para la lógica nueva.
- Comprueba en la app real con `scripts/verify/cdp.mjs` y `scripts/verify/windows.swift` cuando aplique (ver `docs/plan.md`).
- No hagas commit. Al final de tu respuesta escribe, por código, qué cambiaste, qué comprobaste y cómo, y qué no pudiste comprobar.

---

## Etapa 9a

**Q1 · J7 como app accesoria, visible sobre cualquier pantalla completa**

Problema del usuario: con tres apps en pantalla completa, al apretar `⌥ Espacio` J7 aparece en otro Space (el escritorio normal) y solo se ve al cambiar de Space.

Causa confirmada: J7 corre como app normal del Dock (`lsappinfo` muestra `type="Foreground"`). `index.ts:64` llama `app.dock?.show()` y `window.ts:74` llama `setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })`. Electron intenta esconder el Dock para eso, pero ignora esa orden si llega menos de 1 s después de `dock.show()`. Una app normal no puede poner sus ventanas sobre el Space en pantalla completa de otra app.

Cambios:
- J7 pasa a ser **app accesoria, como Raycast**: sin ícono en el Dock ni en `⌘ Tab`. Se queda el ícono de la barra de menús (Abrir, Ajustes, Salir). El usuario lo aceptó.
  - `electron-builder.yml`: `LSUIElement: true`.
  - `src/main/index.ts`: quitar `app.dock?.show()` y llamar `app.setActivationPolicy('accessory')` antes de crear ventanas (cubre `npm run dev`, que no tiene Info.plist).
  - `window.ts`: `setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })` para que Electron no cambie el tipo de proceso por su cuenta.
- La barra tiene que aparecer **en el Space activo**, encima de la app en pantalla completa, en la pantalla del mouse, con el teclado en la caja de texto. Sin saltar a otro Space ni al escritorio.
  - Si con las APIs de Electron no alcanza, agrega una función al addon nativo `native/glass/glass.mm`: `collectionBehavior` con `NSWindowCollectionBehaviorCanJoinAllSpaces | NSWindowCollectionBehaviorFullScreenAuxiliary`, `hidesOnDeactivate = NO` y `orderFrontRegardless` al mostrar. Llámala desde `Panel`.
  - Si `"floating"` queda debajo de la app en pantalla completa, sube el nivel (`"pop-up-menu"`), pero comprueba que los menús del selector de modelo y del adjunto sigan viéndose.
- `hide()` (`window.ts:242-266`): al esconderse, el foco vuelve a la app de antes **sin cambiar de Space**. Si `app.hide()` provoca un salto de Space, reemplázalo por `activatePreviousApp` (ayudante Swift).
- `spaceChanged()` (`window.ts:226`): si la barra está visible y el usuario cambia de Space, la barra lo acompaña y recupera el foco, pero nunca arrastra al usuario de vuelta a otro Space.
- Ajustes (`settings-window.ts`, `opener`) se sigue abriendo al frente con el teclado activo aunque la app sea accesoria. Si no toma el foco, usa `app.focus({ steal: true })` al abrirlo.
- Documentación: actualiza `docs/especificacion.md:32`, `docs/prueba-final.md:14`, `README.md:52` y la sección A de `docs/funcionalidades.md` para que digan «sin Dock ni ⌘ Tab, solo barra de menús».

**Q2 · El atajo trae la barra a la pantalla del mouse aunque ya esté visible**
- Hoy, si la barra ya está visible (fijada 📌, con adjuntos, o no se escondió al cambiar de Space), `show()` solo le da foco (`window.ts:171-176`) y la deja en la otra pantalla.
- Nuevo: si la pantalla bajo el mouse es distinta de `this.displayId`, mueve la tarjeta a esa pantalla (posición guardada de esa pantalla o la predeterminada, igual que al mostrarla), conservando el chat, el borrador, los adjuntos y el modo expandido. Después la trae al frente con foco.
- Si es la misma pantalla, hace lo de hoy: al frente y con foco.
- El toque corto de `⌥ Espacio` sigue escondiendo la barra cuando está visible y enfocada.

**Se comprueba:**
- Tests de `Panel` para Q2 (mismo display / otro display / mantiene el chat).
- En la app real: `lsappinfo info -only ApplicationType "J7 Chat"` da `UIElement` y J7 no aparece en el Dock.
- Pon Safari o Vista Previa en pantalla completa (por ejemplo con AppleScript y System Events `⌃⌘F`), muestra la barra (`globalThis.j7Show` con `J7_TEST=1`, o el atajo) y comprueba con `windows.swift` que la ventana de J7 está en pantalla y encima. Si no puedes automatizarlo, dilo.
- Agrega a `docs/prueba-final.md` una prueba manual: tres apps en pantalla completa, `⌥ Espacio` en cada una, la barra aparece ahí mismo; con la barra fijada, `⌥ Espacio` en otra pantalla la trae.

---

## Etapa 9b

**Q3 · La captura sale de la pantalla donde está el mouse**

Problemas confirmados en `src/main/capture/setup.ts:33-42` y `native/j7-helper/main.swift:235-251`:
- Antes de capturar se esconde la barra y se esperan 180 ms. No hace falta: `SCContentFilter(display:excludingApplications:)` ya saca las ventanas de J7 de la imagen. Además, ese `hide()` llama `app.hide()`, que puede cambiar de app o de Space justo antes de la captura.
- La pantalla se elige en el ayudante con `NSScreen.screens` **después** de `await SCShareableContent…`. El ayudante corre en segundo plano sin `NSApplication`, así que esa lista puede quedar vieja tras conectar o desconectar monitores.

Cambios:
- En `capture` de `setup.ts`: quita `panel.hide()` y la espera de 180 ms. Si la barra estaba visible, sigue visible; la imagen no la incluye.
- El proceso principal decide la pantalla **en el instante del evento** (`holdStart`, `doubleTap`, `⌥ ⇧ Espacio`, opción Capturar del menú de adjuntos) con `screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).id`. En macOS ese id es el `CGDirectDisplayID`. Pásalo al ayudante como `displayId`.
- Ayudante: captura el display con ese id (`content.displays.first { $0.displayID == id }`). Si no lo encuentra, usa el display bajo `CGEvent(source: nil)?.location` con `CGGetDisplaysWithPoint` y, como último recurso, `CGMainDisplayID()`. Ancho y alto en píxeles reales del display (`CGDisplayCopyDisplayMode(id)?.pixelWidth/pixelHeight`), con la misma calidad que hoy. No uses `NSScreen`. Quita el código que queda sin uso.
- Sigue excluyendo J7 por pid como hoy.

**Q4 · Hex empieza a grabar sin esperar la captura**
- Hoy `flows.begin()` (`flows.ts:41-48`) espera la captura y su normalización. Después `hex.begin()` corre tres procesos en serie (`settings get`, `settings set`, `dictation start`). El inicio de la frase se puede cortar.
- Nuevo: al empezar, la captura y `hex.begin()` arrancan **a la vez**. La onda aparece apenas Hex graba; la captura se adjunta cuando llega, en cualquier orden.
- Mantén todo lo que ya cubren los tests: cancelación por `generation`, `recording`, código 3 (Hex cerrado → `hex.start()` y reintento), código 5 (Hex ocupado), soltar la tecla antes de que Hex empiece (`released`), dictado sin permiso de pantalla y `holdCancel` que quita la captura.
- En `hex.ts`, `dictation start` no espera a `hideIndicator`: lánzalos juntos. Si eso hace que el HUD de Hex parpadee de forma visible, deja el orden de hoy y anótalo.

**Se comprueba:**
- Tests en `tests/capture.test.ts`: captura y Hex en paralelo, en ambos órdenes de llegada, con cancelación en medio, códigos 3 y 5.
- `npm run build:helper` compila. Prueba real: con dos pantallas (si hay), `⌥ ⇧ Espacio` con el mouse en cada una adjunta la pantalla correcta. Con J7 visible y 📌, la captura no muestra J7.

---

## Etapa 9c

**Q5 · Semáforo rojo, amarillo y verde**
- Hoy hay un solo punto gris a la izquierda (`.hide-dot`, `src.tsx:413`) y un botón de llenar a la derecha con textos escritos en el componente (`src.tsx:426`).
- Nuevo: un grupo `.traffic-lights` en la esquina superior izquierda de `.window-bar`, como en macOS. Reemplaza a `.hide-dot`.
  - Tres círculos de 12 px, separados 8 px. Rojo `#FF5F57`, amarillo `#FEBC2E`, verde `#28C840`, cada uno con un borde fino un poco más oscuro.
  - Al pasar el puntero sobre el grupo aparecen los íconos: `×`, `−`, y `⤢` (o `⤡` si está llena). Son íconos de lucide de unos 8 px en negro con alfa ~0.5.
  - Si la ventana no tiene el foco, los tres se ven grises, como en macOS.
  - Solo aparecen en el modo expandido (la barra ya es `inert` en compacto).
- 🔴 **Rojo:** esconde J7 (`window.j7.hide()`), igual que hoy.
- 🟡 **Amarillo:** pliega la tarjeta a la barra compacta **sin perder el chat**.
  - Hoy `expanded = !!(chat.messages.length || selector || historyOpen)` (`src.tsx:197`). Agrega un estado `collapsed`: `expanded` es falso mientras esté plegada. Plegar también cierra el historial y el selector.
  - Se vuelve a expandir el mismo chat al hacer clic en la caja o al escribir, al enviar, al abrir historial o selector, o al volver a mostrar J7 después de esconderlo.
  - Una respuesta que llega mientras está plegada no la expande.
- 🟢 **Verde:** llenar el área visible / volver al tamaño anterior (`window.j7.toggleFill()`, `⌃⌘F`). Se quita el botón de llenar de la derecha.
- Títulos y `aria-label` de los tres en `strings.ts`, con el atajo en el del verde.
- El vidrio y la zona que recibe clics siguen a la tarjeta al plegar y desplegar sin saltos.

**Se comprueba:**
- Actualiza `tests/e2e/window-controls.spec.ts`: rojo esconde, amarillo pliega y un clic en la caja vuelve al mismo chat, verde llena y vuelve.
- Deja capturas del semáforo en reposo, con hover y sin foco en `docs/evidence/` (tema claro y oscuro).

---

## Etapa 9d

**Q6 · No se pierde el borrador ni los adjuntos al reabrir**
- `show()` calcula `resume = clock.shouldResume(!!chatId)` (`window.ts:181`). Si aún no enviaste nada, `chatId` es `null`, `resume` sale falso y el renderer borra el borrador y los adjuntos (`src.tsx:145`).
- Consecuencia: dos `⌥ ⇧ Espacio` seguidos en un chat nuevo pierden la primera captura. Eso contradice `docs/especificacion.md:64`.
- Nuevo: dentro de los 5 minutos, el borrador y los adjuntos se conservan aunque no haya chat. Pasados los 5 minutos, se limpian como hoy.
- Test: dos capturas seguidas en un chat nuevo dejan las dos adjuntas; un borrador sobrevive a esconder y mostrar.

**Q7 · Errores que mencionan «Antigravity»**
- En `runtime.ts:119`, `/no longer supported|Antigravity/i` convierte cualquier error con la palabra «Antigravity» en el aviso viejo de Gemini CLI.
- Deja solo el mensaje real de Gemini CLI. Test: un error de Antigravity no se clasifica como `unsupported`.

**Q8 · OpenCode se reconecta si se corta su stream**
- Si el `pump` SSE (`opencode.ts:225-256`) termina o falla sin que lo abortemos, `this.url` sigue puesto. El siguiente `connect()` sale en la línea 188 y el turno queda colgado.
- Al terminar el `pump` por su cuenta, limpia el estado de conexión (`url`, `authorization`, `streamController`, `pump`) para que el próximo turno reconecte.
- Test en `tests/opencode-service.test.ts`.

**Q9 · Cancelar el dictado no detiene Hex dos veces**
- En `flows.ts:50`, `await this.hex.stop()` se salta la deduplicación de `this.stop()` y pone `recording = false` aunque ya haya empezado una grabación nueva.
- Usa `this.stop()` y no toques `recording` si `generation` ya cambió. Test.

**Q10 · Pegar texto normal funciona como siempre**
- `onPaste` (`src.tsx:485-490`) siempre hace `preventDefault`. Pega el texto recién cuando vuelve la llamada al proceso principal, así que el cursor salta al final y `⌘ Z` no lo deshace.
- Intercepta solo si el portapapeles trae archivos o imágenes (`clipboardData.types` incluye `Files` o un `image/*`). Con solo texto, deja que el navegador pegue solo.
- Comprueba a mano los tres casos: texto, archivo copiado en Finder y captura copiada con `⌃⌘⇧4`.

**Q11 · La vista previa de un adjunto no esconde la barra**
- `previewFile` y su aviso de error (`attachments/ipc.ts:57`) no activan `panel.suppressHide`.
- **Verifica primero** si un clic dentro de la vista rápida de macOS esconde la barra. Si la esconde, evítalo mientras la vista previa esté abierta. Si no, anótalo y no cambies nada.

**Q12 · Ajustes no relanza los programas en cada clic**
- `settings-view.tsx:18` refresca en cada `focus` de la ventana, y `settings:refresh` (`settings-window.ts:67`) fuerza `catalog.refresh(true)`, que vuelve a revisar Claude, Codex, Antigravity y OpenCode.
- Al recuperar el foco, refresca como máximo una vez cada 30 s y nunca si ya hay un refresco en curso.
- El botón o acción explícita de refrescar sigue forzando.

**Q13 · Menos trabajo del renderer mientras responde**
- `src.tsx:242`: el `MutationObserver` sobre `document.body` usa `subtree: true`. `.media-overlay` es hijo directo de `body` (`createPortal` en `MessageImage.tsx:10`), así que basta `subtree: false`.
- `src.tsx:207-212`: `pointerMoved` se envía en cada `mousemove`. Limítalo a uno por cuadro (`requestAnimationFrame`); `mouseleave` sigue inmediato.
- Los deltas del chat pasan por un `setTimeout` de 34 ms (`src.tsx:118-135`) y después por `DeltaBatcher` con `requestAnimationFrame` (`store.ts`). Deja una sola capa de agrupación sin perder eventos ni su orden.
- `History` recibe `revision={chat.messages}` (`src.tsx:432`) y vuelve a consultar SQLite con cada token. Pásale algo que cambie solo cuando cambia la lista: chat nuevo, título o mensaje terminado.
- Comprueba con la medición de `scripts/verify/stage8c.mjs` que no empeora.

**Q14 · El ayudante no despierta a J7 con cada clic del Mac**
- `main.swift:174-175` emite `pointerDown` por cada clic en cualquier app, aunque J7 esté escondido.
- Agrega un comando para activar o desactivar ese aviso. El proceso principal lo activa al mostrar la barra y lo desactiva al esconderla.
- La detección de clic fuera (`Panel.pointerDown`) tiene que seguir funcionando igual.

**No se tocan** (revisados y descartados): la mutación de `settings.value.sizes` durante el gesto (es a propósito), el `.catch` de títulos (`generateTitle` ya no rechaza), el tema de `VoiceWave` (`nativeTheme.themeSource` ya fija `prefers-color-scheme`) y los `nil` de `glass.mm` (en Objective‑C no se cae).
