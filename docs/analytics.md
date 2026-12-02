# Analytics (Mixpanel)

`js/analytics.js` mide el comportamiento **después** de aterrizar: qué case abre el visitante, hasta dónde lee y si contacta. Complementa a `tracker.js`/`go.html` (EmailJS = aviso de la visita en el momento), no los reemplaza. Contexto y motivación: v4 de `private/spec-targeted-links.md`.

Cargado con `defer` en `index.html`, `cases/case-v3.html` y `404.html`.

- **Cuenta**: `leninxperience@gmail.com` (login con Google), org "Lenin Cuadra", plan gratis (1M eventos/mes).
- **Proyecto**: id `4083276`, data center **US** (no se puede cambiar después). Panel: https://mixpanel.com/project/4083276
- **Token**: `TOKEN` en `js/analytics.js`. Es público por diseño (viaja al navegador, igual que la key de EmailJS).
- **Librería**: `mixpanel-browser@2.65.0/dist/mixpanel.min.js` por jsDelivr (~77 KB). Ese build espera el stub del snippet oficial (`__SV` + `_i`), que arma el script. El grabador de sesiones no viene adentro: lo baja aparte (`recorder_src`, misma versión en jsDelivr) solo cuando `record_sessions_percent > 0`.

## Reglas

- **Solo el ref opaco**, nunca el nombre de una empresa (mismo principio que `link-spec.json`). El cruce código → empresa se hace a mano con `tracking-registry.md`.
- **Mismas guardas que `tracker.js`**: sin localhost, sin bots/headless (`navigator.webdriver` + UA).
- **Visitas propias**: `?ref=me` (en el index o vía `go.html`) marca el navegador como propio en `localStorage.portfolio_self`, para siempre. `?ref=notme` lo desmarca.
- **No toca el DOM ni los handlers existentes**: delegación de clicks en captura + `IntersectionObserver`. Si un adblocker bloquea Mixpanel, el sitio funciona igual.
- Sin autocapture.
- **Session replay activo** (`record_sessions_percent: 100`), con las mismas guardas (no graba localhost, bots ni visitas propias). Texto visible sin enmascarar (`record_mask_text_selector: "[data-mp-mask]"`: el default de Mixpanel es `*`, que tapa todo); para ocultar algo, ponerle `data-mp-mask`. Los inputs se enmascaran siempre. Las grabaciones se ven en el panel > Session Replay y desde cada evento del usuario. Plan gratis: cupo mensual de replays limitado; si se llena, bajar el porcentaje.

## Super-properties (viajan en todos los eventos)

| Propiedad | Origen |
|---|---|
| `ref` | `?ref=` de la URL (sin el sufijo P/L/G) o `sessionStorage.portfolio_ref` que deja `go.html` |
| `first_ref` | el primer `ref` visto en ese navegador (`register_once`) |
| `focus` | perfil de personalización (`?focus=` o `sessionStorage.portfolio_focus`) |
| `lang` | idioma activo (se actualiza con el toggle) |

## Plan de eventos

| Evento | Propiedades | Cuándo |
|---|---|---|
| `Page Viewed` | `page` (index/case/404), `slug` | al cargar |
| `Case Clicked` | `slug`, `source` (grid/hero_proof/case_nav), `position` (en la grilla) | click a un case |
| `Section Reached` | `slug`, `section`, `section_label`, `section_index`, `section_count` | la sección entra al 40% superior del viewport (una vez por carga) |
| `Case Finished` | `slug` | llega al CTA final del case |
| `Contact Clicked` | `channel` (email/linkedin/resume), `location` (header/hero/contact/footer/case_cta) | click en un canal de contacto |
| `Reading Mode Changed` | `slug`, `mode` | cambio de modo de lectura en case-v3 |
| `Language Changed` | `to` | toggle EN/ES |

Agregar un evento = sumarlo a `EVENTS` en `js/analytics.js`, a esta tabla y a `docs/mixpanel-events.md` (catálogo con cada propiedad).

## Reportes útiles

- **Funnel** `Page Viewed (index)` → `Case Clicked` → `Case Finished` → `Contact Clicked`, desglosado por `focus` o `ref`.
- **¿El destacado fue el que abrieron?** `Case Clicked` por `slug`, filtrado por `focus`, comparado con el `featured` del perfil en `data/profiles.js`.
- **Profundidad de lectura**: `Section Reached` por `section_index` para un `slug`.

## Probarlo en local

Las guardas bloquean `localhost`; usar `lvh.me` (resuelve a 127.0.0.1): `python3 -m http.server 8765` y abrir `http://lvh.me:8765/?ref=qa-test`. Ojo: los eventos llegan al proyecto real, así que usar siempre `ref=qa-test` y filtrarlo en los reportes. El `IntersectionObserver` no corre con la pestaña oculta (en un test automatizado, usar un navegador headless con viewport real).

## Proxy anti-adblock (first-party)

Los bloqueadores filtran por dominio (`*.mixpanel.com`, `cdn.mxpnl.com`) y a veces por nombre de archivo. Para no perder visitas reales:

- **La librería se sirve desde el propio sitio** con nombres neutros: `js/lib/mp.js` (build liviano) y `js/lib/mpr.js` (grabador de replay), copias de `mixpanel-browser@2.65.0` (`dist/mixpanel.min.js` y `dist/mixpanel-recorder.min.js`). Para actualizar la versión: bajar ambos de jsDelivr y reemplazarlos.
- **El envío va a `lenincuadra.com/e/`** (`api_host` en `js/analytics.js`), y un **Cloudflare Worker** (`mp-proxy`, código en `cloudflare/mixpanel-proxy.js`) lo reenvía a `api-js.mixpanel.com` (US) pasando la IP del visitante para la geolocalización. Ruta del Worker: `lenincuadra.com/e/*`.
- El Worker no está en el repo desplegado: vive en la cuenta de Cloudflare (Workers & Pages → `mp-proxy`). Si cambia `cloudflare/mixpanel-proxy.js`, hay que pegarlo de nuevo en el editor del Worker y desplegar.
- **Si el Worker se cae o se borra, se pierde toda la medición** (los envíos darían 404). Verificar con `curl -s -o /dev/null -w "%{http_code}" -X POST "https://lenincuadra.com/e/track/?verbose=1" -d "data=e30="` (debe responder 200).

## Pendientes conocidos

- Banner de consentimiento UE: anotado como NTH en `TODO.md`.
