# Product

<!-- impeccable:product-schema 1 -->

<!-- Escrito por Claude a partir de las charlas con el dueño de ShowtimeProp: la parte del
     portfolio el 25-nov-2026, la de tours el 29-nov-2026. A confirmar con él en la próxima
     revisión de diseño. La estrategia de cada pantalla va en .impeccable/surfaces/. -->

## Platform

web

## Stack

Next.js (App Router) + Tailwind v4, desplegado como contenedor. Esta app sirve varias superficies
públicas:

- **Portfolio de cada inmobiliaria:** `/p/<inmobiliaria>` y `/p/<inmobiliaria>/<propiedad>`; los
  carteles con QR entran por la misma app.
- **Landing de Tours 360 de ShowtimeProp:** `tours.showtimeprop.com` (código en `src/app/tours/`).
  Brief: `.impeccable/surfaces/tours.md`.

## Users

- **Portfolio:** personas que buscan una propiedad para comprar, alquilar o pasar las vacaciones
  en Mar del Plata y alrededores. Llegan desde un anuncio, un QR de un cartel, WhatsApp o Google,
  casi siempre con el **celular** y sin conocer la inmobiliaria. La inmobiliaria dueña de la
  página la comparte como su vidriera: lo que se ve mal acá la deja mal a ella.
- **Tours:** dueños y agentes de inmobiliarias y comerciantes (gimnasios, veterinarias, alquiler
  temporario) de Mar del Plata y la zona que evalúan contratar un tour virtual 360.
- Argentina: **español rioplatense** (vos, mirá, consultá).

## Product Purpose

- **Portfolio:** mostrar las propiedades de una inmobiliaria con tour virtual, mapa y datos
  reales, y que la persona consulte: por WhatsApp, por voz con el agente de IA, agendando una
  visita o reservando. El éxito es que alguien encuentre una propiedad que le sirve y **consulte
  con confianza**.
- **Tours:** que el visitante entienda qué es un tour 360, lo pruebe, vea cuánto sale y **pida
  presupuesto por WhatsApp**.

## Operating Context

- En el portfolio la marca que manda es la de la inmobiliaria (logo, foto, colores claro u
  oscuro), no ShowtimeProp. En tours la marca es ShowtimeProp.
- Parte de las fotos del portfolio viene de otros sitios y puede dejar de cargar en cualquier
  momento.

## Capabilities and Constraints

- Imágenes remotas con `<img>` común. Tema claro y oscuro por inmobiliaria.
- SEO y velocidad importan: nada de bibliotecas nuevas para un efecto.
- Nunca en pantalla: palabras internas (tenant, slug, listing), errores técnicos ni estados en
  inglés.
- No inventar datos de la propiedad: lo que no está cargado, no se muestra.
- Tours: sólo se publica el precio del tramo hasta 50 m²; la fuente única es `pricing` en
  `src/app/tours/_lib/content.ts`.

## Evidence on Hand

- Para capturas del portfolio se usa la cuenta «Inmobiliaria Demo», nunca datos de clientes.
- Tours: los clientes del carrusel son reales y autorizados; las capturas son de tours
  publicados. Las cifras de la industria van siempre como referencia citada.
- No hay testimonios ni cifras propias publicables: no inventarlos.

## Product Principles

1. **El lugar es el protagonista:** foto, precio, ubicación y cómo consultar, a la vista.
2. **Nada roto a la vista.** Antes que una foto rota o un hueco, no mostrar ese elemento.
3. **Celular primero.**
4. **Se consulta en un toque.**
5. **En el portfolio, la marca es de la inmobiliaria.**
