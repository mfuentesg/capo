# Capo web: review de UX y diseño

Fecha: 30-12-2026. Rama revisada: `feat/song-sections` (`bcc4b89`). La app iOS queda fuera.

**Cómo leer la evidencia**

- **[P]** lo vi o lo medí en pantalla, en un entorno local con datos de prueba.
- **[C]** lo inferí del código y no lo reproduje.
- Severidad: **Alta** bloquea o confunde una tarea principal; **Media** agrega fricción frecuente; **Baja** es pulido.
- Esfuerzo: **S** menos de un día, **M** de uno a tres días, **L** más de tres días. Son estimaciones de trabajo para una persona.

---

## 1. Resumen

### Diagnóstico

La vista de canción es buena: acordes legibles, secciones por color, transposición personal, diagrama al tocar un acorde, autoscroll. El modo oscuro está mejor resuelto que el claro. El problema está en lo que rodea a esa vista:

1. **Los controles se estorban entre sí.** En escritorio, el botón del borrador de playlist tapa por completo los controles de transposición y autoscroll.
2. **El layout de dos paneles no funciona entre 768 px y unos 1340 px.** Ahí están las tablets, el dispositivo natural en un atril, y muchos notebooks.
3. **Administrar pesa más que tocar.** El detalle de una playlist muestra privacidad y archivado antes que las canciones.
4. **Hay dos o tres caminos para lo mismo** (contexto, editar, agregar a playlist, salir de un equipo) y ninguno es claramente el principal.
5. **La interfaz en español está a medio traducir**, y algunos textos dicen algo que no es cierto.

### Los 5 cambios de mayor impacto

