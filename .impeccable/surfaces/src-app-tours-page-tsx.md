---
version: 1
slug: "src-app-tours-page-tsx"
primary_target: "src/app/tours/page.tsx"
related_targets: ["src/app/tours"]
---

# Surface brief: tours.showtimeprop.com (landing de Tours 360)

<!-- Escrito por Claude el 29-nov-2026 a partir de las decisiones del dueño de ShowtimeProp.
     Código: src/app/tours/. Textos y precios: src/app/tours/_lib/content.ts. -->

## Mode

Persuade. El éxito es que el visitante **pida presupuesto por WhatsApp** (lo atiende el bot
comercial de la instancia de Marketing). Todo botón de pedido va al cotizador (`#presupuesto`) o
directo a WhatsApp con un mensaje que empieza «Hola! Vi la web de tours 360…».

## Users

- Dueños y agentes de inmobiliarias chicas y medianas de Mar del Plata y la zona, y comerciantes
  (gimnasios, veterinarias, alquiler temporario). Llegan desde anuncios, links compartidos o
  Google, mayormente desde el celular.
- Español rioplatense (vos). Sin jerga técnica a la vista (nada de «hotspots»).

## Product truth

- Servicio: producción de tours virtuales 360 en una visita + hosting con link fijo.
- **Precios públicos sólo del tramo hasta 50 m²:** USD 40 + IVA, o USD 85 + IVA con tomas aéreas
  360 con drone. Arriba de 50 m² se cotiza: los otros tramos NO se publican. Hosting: 3 meses sin
  cargo, después USD 3,50/mes o USD 35/año por tour. Pago en pesos al dólar oficial (BNA vendedor)
  del día de la factura. Fuente única: `pricing` en content.ts.
- Clientes del carrusel: reales y autorizados. **No hay testimonios ni cifras propias
  publicables:** no inventarlos. Las cifras de la industria van siempre como referencia citada.
- El número de WhatsApp es el celular del dueño: no mostrarlo como texto.

## World (incumbente)

Negro #0a0a0b con una banda crema #f5f3ef, dorado #f5c518 sólido (sin degradé), Schibsted
Grotesk + Playfair Display itálica para el acento de cada titular, botones glass dorados. El
producto es el material: panorámica 360 real en la portada (con los puntos de paso reales del
tour), capturas reales de tours publicados. Nada de imágenes ilustrativas que imiten el producto.

## Motion

Un solo momento con autor: el giro lento de la panorámica de la portada (140 s, lineal). Todo lo
demás es respuesta inmediata (150–180 ms). Las entradas al hacer scroll sólo en los tres pasos de
«Cómo funciona», y el contenido es visible por defecto. Con movimiento reducido, la panorámica
queda quieta en su cuadro de arranque.
