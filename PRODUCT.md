# Product

<!-- impeccable:product-schema 1 -->

<!-- Escrito por Claude el 25-nov-2026 a partir de las charlas con el dueño de ShowtimeProp;
     a confirmar con él en la primera revisión de diseño. -->

## Platform

web

## Users

- **Personas que buscan una propiedad** para comprar, alquilar o pasar las vacaciones en Mar del
  Plata y alrededores. Llegan desde un anuncio, un QR de un cartel, WhatsApp o Google, casi siempre
  con el **celular** y sin conocer la inmobiliaria.
- **La inmobiliaria** (dueña de la página): comparte su portfolio como su propia vidriera. Lo que se
  ve mal acá la deja mal a ella.
- Argentina: **español rioplatense** (vos, mirá, consultá).

## Product Purpose

Mostrar las propiedades de una inmobiliaria con tour virtual, mapa y datos reales, y que la persona
consulte: por WhatsApp, por voz con el agente de IA, agendando una visita o reservando.

El éxito es que alguien encuentre una propiedad que le sirve y **consulte con confianza**.

## Operating Context

- `/p/<inmobiliaria>` es el portfolio; `/p/<inmobiliaria>/<propiedad>` la ficha. Los carteles con QR
  entran por la misma app.
- La marca que manda es la de la inmobiliaria (logo, foto, colores claro u oscuro), no ShowtimeProp.
- Parte de las fotos viene de otros sitios y puede dejar de cargar en cualquier momento.

## Capabilities and Constraints

- Next.js (App Router). Imágenes remotas con `<img>` común. Tema claro y oscuro por inmobiliaria.
- SEO y velocidad importan: nada de bibliotecas nuevas para un efecto.
- Nunca en pantalla: palabras internas (tenant, slug, listing), errores técnicos ni estados en inglés.
- No inventar datos de la propiedad: lo que no está cargado, no se muestra.

## Evidence on Hand

- Para capturas se usa la cuenta «Inmobiliaria Demo», nunca datos de clientes.
- No hay testimonios ni cifras publicables: no inventarlos.

## Product Principles

1. **La propiedad es la protagonista:** foto, precio, ubicación y cómo consultar, a la vista.
2. **Nada roto a la vista.** Antes que una foto rota o un hueco, no mostrar ese elemento.
3. **Celular primero.**
4. **Se consulta en un toque.**
5. **La marca es de la inmobiliaria.**