| # | Cambio | Por qué primero | Esfuerzo |
|---|---|---|---|
| 1 | Una sola zona inferior: el borrador nunca se dibuja encima de los controles de la canción ([H1](#h1)) | Hoy, con una canción en el borrador, no se puede transponer en escritorio | S |
| 2 | Arreglar 768–1340 px: encabezado que se adapta y un solo panel en tablet vertical ([H2](#h2)) | "Agregar canción" queda cortado o invisible | S + M |
| 3 | La canción y la playlist abiertas tienen URL propia, y Atrás las cierra ([H3](#h3)) | En móvil, Atrás saca al usuario de la sección | M |
| 4 | Playlist con las canciones primero; compartir, archivar y eliminar pasan a acciones del encabezado ([H12](#h12)) | Es la pantalla que se usa en el ensayo | M |
| 5 | Crear canción en una pantalla, con la letra incluida ([H9](#h9)) | De 8 toques antes de escribir la letra a 2 | M |

Aparte, tres errores pequeños que conviene corregir ya: los diagramas de acordes con **las manos invertidas** ([H8](#h8)), las canciones "tocadas hoy" que en realidad **están programadas para el futuro** ([H6](#h6)) y el **titular cortado** de la landing en móvil ([H16](#h16)).

---

## 2. Hallazgos por área

### Estructura y navegación

<a id="h1"></a>
#### H1. El borrador de playlist tapa los controles de la canción · Alta · S

![El botón naranja cubre los controles](01-desktop-controles-tapados.webp)

- **Qué pasa [P]:** en escritorio, agregar una canción al borrador y abrir otra deja el botón "Agregar al playlist" justo encima de la barra de autoscroll y ajustes. Solo asoma un borde.
- **Causa:** los dos elementos usan `fixed bottom-6 right-4`; el borrador tiene `z-50` y los controles `z-20` (`features/playlist-draft/components/playlist-draft.tsx:247`, `features/lyrics-editor/components/lyrics-view.tsx:932`).
- En móvil no ocurre dentro de la hoja de canción, porque la hoja queda por encima (comprobado con el elemento bajo el toque). En la página `/dashboard/songs/[id]` debería ocurrir también **[C]**, porque el layout dibuja el borrador en todo el dashboard.
- **Por qué importa:** armar una playlist mientras se revisan canciones es el uso normal del borrador, y justo ahí se pierde la transposición.
- **Propuesta:** en escritorio, anclar el borrador al pie del **panel de lista**, que es donde se eligen las canciones. En la página de canción, ocultarlo.

<a id="h2"></a>
#### H2. Entre 768 y 1340 px el layout se rompe · Alta · S + M

![Tablet a 820 px](02-tablet-boton-cortado.webp)

**Qué pasa [P]:** el botón principal "Agregar canción" se sale del panel de lista y queda cortado.

| Ancho de ventana | Fin del botón | Fin del panel | Resultado |
|---|---|---|---|
| 768 | 439 px | 268 px | Invisible |
| 820 | 439 px | 287 px | Se ve un borde naranja de 6 px |
| 1024 | 468 px | 358 px | Se ven unos 48 px |
| 1180 | 468 px | 413 px | Cortado |
| 1280 | 468 px | 448 px | Cortado al final |
| 1366 | 468 px | 478 px | Correcto |

Además, a 820 px:

- El artista desaparece de cada fila porque la etiqueta del equipo ocupa la línea.
- El buscador muestra "Buscar cancio".
- En una playlist que contiene una canción de título largo, el panel de detalle se desborda: "Agregar canciones", "Archivar" y la X de cada fila quedan fuera de la pantalla (x = 943 en una ventana de 820). Con títulos cortos no pasa.

**Causa:** los paneles van en porcentaje (`35%`, mínimo `25%`; `features/songs/components/songs-client.tsx`, `features/playlists/components/playlists-client.tsx:344`), pero el encabezado cambia de disposición con `sm:`, que mira la ventana y no el panel.

**Propuesta:**

1. **S:** encabezado con *container queries* (`@container`), o "Importar" reducido a ícono. `min-w-0` en la cadena del detalle de playlist para que el título se trunque.
2. **M:** subir el corte de dos paneles de `md` a `lg`. En tablet vertical, lista a pantalla completa y canción a pantalla completa. Mínimo de 360 px para la lista en `lg`.

<a id="h3"></a>
#### H3. Abrir una canción o playlist no deja rastro en la URL · Alta · M

![A la izquierda la canción abierta; a la derecha, después de Atrás](20-atras-sale-de-la-seccion.webp)

- **Qué pasa [P]:** entré a Playlists, luego a Canciones y abrí una canción. La URL no cambió. Atrás me llevó a **Playlists**, no a la lista de canciones. La hoja ocupa toda la pantalla y parece una página, así que el usuario espera que Atrás la cierre.
- También **[P]**: después de editar la letra, volver lleva a la lista sin la canción abierta.
- **Por qué importa:** Atrás es el gesto más usado en Android y en Safari. Tampoco se puede recargar ni copiar el enlace a lo que se está viendo.
- **Causa:** la selección vive en `useState` (`songs-client.tsx`, `playlists-client.tsx`).
- **Propuesta:** `/dashboard/songs?song=<id>` y `/dashboard/playlists?playlist=<id>&song=<id>`, con `history.pushState` al abrir y retroceso al cerrar. Next.js integra `pushState` con `useSearchParams`, así que no hace falta una ida al servidor por canción, algo importante dada la latencia a São Paulo.

#### H4. La navegación móvil esconde tres destinos y duplica el filtro · Media · M

![Biblioteca, filtros, menú y filtro de contexto en móvil](05-biblioteca-movil.webp)

- **Qué pasa [P]:** cambiar de sección cuesta 2 toques (☰ y destino). El menú abre con "Filtrar vista", que repite la píldora "Todo" que ya está visible en el encabezado.
- La barra superior muestra a la vez menú, logo, contexto y avatar, y deja la primera canción a 238 px del borde.
- "Todo" es una etiqueta vaga: no dice de qué. En Acordes, Ajustes e Invitaciones también aparece, aunque ahí no filtra nada visible.
- **Propuesta:** barra inferior con Canciones, Playlists y Equipos; sin menú ☰. La píldora queda solo en Canciones y Playlists, y dice "Todas", "Mías" o el nombre del equipo. Acordes pasa al menú del avatar (ver [sección 3](#nav)).

### Biblioteca

<a id="h5"></a>
#### H5. Los estados vacíos hablan de una búsqueda que nadie hizo · Alta · S

![Estados vacíos en móvil](03-estados-vacios.webp)

- **Qué pasa [P]:** un usuario nuevo entra por primera vez y lee "No se encontraron canciones. Prueba con otro término de búsqueda". Lo mismo en Playlists. En escritorio, el panel derecho agrega "Selecciona una canción", que no existe.
- `song-list.tsx:137-138` y `playlist-list.tsx:88` usan siempre el mismo texto. Equipos ya distingue los dos casos (`teams-empty-state.tsx:21`), aunque titula "No se encontraron equipos".
- **Propuesta:** separar dos casos.
  - *Sin canciones:* "Tu biblioteca está vacía", con botones **Pegar letra con acordes** e **Importar de CifraClub**, y un enlace "Agregar una canción de ejemplo".
  - *Sin resultados:* "Nada coincide con «zzzz»", con un botón que limpie búsqueda y filtros.
  - Si hay una invitación pendiente, mostrarla aquí ([H14](#h14)).

<a id="h6"></a>
#### H6. "1× · today" es falso y además ocupa espacio · Alta · S

- **Qué pasa [P]:** canciones que solo están en una playlist del **11-01-2027** aparecen como tocadas "today" el 30-12-2026. `lib/format-relative-time.ts:13` devuelve `"today"` para cualquier fecha futura, y `song-frequency.ts:29` cuenta playlists que aún no ocurren.
- `isRecentlyPlayed` compara con la misma resta, así que una fecha futura también puede contar como repetición reciente **[C]**.
- **Por qué importa:** la función existe para no repetir canciones. Con datos falsos, lleva a descartar canciones que no se han tocado.
- **Propuesta:** contar solo playlists con fecha pasada o de hoy. Para las futuras, "Programada 11 ene". Mostrar la insignia solo cuando advierte algo, y no "1×" en todas las filas.

#### H7. Cada fila compite consigo misma · Media · M

![Biblioteca en escritorio](06-biblioteca-escritorio.webp)

- **Qué pasa [P]:** cada tarjeta lleva hasta siete elementos: botón +, título, artista, etiqueta de dueño, tonalidad, BPM con animal y frecuencia, más las etiquetas. En 844 px de alto caben menos de seis canciones.
- El BPM rápido va en rojo, el color de error. Una canción sin tempo muestra "0 BPM".
- El botón **+** es el elemento más fuerte de la fila y no explica qué hace. Muchos esperarán "agregar canción".
- **Propuesta:** fila de dos líneas, de unos 64 px. Título y tonalidad arriba; artista, BPM y equipo abajo, en gris. Sin animales ni colores por tempo. Etiquetas solo si se filtra por ellas o si hay espacio. La selección múltiple se activa con "Seleccionar" o con una pulsación larga.

### Ver y tocar una canción

<a id="h8"></a>
#### H8. "Mano derecha" y "Mano izquierda" están invertidas · Alta · S

![Diagrama estándar por defecto, y el resultado de elegir Mano derecha](19-acorde-diagramas.webp)

- **Qué pasa [P]:** el valor por defecto es "Mano izquierda" y muestra el diagrama estándar para diestros (C = x32010). Al elegir **"Mano derecha"**, los diagramas salen **en espejo**: es la vista de una persona zurda.
- Posible origen: el valor se refiere a la mano que pisa las cuerdas, pero nadie lo lee así. El propio ícono de la opción dibuja como espejo a la izquierda (`chord-hand-settings.tsx:11-14`), al revés de lo que ocurre en la práctica.
- **Propuesta:** renombrar a "Diestro (estándar)" y "Zurdo (en espejo)", con una miniatura real de un acorde. Conservar los valores guardados y cambiar solo etiquetas e íconos, para no alterar la vista de quien ya eligió.

#### H8b. Transponer está escondido y no dice en qué forma se toca · Alta · M

![Vista de canción en móvil](08-cancion-movil.webp)

- **Qué pasa [P]:** lo que más se usa en un ensayo (transponer, capo, tamaño) está detrás de un ícono de ajustes de 32 px. Autoscroll, que se usa menos, ocupa la barra. El panel tapa casi toda la letra, así que no se ve el efecto del cambio.
- Con +2 y capo 1, el encabezado dice "F#m → G#m", pero los acordes en pantalla son las formas para tocar con capo. Falta decir qué tonalidad **suena** y con qué **forma** se toca.
- La grafía se mezcla: con +4 y capo 2 vi `E/G#` junto a `Gbm7`. Un músico espera `F#m7`.
- El número junto al autoscroll ("26") no tiene unidad ni explicación.
- **Propuesta:** una barra con lo esencial: `− Tono G +`, `Capo 2`, `Aa`, `▶`. Al tocar el tono, un panel bajo que deje ver la letra: "Suena en A · Formas de G con capo 2". Elegir sostenidos o bemoles según la tonalidad de destino. Autoscroll en pasos simples (0,5×, 1×, 1,5×).

#### H8c. Acciones de la canción inconsistentes según por dónde se entra · Media · M

| Entrada | Editar letra | Etiquetas | Menú ⋮ | Referencia ChordPro |
|---|---|---|---|---|
| Biblioteca (panel u hoja) | En ⋮, abre otra página | Solo lectura | Sí | No |
| Página de canción | Lápiz y también en ⋮ | Editable | Sí | Sí |
| Desde una playlist | Lápiz | Editable | No; ícono de ajustes que abre "Editar detalles" | No |

- **Qué pasa [P]:** la misma pantalla cambia sus acciones sin motivo visible. El panel de la biblioteca es `readOnly` siempre, incluso para el dueño (`song-lyrics-panel.tsx`).
- Al editar en móvil, el artista queda reducido a "C" porque cinco botones ocupan la fila.
- El editor tiene "Mover acordes ±1 semitono", que **modifica la canción para todos**, mientras "Transportar" es personal. Nada lo advierte.
- **Propuesta:** un solo conjunto: **Editar** visible y el resto en ⋮. La referencia ChordPro, solo dentro del editor. Renombrar a "Cambiar la tonalidad guardada" y explicar que afecta al equipo.

#### H8d. Partes de la canción (función nueva) · Media · M

![Diálogo de partes y vista de canción](10-partes-de-la-cancion.webp)

- **Lo bueno [P]:** detectó bien intro, versos, pre-coro, coro, interludio, puente y final, y el orden con repeticiones.
- **No explica para qué sirve.** El comentario del código dice que son las partes que reciben otras apps (`song-sections-dialog.tsx`), pero el usuario solo ve una copia de la letra sin acordes.
- **La vista y el diálogo no coinciden [P]:** con `{comment: Intro}`, la vista muestra una caja "COMENTARIO / Intro" y el diálogo, una parte "Intro". Con `{start_of_prechorus}`, el diálogo dice "Pre-coro" y la vista no muestra ningún título, porque `song-pipeline.ts:80` solo reconoce `start_of_pre_chorus`.
- **No es accionable:** si una parte está mal, hay que cerrar, buscar "Editar letra" y encontrar la línea.
- Los nombres salen siempre en español (`DISPLAY` en `song-sections.ts`), también con la interfaz en inglés **[C]**.
- **Propuesta:**
  1. Que vista y diálogo compartan el mismo reconocimiento de partes.
  2. Llevar las partes a la vista: una fila `Intro · V1 · V2 · Pre · Coro · Puente` que **salta** a cada parte. Eso sirve al tocar.
  3. Mover el diálogo actual a "Vista previa para otras apps", junto a los tokens de API, con un botón "Corregir en la letra".

### Crear y editar

<a id="h9"></a>
#### H9. Crear una canción pide lo secundario y posterga la letra · Alta · M

![Crear e importar en móvil](07-crear-cancion-movil.webp)

- **Qué pasa [P]:** el formulario exige título, artista, tonalidad y BPM. "Enviar" queda deshabilitado sin decir qué falta. Luego aparece "Esta canción aún no tiene letra" **sin botón**: hay que abrir ⋮ y elegir "Editar letra" ([captura](03-estados-vacios.webp), cuarta pantalla).
- En móvil, el selector de tonalidad **se monta sobre el campo PPM** y tapa el inicio del valor.
- El BPM viene en 120. Quien no lo cambie guarda un dato inventado que luego alimenta los filtros y el autoscroll.
- "Enviar" no es el verbo correcto para guardar.
- En escritorio, la lista muestra una tarjeta fantasma vacía con "0 BPM" y bloquea el resto.
- **Propuesta:** una pantalla con título y un área grande para pegar la letra. Detectar acordes sobre la letra (ya existe el conversor de la varita) y sugerir la tonalidad. Artista, tonalidad y BPM opcionales, en "Detalles". Botón **Guardar**. "Importar de CifraClub" entra aquí como opción y deja de competir en el encabezado.

#### H10. El editor habla en ChordPro · Media · M

- **Qué pasa [P]:** la barra tiene cuatro íconos sin texto (ojo, varita, nota musical, libro). La varita y la nota no se entienden sin probarlas, y en táctil no hay tooltip.
- El campo muestra `{start_of_verse: Verso 1}` a personas que solo quieren pegar una letra.
- **Propuesta:** convertir automáticamente al pegar, con "Deshacer" en el aviso. Dejar **Editar | Vista previa** como selector con texto. Importar, convertir y ayuda van en ⋮.

### Playlists y borrador

#### H11. Dos mecanismos para llenar una playlist · Media · M

![Borrador: selección, panel y confirmación](13-borrador-playlist.webp)

- **Qué pasa [P]:** desde Canciones se arma un "borrador" y desde Playlists se usa "Agregar canciones". Son dos interfaces para lo mismo.
- El borrador **se pierde al recargar**. "Limpiar" lo borra sin deshacer **[C]**.
- Con canciones del equipo, propone guardar en **Personal**. Así se crean playlists que el equipo no ve.
- El campo de nombre queda al final y sin etiqueta.
- **Propuesta:** convertirlo en una **selección** simple. Barra al pie de la lista: "3 seleccionadas · Agregar a…". Destinos: las playlists próximas primero y "Nueva playlist". Si todas las canciones son de un equipo, preseleccionarlo. Guardar la selección en `sessionStorage`.

<a id="h12"></a>
#### H12. En una playlist, las canciones están al final · Alta · M

![Playlist en móvil](11-playlist-movil.webp)
![Playlist en escritorio](12-playlist-escritorio.webp)

- **Qué pasa [P]:** el título "Canciones" aparece a 556 px en móvil y a 684 px en escritorio. Antes hay detalles, privacidad, URL y archivado. En un teléfono de 844 px se ven dos canciones.
- "URL pública" muestra solo el código, no una URL.
- Archivar está en la fila de la lista y otra vez dentro. "Zona de peligro" cierra cada playlist.
- Al abrir una canción sí hay anterior/siguiente y deslizamiento, lo que está muy bien, pero nada anuncia un "modo tocar".
- **Propuesta:** encabezado compacto con nombre y fecha, y dos botones: **Tocar** (abre la primera canción) y **Compartir**. Después, la lista. Archivar y eliminar, en ⋮. Ver boceto en la [sección 3](#playlist).

#### H13. Las playlists se ordenan por creación, no por fecha · Media · S

- **Qué pasa [P]:** el orden fue 11-01-2027, 20-11-2026, sin fecha, 14-02-2027, 30-12-2026, 04-01-2027. La del día siguiente no destaca. Se ordena por `created_at` (`playlistsApi.ts:136`).
- La fecha corta usa el idioma del navegador y no el de la app (`lib/utils.ts:39,45`). El servidor escribe `1/11/2027`, el navegador `11-01-2027`, y eso produce un **error de hidratación** en Playlists. Lo reproduje en claro, en escritorio, móvil y tablet. En inglés, `1/11/2027` además se puede leer como 1 de noviembre.
- **Propuesta:** secciones "Próximas" (la más cercana primero), "Sin fecha" y "Pasadas" (plegada). Formato "dom 4 ene", con el idioma de la app pasado de forma explícita.

### Compartir, equipos e invitaciones

![Playlist compartida](14-compartida.webp)

**Lo que funciona bien [P]:** la página compartida es la pantalla más clara de Capo. Lista limpia, sin cuenta, con navegación entre canciones y un buen mensaje para enlaces caídos. Conviene usarla de modelo para el detalle interno de playlist.

#### H13b. Detalles de la página compartida · Baja · S

- "Lista compartida" y "Público" dicen lo mismo a quien ya abrió el enlace. Basta con la fecha y el número de canciones.
- El dueño no tiene un enlace claro para volver a la playlist en su panel.
- La barra superior de esta vista no incluye Acordes, a diferencia del resto (`shared-navbar.tsx:25`) **[C]**.

<a id="h14"></a>
#### H14. La invitación pierde el contexto · Alta · S + M

![Invitada nueva, aceptar y enlace sin sesión](16-invitaciones.webp)

- **Qué pasa [P]:** quien abre un enlace de invitación sin sesión llega a la **landing de marketing**, sin mención del equipo ni de la invitación. `LOGIN_PATH` es `"/"` (`lib/supabase/constants.ts:7`). El token sí se guarda en una cookie.
- Quien ya tiene cuenta y una invitación pendiente entra a Canciones y no ve ningún aviso. Está en avatar → Invitaciones.
- Al aceptar, la pantalla queda en "No hay invitaciones pendientes", sin llevar al equipo.
- **Propuesta:**
  1. **S:** enviar las rutas protegidas a `/login`, y mostrar ahí "Te invitaron a un equipo. Entra para aceptar".
  2. **S:** al aceptar, ir a Canciones con ese equipo filtrado.
  3. **M:** punto en el avatar y tarjeta en Canciones cuando hay pendientes. Con eso, la página de Invitaciones puede ser una sección dentro de Equipos.

#### H15. Salir de un equipo: tres controles para una decisión · Media · S

![Detalle de equipo](15-equipo-escritorio.webp)

- **Qué pasa [P]:** la persona dueña lee "debes transferir la propiedad antes de salir" junto a un botón rojo **Salir** activo. El código muestra que ese botón abre un diálogo que transfiere y sale a la vez (`team-danger-zone.tsx:115-160`) **[C]**. Debajo hay otro "Transferir". El ícono de salir también está en la tarjeta de la lista.
- "Miembros 3" cuenta la invitación pendiente; la lista de equipos dice "2 Miembros".
- La zona de peligro ocupa tanto como los miembros. En móvil, sus descripciones salen cortadas, justo donde se explican las consecuencias.
- **Propuesta:** "Transferir o salir…" como una sola acción. Quitar el ícono de la tarjeta. Contar solo miembros reales. No truncar textos de acciones destructivas.

### Entrada, ajustes y feedback

<a id="h16"></a>
#### H16. Landing: el titular se corta en móvil · Alta · S

![Landing y login en móvil](04-landing-movil-y-login.webp)

- **Qué pasa [P]:** el `h1` termina a 425 px en pantallas de 320, 360 y 390 px. Se lee "Perfectament". También se cortan el párrafo, el segundo botón y las etiquetas. No hay scroll horizontal, así que el texto cortado no se puede alcanzar.
- **Causa:** `text-6xl` fijo como base (`landing-page.tsx:175`).
- **Propuesta:** `text-4xl` como base, o `clamp()`, y permitir que los botones pasen a otra línea.

#### H17. Login: dos de los tres métodos no existen · Media · S

- **Qué pasa [P]:** GitHub y correo aparecen deshabilitados con "Próximamente" y ocupan más espacio que Google, la única opción real. Los seis íconos de colores del pie no hacen nada.
- **Propuesta:** dejar solo Google. Si un método no está listo, no se muestra.

#### H18. Ajustes: 12 paletas y 12 fuentes antes que el idioma · Media · S

![Ajustes de apariencia](18-ajustes-apariencia.webp)

- **Qué pasa [P]:** para cambiar tema, idioma u orientación de acordes hay que pasar 24 tarjetas de decoración. Las pestañas están en inglés y, en móvil, "Account" queda cortada.
- Con 12 paletas en claro y oscuro hay 24 combinaciones cuyo contraste hay que cuidar. La paleta por defecto en claro ya falla (sección 4).
- **Propuesta:** orden: Idioma, Tema, Diagramas y, al final, Personalizar (plegado). Dejar 4 paletas y 3 fuentes, manteniendo las que alguien ya use. "Sorpréndeme" puede quedarse ahí, no en el menú del avatar.

![Pestañas de ajustes en móvil](17-ajustes.webp)

#### H19. No se puede enviar feedback desde la app · Media · S

- **Qué pasa [C]:** `FeedbackForm` solo se usa en la landing, y `/` redirige a Canciones a quien tiene sesión. Los usuarios reales no pueden enviarlo sin cerrar sesión.
- **Propuesta:** "Enviar comentarios" en el menú del avatar, con el correo ya completado.

---

## 3. Simplificación

### Flujos: hoy y propuesto

Cuento toques en móvil. Enfocar un campo cuenta como uno; escribir no cuenta.

| Flujo | Hoy | Propuesto |
|---|---|---|
| Crear canción hasta poder escribir la letra | **8**: Agregar, título, artista, abrir tonalidad, elegir, Enviar, ⋮, Editar letra | **2**: Agregar, área de letra |
| Cambiar de sección | **2**: ☰, destino | **1**: barra inferior |
| Subir un tono desde la canción | **3**: ajustes, +, + (con la letra tapada) | **2**: +, + (con la letra visible) |
| Empezar a tocar una playlist | **2**, más buscar la lista bajo los ajustes | **2**: playlist, Tocar |
| Compartir una playlist privada ya abierta | **2**: interruptor, Copiar | **2**: Compartir, Copiar enlace, sin ocupar la pantalla |
| Ver mis invitaciones | **2**, y hay que saber que existen | **0**: aviso en Canciones |
| 3 canciones a una playlist nueva | **6**: 3 veces +, abrir borrador, nombre, Agregar | **6**, sin perder la selección y con el equipo correcto |

<a id="nav"></a>
### Navegación

| Hoy | Propuesto |
|---|---|
| ☰ con filtro y 4 destinos | Se elimina |
| Píldora "Todo" en todas las páginas | Solo en Canciones y Playlists: "Todas / Mías / Equipo" |
| Acordes en la navegación principal | Menú del avatar, y enlace desde el diagrama de cada acorde |
| Invitaciones como página aparte | Sección en Equipos, más un aviso |
| Tema y "Sorpréndeme" en el avatar | Tema se queda; "Sorpréndeme" pasa a Ajustes |
| Feedback solo en la landing | Menú del avatar |

```
MÓVIL: biblioteca
┌──────────────────────────────┐
│ Canciones        [Todas ▾] ◯ │
│ ┌──────────────────────┐ [+] │
│ │ 🔍 Buscar            │     │
│ └──────────────────────┘     │
│ Tono ▾   Tempo ▾   Etiqueta ▾│
├──────────────────────────────┤
│ La luz que rompe…          G │
│ Comunidad del Valle · 72     │
├──────────────────────────────┤
│ Sublime gracia             C │
│ John Newton · 68 · Banda     │
├──────────────────────────────┤
│            …                 │
├──────────────────────────────┤
│ [ 3 elegidas · Agregar a… ]  │  ← solo al seleccionar
├──────────────────────────────┤
│  Canciones  Playlists Equipos│
└──────────────────────────────┘
```

La barra inferior y la barra de selección se apilan; nunca flotan sobre otra cosa. Con la canción abierta, la barra inferior no se muestra. Debe usar fondo sólido, sin `backdrop-blur`, según las reglas móviles del proyecto.

### Vista de canción

```
┌──────────────────────────────┐
│ ←  La luz que rompe…   ✎  ⋮  │
│    Comunidad del Valle · 72  │
│ Intro V1 V2 Pre CORO Puente  │  ← salta a cada parte
├──────────────────────────────┤
│ VERSO 1                      │
│ G              D/F#          │
│ Cuando la noche cae sobre…   │
│            …                 │
├──────────────────────────────┤
│ − G +  │ Capo 0 │ Aa │ ▶     │
│ ‹  2 de 7  Sublime gracia  › │  ← solo en playlist
└──────────────────────────────┘

Al tocar el tono (panel bajo, la letra sigue visible):
┌──────────────────────────────┐
│ Suena en A                   │
│ Formas de G · capo 2         │
│ [−]  +2 semitonos  [+]       │
│ Solo tú ves este cambio      │
└──────────────────────────────┘
```

<a id="playlist"></a>
### Detalle de playlist

```
┌──────────────────────────────┐
│ ←  Domingo 4 de enero     ⋮  │  ⋮ Editar · Archivar · Eliminar
│    dom 4 ene · 7 canciones   │
│ [ ▶ Tocar ]   [ Compartir ]  │
├──────────────────────────────┤
│ ⠿ 1 La luz que rompe…     G  │
│ ⠿ 2 Sublime gracia        C  │
│ ⠿ 3 Aunque la noche…    F#m  │
│ + Agregar canciones          │
└──────────────────────────────┘

Compartir:
┌──────────────────────────────┐
│ Cualquiera con el enlace [●] │
│ …/shared/PRUEBA…    [Copiar] │
│ Permitir reordenar       [ ] │
└──────────────────────────────┘
```

### Tablet

```
Vertical (<1024): un panel          Horizontal (≥1024): dos paneles
┌────────────────────┐              ┌──────────┬─────────────────┐
│ Lista completa     │              │ Lista    │ Canción         │
│  → tocar abre la   │              │ mín. 360 │                 │
│    canción entera  │              │ px       │                 │
└────────────────────┘              └──────────┴─────────────────┘
```

### Qué eliminar o fusionar

- **Eliminar:** menú ☰, tarjeta fantasma al crear, GitHub y correo en el login, íconos de tempo, "Sorpréndeme" en el avatar, archivar repetido.
- **Fusionar:** borrador y "Agregar canciones"; Invitaciones y Equipos; "Transferir" y "Salir"; importar y crear.
- **Revisar como código sin uso [C]:** `SongDetail` (458 líneas) y `ActivityFeed` se exportan, pero no encontré ninguna pantalla que los use. `SongDetail` tiene otra versión de transposición y capo, lo que confunde al mantener.

---

## 4. Accesibilidad y consistencia visual

### Accesibilidad

| # | Problema | Evidencia | Severidad | Esfuerzo |
|---|---|---|---|---|
| A1 | **Las canciones no se abren con teclado.** El foco pasa de un "Add to playlist" al siguiente, nunca a la canción | [P] con Tab. `song-item.tsx` usa un `<div onClick>`; `playlist-item.tsx` sigue el mismo patrón [C] | Alta | S |
| A2 | Contraste bajo en claro (mínimo AA: 4,5) | [P] tabla siguiente | Alta | S |
| A3 | Controles sin nombre: filtros en móvil, invitar miembro en móvil, los dos interruptores de playlist, abrir enlace, engranaje de compartida | [P] | Alta | S |
| A4 | Zonas táctiles chicas: quitar etiqueta 14×14 px; controles flotantes 32×32; interruptores 32×18 | [P] | Media | S |
| A5 | La página de canción y la de equipo no tienen `h1` | [P] | Baja | S |
| A6 | Enlaces que contienen botones en la navegación: dos paradas de teclado por destino | [P] en el HTML, `nav-links.tsx` | Media | S |
| A7 | Nombres accesibles en inglés con la interfaz en español ("Add to playlist", "Remove Lentas tag", "Save") | [P] / [C] | Media | S |

Contraste calculado sobre los colores renderizados en claro. En degradados y transparencias el valor es aproximado:

| Elemento | Contraste |
|---|---|
| Etiqueta "Acústico" | 1,6 |
| Etiqueta "Apertura" | 1,7 |
| Pestaña activa de Ajustes | 2,6 |
| Etiqueta "Lentas" | 2,6 |
| BPM medio (verde) | 3,1 |
| Botón principal naranja | 3,2 |
| BPM rápido (rojo) | 3,4 |
| Texto gris sobre insignia | 4,0 |
| Acordes en un verso | 4,3 |

En oscuro casi todo pasa. Quedan justo por debajo los acordes de verso (4,4) y la etiqueta azul (3,8).

**Propuesta:** oscurecer `--primary` en claro hasta llegar a 4,5 con texto blanco. En las etiquetas, usar el color solo en un punto y dejar el texto en `foreground`. Así funciona con cualquier color que elija el usuario.

### Consistencia

- **Idioma [P].** Con la app en español aparecen: Profile, Appearance, Account, "Search teams...", Owner, Member, "Joined", "(you)", "Me", "today" y "Verified Shape". La validación de traducciones no los detecta porque están escritos en el código (`settings-client.tsx:21`, `teams-search.tsx:16`, `constants.ts:152`, `team-members-section.tsx:228-230`, `song-item.tsx:42`, `chord-diagram.tsx:469`). El generador de nombres de playlist también propone títulos en inglés [C].
- **BPM y PPM [P].** La lista dice BPM, y la canción y los filtros dicen PPM. Usar **BPM** en todo: es lo que dicen los músicos en español.
- **Vocabulario.** "Transportar", "semitonos" y "Mover acordes" para ideas cercanas. "Capo" y "cejilla" en la misma pantalla. "Buckets" en el texto del filtro de contexto. Elegir: Transponer, Capo, Equipo.
- **El color no tiene un significado estable [P].** El azul es canción, equipo, tonalidad, verso y también una etiqueta. El violeta es playlist, coro, acorde y capo. Dejar el color para las **secciones** de la letra y la acción principal; el resto, neutro.
- **Formas.** Botones principales en píldora en Canciones y Playlists, y rectangulares en Equipos. En los componentes conviven siete radios. Definir tres: control, tarjeta y píldora.
- **Textos diminutos.** Hay 41 usos de tamaños arbitrarios entre 9 y 12 px. Fijar 12 px como mínimo.
- **Jerarquía en claro.** Fondo, tarjeta y campo son grises casi iguales, y el buscador parece deshabilitado. Subir la tarjeta a casi blanco y dar al campo el mismo fondo que la tarjeta.

---

## 5. Roadmap

### Quick wins: una semana

1. Mover el borrador para que no tape los controles (H1).
2. Encabezado de lista que no se corte, y `min-w-0` en el detalle (H2, parte S).
3. Corregir Diestro y Zurdo (H8).
4. Frecuencia sin fechas futuras (H6).
5. Titular de la landing en móvil (H16).
6. Selector de tonalidad montado sobre PPM, y botón "Agregar letra" en la canción vacía (H9).
7. Estados vacíos de primera vez (H5).
8. Fecha con el idioma de la app, que también quita el error de hidratación (H13).
9. Textos sin traducir y BPM único.
10. Canciones abribles con teclado, controles con nombre y contraste (A1, A2, A3).
11. Login solo con Google y feedback en el menú (H17, H19).
12. Invitación a `/login` y salto al equipo al aceptar (H14, partes S).

### Siguiente iteración: dos a cuatro semanas

1. URL y botón Atrás para canción y playlist (H3). Va primero, porque los cambios de layout dependen de esto.
2. Detalle de playlist con las canciones primero (H12) y orden por fecha (H13).
3. Crear canción en una pantalla (H9).
4. Un panel en tablet vertical (H2, parte M).
5. Barra de tono, capo y tamaño (H8b).
6. Mismo reconocimiento de partes en la vista y el diálogo (H8d). Conviene resolver al menos el pre-coro antes de fusionar esta rama.

### Cambios mayores

1. Barra inferior y nueva navegación (H4).
2. Selección única en lugar del borrador (H11).
3. Salto entre partes al tocar (H8d).
4. Fila de canción más densa y sistema de color reducido (H7).
5. Reducir paletas y fuentes (H18).

**Cómo cuidar el bundle:** la barra inferior y la de selección viven en el layout, así que deben importar desde `lite`. El formulario con editor debe seguir cargando CodeMirror con `next/dynamic`; para la primera versión basta un `<textarea>`. Cualquier panel nuevo necesita `data-[state=closed]:pointer-events-none`, y `DrawerScrollArea` si tiene scroll.

---

## 6. Alcance y límites

**Entorno.** El Supabase local de otro proyecto ocupaba los puertos habituales, así que levanté uno aparte para Capo, con usuarios y datos ficticios. No usé ni modifiqué producción ni el código de la app. Recorrí la app con Chrome sin ventana y un perfil temporal, a 390, 820 y 1440 px, y medí además el encabezado en otros anchos.

**Un riesgo que encontré al preparar el entorno [C]:** el trigger `send_invitation_email` usa la función de **producción** cuando no se define `app.edge_function_url` (`20261228160918_point_invitation_trigger_at_new_project.sql`). Invitar a alguien desde un entorno local puede enviar un correo real. En mi copia reemplacé esa URL antes de crear datos. Recomiendo que, sin configuración, no envíe nada.

**No pude probar:**

- Inicio de sesión real con Google. Entré con usuarios de prueba creados por API.
- Envío de correos de invitación.
- Importar desde CifraClub: vi el diálogo, pero no hice la importación.
- Reordenar arrastrando, edición de invitados, cambios en tiempo real y uso sin conexión.
- Safari, iOS o Android reales, y lectores de pantalla.
- Transferir canciones o propiedad, eliminar cuenta o equipo, crear tokens y enviar feedback.
- Velocidad: era un servidor de desarrollo, así que no saco conclusiones.
- Las otras 11 paletas. El contraste medido es solo de la paleta por defecto.
- La interfaz en inglés.

El modo oscuro lo revisé en landing, login, listas, canción, acordes y compartida, pero no en todos los diálogos. No hubo pruebas con usuarios: las prioridades son criterio de diseño y conviene validarlas con dos o tres músicos en un ensayo.
