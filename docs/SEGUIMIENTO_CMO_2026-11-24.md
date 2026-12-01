# Seguimiento de conversión y consentimiento

Actualizado el 30 de noviembre de 2026. Se verificaron el certificado de `www.finabiz.mx`, su redirección al dominio raíz y las cinco cabeceras HTTP de Cloudflare. Finabiz confirmó el acceso desde su iPhone con datos de Telcel 5G tras activar el proxy. La agenda directa ya registró una reserva de prueba en GA4. [Pendientes vigentes](#pendientes-al-30-de-noviembre-de-2026) · [Validación de infraestructura](CABECERAS_SEGURIDAD_WEB.md)

## Conciliación histórica

Se comparó el periodo del 26 de octubre al 21 de noviembre de 2026. Para cada minuto de GA4 se identificó una reserva vigente del evento de orientación de 30 minutos y una respuesta completada de Typeform que contenía el campo de Calendly. Las horas de la tabla corresponden a America/Matamoros. Typeform y Calendly se consultaron con acceso de lectura.

| Fecha y hora | Página de GA4 | GA4 | Calendly | Typeform |
|---|---|---:|---:|---:|
| 27 de octubre, 12:43 | Ecommerce | 1 evento | 1 reserva a las 12:43:08 | 1 respuesta a las 12:43:13 |
| 9 de noviembre, 08:03 | Inicio | 1 evento | 1 reserva a las 08:03:19 | 1 respuesta a las 08:03:25 |

La correspondencia por minuto es única en la muestra y concilia los dos registros de GA4 con dos reservas de orientación. La agregación de GA4 no ofrece un identificador común. El commit histórico `875b280`, vigente en main durante ambos días, emitía `llamada_agendada` en `index.html:2966` y `contabilidad-para-ecommerce.html:483` al recibir un mensaje de envío de Typeform. El commit `8aa84ea` separó el envío y sustituyó el nombre por `formulario_completado` a partir del 21 de noviembre. Ese historial explica los registros y el motivo por el que el evento antiguo no se usa como confirmación de Calendly. Durante la prueba, el código publicado todavía carecía de un emisor de reservas hacia GA4. Las citas se verificaron en Calendly. [Origen histórico](https://github.com/finabizmx/finabiz-site/commit/875b280) · [Separación de eventos](https://github.com/finabizmx/finabiz-site/commit/8aa84ea)

La automatización visible de Typeform para envío a Notion está en estado borrador. La cuenta puede tener otras integraciones ajenas a esa lista. Los dos registros anteriores prueban que Typeform recibió respuestas y que Calendly creó reservas durante el periodo.

## Consentimiento y prueba actual

El formulario publicado exige confirmar que se consultó el aviso simplificado. La opción de recibir marketing es independiente y opcional. El ajuste `show_cookie_consent` de Typeform está desactivado. El aviso integral de Finabiz indica que el proveedor ofrece un control al abrir el formulario.

El consentimiento publicado en el PR #48 usa el modo básico. Espera una elección afirmativa antes de cargar la etiqueta, guardar la atribución o trasladarla a Typeform. La opción «Solo necesarias» deja disponible el formulario y omite la atribución opcional. El control permanente en el pie permite cambiar la preferencia. La revocación detiene los eventos posteriores en la página, elimina la atribución de sesión y borra las cookies del prefijo de GA4 de esta versión. El prefijo aísla los identificadores de otras implementaciones y puede iniciar una nueva identificación analítica para visitantes que acepten. [PR #48](https://github.com/finabizmx/finabiz-site/pull/48)

La preferencia del sitio gobierna GA4 y la atribución que el sitio añade a Typeform. Typeform y Calendly administran sus propias cookies. Falta alinear sus controles con lo que describe el aviso integral y verificar las opciones en una sesión real. [Modo básico de Google](https://developers.google.com/tag-platform/security/guides/consent?consentmode=basic) · [Control de cookies de Typeform](https://help.typeform.com/hc/en-us/articles/6389226218132-Activate-cookie-consent)

Se verificó la bienvenida del Typeform publicado tanto por enlace directo como dentro de la portada. Después se completó la prueba autorizada «PRUEBA — NO PROSPECTO» en el iframe de producción con `utm_campaign=prueba_no_prospecto`. Se confirmó la lectura del aviso simplificado, se dejó desmarcado el marketing y se rechazaron las cookies opcionales de Calendly.

- **Calendly.** La API confirmó una reserva activa de 30 minutos con el nombre de prueba. Se creó el 24 de noviembre de 2026 a las 17:51:14, hora de Matamoros.
- **Typeform.** Se mostró la página de cita confirmada. La API devolvió una respuesta completada con el campo de Calendly a las 17:51:18 del mismo día. La consulta filtró por la campaña de prueba.
- **GA4.** Una consulta posterior devolvió `formulario_completado` a las 17:51 del 24 de noviembre, hora de Matamoros. La confirmación de la reserva para este flujo quedó registrada en Calendly. El consentimiento del sitio se comprobó con pruebas automatizadas de aceptación, revocación, enlace alternativo y atribución.

## Confirmación de Calendly en la agenda directa

`/agenda.html` puede registrar `llamada_agendada` al recibir `calendly.event_scheduled` de su propio calendario integrado, con consentimiento de analítica. El identificador de la reserva se usa en memoria para evitar duplicados. GA4 recibe el evento y la ruta saneada, sin datos de contacto ni identificadores de la reserva. Las pruebas simulan la señal oficial, una segunda entrega, fuentes distintas y la negativa de consentimiento.

La portada sigue abriendo primero el Typeform de precualificación. El formulario publicado exige tipo de actividad, rango de ventas, problema a resolver, origen, datos de contacto y lectura del aviso de privacidad antes de mostrar el calendario. En el flujo vigente, la señal de Calendly llega a Typeform y Finabiz.mx registra el envío del formulario.

Para usar el calendario integrado en Finabiz.mx desde la portada, falta validar una variante del formulario que redirija a `/agenda.html` después de recoger las mismas respuestas. La redirección está disponible en Typeform Plus o superior. La API validó su formato sin guardar cambios. La agenda admite nombre y correo en el fragmento de la URL, que el navegador no envía al servidor de GitHub Pages. El sitio retira ambos valores antes de inicializar la analítica y los usa para prellenar Calendly, incluido el enlace de respaldo. El paso siguiente requiere comprobar la redirección real y la confirmación de Calendly desde el formulario de prueba antes de cambiar los CTA públicos. [Redirecciones de Typeform](https://help.typeform.com/hc/en-us/articles/360060589532-Redirect-to-URL-or-redirect-with-End-Screens) · [Eventos del calendario integrado](https://calendly.com/help/advanced-calendly-embed-for-developers#track-actions-with-postmessage)

El 25 de noviembre se verificó que la portada muestra la primera pregunta obligatoria con la analítica rechazada. El formulario publicado identifica su plan como Free en el enlace de atribución de Typeform. La agenda independiente cargó horarios de 30 minutos. La prueba con datos ficticios detectó que Calendly interpretaba el espacio del nombre como un signo `+`. El PR #51 corrigió esa codificación y conserva los signos `+` reales del correo. [PR #51](https://github.com/finabizmx/finabiz-site/pull/51)

Calendly confirmó una reserva de prueba desde `/agenda.html` el 26 de noviembre de 2026 a las 13:26:50, hora de Matamoros. La consulta del 27 de noviembre en la propiedad Finabiz de GA4 devolvió un evento `llamada_agendada` a las 13:26 para `/agenda.html?utm_campaign=prueba_no_prospecto`. Queda verificada la medición de la agenda directa con consentimiento de analítica. [PR #50](https://github.com/finabizmx/finabiz-site/pull/50)

### Prueba de conciliación desde la portada

El 27 de noviembre se canceló la reserva de prueba de la agenda directa. Se realizó una nueva prueba desde la portada con la campaña `prueba_no_prospecto_webhook` y consentimiento de analítica. El formulario mostró las preguntas de precualificación y la confirmación de lectura del aviso antes de mostrar el calendario. Las comunicaciones comerciales siguieron desmarcadas.

Calendly confirmó la reserva de 30 minutos a las 16:11:14, hora de Matamoros. Typeform registró el envío de la campaña a las 16:11:18. El campo de Calendly de esa respuesta contiene el mismo identificador de invitado devuelto por Calendly. Los parámetros UTM de la campaña se conservaron en Typeform y los campos UTM de Calendly quedaron vacíos.

La coincidencia permite diseñar una integración limitada al Typeform de portada. Al recibir el envío, un servicio validaría la reserva con Calendly y enviaría `llamada_agendada` una sola vez para una sesión de portada con consentimiento comprobado. GA4 recibiría el evento y los datos de sesión necesarios para atribuirlo. El nombre, correo y referencias de reserva se limitarían a los sistemas que procesan el registro. Falta aprobar el servicio y verificar la entrega real del evento y los casos de reintento y rechazo de analítica. [Webhooks de Typeform](https://help.typeform.com/hc/en-us/articles/360029573471-Webhooks) · [Measurement Protocol de GA4](https://developers.google.com/analytics/devguides/collection/protocol/ga4)

#### Preparación de la prueba de medición

1. Probar un receptor en una URL de pruebas `workers.dev`. Esa URL puede funcionar mientras el dominio público sigue usando GitHub Pages y los DNS de GoDaddy. Validar primero con respuestas sintéticas y el endpoint de depuración de GA4. [Workers](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) · [Validación de GA4](https://developers.google.com/analytics/devguides/collection/protocol/ga4/validating-events)
2. Tras aprobar la activación del receptor, configurar el webhook para envíos completos del Typeform actual y verificar su firma. El webhook incluye las respuestas del formulario. El receptor debe descartar el cuerpo tras extraer lo indispensable, evitar registrarlo en logs y rechazar solicitudes de otro formulario. Guardar la clave de GA4 y las credenciales de verificación en el servidor. [Firma de Typeform](https://www.typeform.com/developers/webhooks/secure-your-webhooks/)
3. Asociar la visita a través de una referencia temporal y comprobar que conserva el consentimiento de analítica antes de emitir. Verificar el identificador de Calendly contra una cita confirmada. Guardar una clave de deduplicación y separar los envíos ya confirmados de los fallos ambiguos que requieran conciliación. GA4 recibe únicamente el evento y la información de sesión necesaria.
4. Validar que una cita de prueba con consentimiento genera un evento en GA4. Comprobar con datos sintéticos que la repetición del mismo webhook, un intento sin consentimiento y una respuesta sin reserva válida no producen eventos adicionales. Verificar que la apertura y el envío del Typeform funcionan durante una caída del receptor.

El 30 de noviembre se configuró el subdominio de cuenta `finabiz-mx.workers.dev` que Cloudflare exigía para cargar código. Se cargó `finabiz-booking-conversion` en modo `validate` con su Durable Object de SQLite. También se cargó `finabiz-demo-redirect`. Se confirmó un despliegue por Worker, con sus URLs `workers.dev` y sus vistas previas desactivadas, sin rutas ni dominios asociados. Más tarde se verificó que `GA4_API_SECRET` estaba guardado como texto y se convirtió a un secreto del Worker. Se mantuvieron el modo `validate` y el Durable Object. El endpoint de depuración de GA4 aceptó la estructura de un evento sintético sin mensajes de validación. Ese endpoint no comprueba la clave del flujo ni registra el evento en los informes. Se verificó el tipo de sesión de orientación activo de 30 minutos y se configuró `CALENDLY_EVENT_TYPE_URI` en el Worker. Los conectores disponibles siguen sin exponer la administración de los webhooks firmados. La prueba de una cita real y la conexión de los proveedores siguen pendientes. [Validación de Measurement Protocol](https://developers.google.com/analytics/devguides/collection/protocol/ga4/validating-events)

## Dominio y cambios editoriales

El 26 de noviembre se volvió a agregar `finabiz.mx` como dominio personalizado en GitHub Pages. El CNAME de `www` apunta a `finabizmx.github.io` y GitHub Pages reporta HTTPS obligatorio con un certificado válido para ambos nombres. Las pruebas externas por IPv4 e IPv6 confirmaron el redireccionamiento 301 de `www` a `finabiz.mx`. La ruta `/arquitectura-de-claridad-fiscal.html?origen=qa` conservó ruta y consulta y devolvió HTTP 200 al seguir la redirección. [Prueba IPv4](https://api.globalping.io/v1/measurements/2Rg5Vo1ZbU1MyzRzf00021ZsD) · [Prueba IPv6](https://api.globalping.io/v1/measurements/2dqxAU6UrhEOpp4FU00021ZsD)

Antes del cambio de infraestructura, la línea Telcel probada presentaba el timeout del dominio raíz en 4G y 5G, en varias ubicaciones y en movimiento, incluso con Defender desactivado. Desde la misma PC, la conexión TCP a `185.199.108.153:443` falló al compartir internet desde el iPhone y funcionó por Wi-Fi. La prueba usa la IP directamente y falla antes del intercambio TLS. También se reportó acceso exitoso desde una línea Movistar. El 30 de noviembre Finabiz confirmó que la portada abrió con normalidad y rapidez en el mismo iPhone con datos Telcel 5G después de activar el proxy. La prueba corresponde a esa línea y dispositivo. Falta comprobar el acceso en otras líneas y confirmar la causa original con el operador.

El PR #49 está publicado con los metadatos de seis páginas y los cambios aprobados sobre orientación, diagnóstico y plazos. La cláusula contractual de 60 días queda para revisión legal. [PR #49](https://github.com/finabizmx/finabiz-site/pull/49)

## QA del 30 de noviembre de 2026

### Indexación

La calculadora de IVA RESICO y Cumplimiento y Optimización Fiscal devolvieron HTTP 200 con sus canónicas correctas. Ambas aparecen en el sitemap y resultaron rastreables según las directivas del sitio examinadas. Search Console devolvió datos para 16 páginas del 12 al 26 de noviembre. Ninguna fila del periodo correspondió a estas dos URLs. El conector consultado expone informes de rendimiento y sitemap. Para conocer el estado de indexación de cada URL, falta la inspección individual en la propiedad de Google. [Inspección de URLs](https://support.google.com/webmasters/answer/9012289)

GA4 registró dos visualizaciones de Cumplimiento y Optimización Fiscal entre el 12 y el 30 de noviembre, una el 28 y otra el 29. La calculadora no devolvió filas para el mismo periodo. La muestra incluye un día actual parcial y corresponde a medición de tráfico. Tampoco hubo filas para esas páginas en la consulta de Search Console del 12 al 27 de noviembre.

### Rendimiento

Medianas de tres solicitudes GET comprimidas por ruta en producción. El tiempo hasta el primer byte incluye la conexión de prueba. El tamaño corresponde al HTML transferido. Cada resultado de Lighthouse es una corrida móvil en una copia local con terceros bloqueados. No se midió INP de campo.

| Página | TTFB de producción | HTML de producción | Lighthouse rendimiento local | LCP local |
|---|---:|---:|---:|---:|
| Inicio | 218 ms | 27.5 kB | 95 | 2.41 s |
| Ecommerce | 187 ms | 11.2 kB | 94 | 2.73 s |
| IVA RESICO | 180 ms | 4.1 kB | 100 | 1.54 s |
| Cumplimiento y Optimización Fiscal | 151 ms | 4.1 kB | 97 | 2.21 s |

Lighthouse local informó CLS de 0 y puntuaciones de 100 en accesibilidad, prácticas recomendadas y SEO en las cuatro muestras. Se mantienen pendientes las métricas de campo con tráfico y proveedores reales. PageSpeed Insights respondió HTTP 429. El Chromium de Lighthouse recibió un error de cadena TLS en el entorno de prueba al cargar la portada, aunque las solicitudes públicas de curl sí verificaron TLS. En una ejecución posterior desde la interfaz oficial de PageSpeed, la portada publicada obtuvo 97 en rendimiento móvil, con LCP de laboratorio de 1.65 s y CLS de 0. El panel de usuarios reales indicó «Sin datos». [Informe de PageSpeed](https://pagespeed.web.dev/analysis/https-finabiz-mx/pndpzsvc2wmh7a4mjn68gf?form_factor=mobile)

### Accesibilidad y CSS

Se compararon nueve rutas en cinco formatos de pantalla, de 320 a 1366 px, con recursos externos bloqueados. Se consolidó la franja de confianza de los CTA en el CSS compartido de reserva. Seis capturas del componente coincidieron píxel por píxel y el documento no desbordó horizontalmente en las 45 combinaciones. Axe no detectó infracciones automáticas en las nueve vistas de 390 px y dejó contraste pendiente de comprobación manual en siete.

El recorrido por teclado detectó que Escape podía devolver el foco al contenido principal en lugar del enlace que abrió el formulario. El PR #69 publicado restaura el foco tras la navegación por historial. En Chromium a 390 px se verificó que Escape, Atrás y el botón de cierre devuelven el foco al enlace que abrió el formulario. Las pruebas con VoiceOver en iOS y TalkBack en Android requieren dispositivos que no están disponibles en este entorno. [PR #69](https://github.com/finabizmx/finabiz-site/pull/69)

### Preparación de revisión legal

- **Aviso integral, sección 8.** El aviso indica que Typeform ofrece un control de cookies al abrir el formulario. La configuración del formulario de Finabiz reporta `show_cookie_consent: false`. La elección de Finabiz gobierna GA4 y la atribución de Finabiz. Los controles propios de Typeform y Calendly requieren verificación por separado. Revisar qué cookies y solicitudes introduce cada proveedor al abrirse, cuáles requieren consentimiento y qué control puede ofrecer el plan vigente. Cualquier actualización del aviso requiere aprobación del texto. [Aviso integral](https://finabiz.mx/aviso-de-privacidad.html) · [Control de cookies de Typeform](https://help.typeform.com/hc/en-us/articles/6389226218132-Activate-cookie-consent)
- **Tratamiento de los webhooks.** El borrador de medición limita lo remitido a GA4 y requiere consentimiento de analítica. Los proveedores remitirían sus notificaciones completas al receptor en Cloudflare. Revisar el tratamiento de esos datos, el alcance de la suscripción, las finalidades y la retención antes de conectar producción. [PR #67](https://github.com/finabizmx/finabiz-site/pull/67)
- **Términos, secciones 6 y 8.** La portada y Arquitectura anuncian un cronograma acordado por propuesta. La sección 8 activa el plazo de 60 días cuando la oferta u Orden mencione expresamente, entre otros supuestos, la Arquitectura de Claridad Fiscal. Esa redacción puede introducir dudas si una Orden identifica la Arquitectura y fija un plazo propio. Validar con asesoría legal el disparador del compromiso, la prelación, el Día de Inicio, la suspensión y el remedio sin honorarios adicionales. Contrastar la cláusula con las Órdenes y contratos vigentes antes de proponer cambios públicos. [Términos vigentes](https://finabiz.mx/terminos-y-condiciones.html)

Se documentó la revisión técnica para asesoría legal. Los avisos y los términos publicados conservan su texto. El PR #70 publicado corrigió la cabecera de ISR y simplificó los campos y resultados de IVA. Los cuatro archivos de las calculadoras coinciden con el código publicado. [PR #70](https://github.com/finabizmx/finabiz-site/pull/70)

## Ubicación de los clics en GA4

Finabiz creó la dimensión «Ubicación del CTA» con ámbito Evento y parámetro `cta_location`. Una captura del listado confirmó el registro y su tarea de Notion quedó completada. La dimensión se aplica a los eventos posteriores al registro.

## Reenvío del demo reactivado

Se configuró el enlace proporcionado por Finabiz y se asoció `demo.finabiz.mx` al Worker dedicado. Por HTTPS se verificó un solo salto `302` hacia Claude, destino `200`, consulta descartada y `404` en una ruta inexistente. [PR #68](https://github.com/finabizmx/finabiz-site/pull/68)

## Pendientes al 30 de noviembre de 2026

| Prioridad | Pendiente | Criterio de cierre |
|---|---|---|
| Alta | Medición de reservas desde la portada | El Worker está cargado en Cloudflare en modo de validación. Se comprobó el secreto y el formato del evento sintético. Falta conectar los proveedores y comprobar un solo evento real con consentimiento. [PR #67](https://github.com/finabizmx/finabiz-site/pull/67) |
| Media | Acceso desde Telcel | Finabiz confirmó carga normal del dominio raíz en su iPhone con 5G y proxy activo. Contrastar con otra línea para ampliar la evidencia y solicitar al operador la causa original si reaparece el fallo. |
| Media | Privacidad y términos | Resolver la discrepancia de controles de cookies, revisar el tratamiento del nuevo receptor y obtener revisión jurídica de la cláusula de 60 días. |
| Media | Accesibilidad móvil | Ejecutar las pruebas manuales en Safari iOS y Chrome Android con VoiceOver y TalkBack. Verificar foco, zoom, contraste y formularios en los dispositivos. |
| Media | Indexación y rendimiento | Inspeccionar las dos URLs en Search Console. Medir Core Web Vitals con datos de campo cuando haya muestra suficiente. |
| Media | Deuda técnica | El primer componente compartido se publicó en el PR #69. Continuar por bloques con regresión visual. Las cinco cabeceras HTTP ya están activas y verificadas. |


Ver [auditoría CMO](AUDITORIA_CMO_2026-11-24.md), [reauditoría UX/UI](REAUDITORIA_UX_UI_2026-11-23.md) y [roadmap](ROADMAP_OPTIMIZACION_WEB.md) para los criterios detallados por fase.
