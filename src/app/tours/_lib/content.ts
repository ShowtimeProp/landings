import { site } from "./site";

/**
 * Precios públicos de tours (definidos y confirmados por el dueño el 28-sep-2026). Sólo el
 * tramo más económico: arriba de 50 m² se cotiza. Todo en USD + IVA.
 * Es la única fuente: la FAQ, el cotizador, el Markdown para agentes y el JSON-LD salen de acá.
 */
export const pricing = {
  currency: "USD",
  ivaNota: "Valores en dólares, más IVA.",
  pagoNota: "Se pueden pagar en pesos, al dólar oficial (BNA vendedor) del día de la factura.",
  tourBase: { price: 40, maxM2: 50 },
  tourAereo: { price: 85, maxM2: 50 },
  hosting: { mesesSinCargo: 3, mensual: 3.5, anual: 35, mesesDeRegaloAnual: 2 },
} as const;

export function usd(value: number): string {
  return `USD ${value.toLocaleString("es-AR", { minimumFractionDigits: Number.isInteger(value) ? 0 : 2 })}`;
}

const precioTour =
  `Un tour virtual 360 de una propiedad de hasta ${pricing.tourBase.maxM2} m² cuesta ${usd(pricing.tourBase.price)} + IVA, ` +
  `o ${usd(pricing.tourAereo.price)} + IVA si incluye tomas aéreas 360 con drone.`;
const precioHosting =
  `Los primeros ${pricing.hosting.mesesSinCargo} meses de hosting de cada tour son sin cargo. Después, ` +
  `${usd(pricing.hosting.mensual)} por tour por mes, o ${usd(pricing.hosting.anual)} por tour por año ` +
  `(pagando el año, ${pricing.hosting.mesesDeRegaloAnual} meses te quedan de regalo). Más IVA.`;

/** Una sola línea de precio para la portada y el cierre. */
export const precioDesde = `Desde ${usd(pricing.tourBase.price)} + IVA · ${pricing.hosting.mesesSinCargo} meses de hosting sin cargo`;

/**
 * Opciones del cotizador. `mensaje` es cómo aparece en el WhatsApp que recibe el bot comercial,
 * así que va en minúscula y en lenguaje natural.
 */
export const cotizador = {
  tipos: [
    { id: "vivienda", label: "Departamento o casa", mensaje: "un departamento o casa" },
    { id: "comercio", label: "Local o comercio", mensaje: "un local o comercio" },
    { id: "temporario", label: "Alquiler temporario", mensaje: "un alquiler temporario" },
    { id: "otro", label: "Otro lugar", mensaje: "otro tipo de lugar" },
  ],
  superficies: [
    { id: "hasta50", label: `Hasta ${pricing.tourBase.maxM2} m²`, mensaje: `hasta ${pricing.tourBase.maxM2} m²`, publicado: true },
    { id: "51a100", label: "51 a 100 m²", mensaje: "entre 51 y 100 m²", publicado: false },
    { id: "101a200", label: "101 a 200 m²", mensaje: "entre 101 y 200 m²", publicado: false },
    { id: "mas200", label: "Más de 200 m²", mensaje: "más de 200 m²", publicado: false },
  ],
} as const;

export type TipoLugar = (typeof cotizador.tipos)[number]["id"];
export type Superficie = (typeof cotizador.superficies)[number]["id"];

/** Mensaje de WhatsApp que arma el cotizador (lo lee el bot comercial). */
export function mensajeCotizacion(tipo: TipoLugar, superficie: Superficie, aereo: boolean): string {
  const t = cotizador.tipos.find((x) => x.id === tipo) ?? cotizador.tipos[0];
  const s = cotizador.superficies.find((x) => x.id === superficie) ?? cotizador.superficies[0];
  let texto =
    `Hola! Vi la web de tours 360 y quiero presupuesto para ${t.mensaje} de ${s.mensaje}, ` +
    `${aereo ? "con" : "sin"} tomas aéreas con drone.`;
  if (s.publicado) {
    const precio = aereo ? pricing.tourAereo.price : pricing.tourBase.price;
    texto += ` En la web figura ${usd(precio)} + IVA.`;
  }
  return texto;
}

export const content = {
  meta: {
    title: "Tours Virtuales 360 para inmobiliarias y comercios | ShowtimeProp",
    description:
      "Tours virtuales 360 para inmobiliarias y comercios en Mar del Plata. Desde USD 40 + IVA, con 3 meses de hosting sin cargo y link listo para publicar.",
    ogImageAlt: "Living de un departamento visto en un tour virtual 360 de ShowtimeProp",
  },

  nav: {
    links: [
      { href: site.mainUrl, label: "Inicio" },
      { href: "#demo", label: "Ver un tour" },
      { href: "#clientes", label: "Clientes" },
      { href: "#presupuesto", label: "Precios" },
      { href: "#preguntas", label: "Preguntas" },
    ],
    cta: "Pedir presupuesto",
  },

  hero: {
    titleTop: "Que conozcan el lugar",
    titleAccent: "antes de pisarlo.",
    body: "Un tour virtual 360 deja que cualquiera entre al lugar desde el celular, a cualquier hora y desde cualquier ciudad. Los que después piden ir en persona van sabiendo lo que van a encontrar.",
    ctaPrimary: "Pedir presupuesto",
    ctaSecondary: "Probar un tour",
    fondoNota: "De fondo: un tour real, publicado con ShowtimeProp.",
  },

  demo: {
    title: "Es un tour real,",
    titleAccent: "de un lugar publicado.",
    body: "Probalo acá mismo: movete con el dedo o el mouse. Es exactamente lo que va a ver un interesado antes de escribirte.",
    play: "Tocá para recorrerlo",
    loading: "Cargando el recorrido…",
    abrirAparte: "Abrir en pantalla completa",
    muteNote: "El audio arranca recién cuando tocás el tour, nunca solo.",
    ctaTexto: "¿Querés uno así de tu lugar?",
  },

  problem: {
    title: "Menos vueltas,",
    titleAccent: "más interesados con criterio.",
    body: "El tour no reemplaza la visita: la hace rendir. El que recorre primero y aun así pide ir, viene con una idea clara de lo que quiere.",
    sin: {
      label: "Sin tour virtual",
      items: [
        "Cada consulta necesita una visita para recién ahí descartar el lugar",
        "El interesado de otra ciudad depende de fotos sueltas para decidir",
        "El cartel y el link del portal no muestran nada más que texto y fotos",
        "Atender cada visita te come la agenda, incluso las que no van a ningún lado",
      ],
    },
    con: {
      label: "Con tour virtual",
      items: [
        "El que pide visita ya conoció el lugar completo y viene decidido",
        "Cualquiera, desde donde esté, recorre el lugar como si estuviera ahí",
        "El link se pega en el portal, la ficha, WhatsApp o el cartel",
        "Se coordinan menos visitas y las que se hacen, rinden más",
      ],
    },
  },

  prueba: {
    title: "No es un adorno.",
    titleAccent: "Cambia quién te escribe.",
    body: "No son resultados de un cliente nuestro: son referencias del rubro. Sirven para ver por qué un recorrido rinde más que un puñado de fotos.",
    items: [
      {
        valor: "40%",
        titulo: "menos visitas que no rinden",
        texto:
          "Quien recorre primero descarta el lugar sin pedirte la llave. En la industria se estima cerca de un 40% menos de visitas que no llegan a nada.",
      },
      {
        valor: "2×",
        titulo: "el interés del aviso",
        texto:
          "Una publicación con tour puede duplicar el interés frente a otra que solo muestra fotos sueltas.",
      },
      {
        valor: "67%",
        titulo: "prefiere el aviso con tour",
        texto:
          "En una encuesta, la mayoría eligió las publicaciones donde se puede ver el lugar antes de coordinar la visita.",
      },
    ],
    fuentes:
      "Referencias de la industria, no cifras de ShowtimeProp. El 40% y el doble de interés están citados por Digital in the Round. El 67% lo recoge Momentum Virtual Tours a partir de una encuesta de Google.",
    fuentesLinks: [
      {
        label: "Digital in the Round",
        href: "https://digitalintheround.com/virtual-tour-statistics/",
      },
      {
        label: "Momentum Virtual Tours",
        href: "https://www.momentumvirtualtours.com/real-estate-virtual-tour-statistics/",
      },
    ],
  },

  cream: {
    title: "Un link.",
    titleAccent: "Eso es todo lo que necesitás compartir.",
    body: "Nada de instalar apps ni pedir turno para una videollamada. El interesado toca el link y ya está adentro, moviéndose por su cuenta.",
    points: [
      "Se abre en cualquier celular o computadora",
      "Se pasa de un ambiente a otro tocando los puntos de paso",
      "Queda alojado con nosotros, con un link que no cambia",
    ],
    capturaUrl: "tours.showtimeprop.com/comercios/gym/fortaleza-fit",
    capturaPie: "Fortaleza Fit, Mar de Cobo. Tocá la imagen para recorrerlo.",
  },

  cotizacion: {
    title: "Cuánto sale",
    titleAccent: "tu tour.",
    body: `Elegí qué lugar es y te mostramos el precio. Hasta ${pricing.tourBase.maxM2} m² está publicado; para lugares más grandes te pasamos el número por WhatsApp.`,
    tipoLabel: "¿Qué lugar es?",
    superficieLabel: "¿Cuántos m² cubiertos tiene?",
    aereoLabel: "Sumar tomas aéreas 360 con drone",
    aereoAyuda: "Posiciones 360 desde el aire, navegables dentro del mismo tour.",
    resultadoTour: `Tour 360 hasta ${pricing.tourBase.maxM2} m²`,
    resultadoAereo: "con tomas aéreas",
    aCotizar: "Te lo cotizamos",
    aCotizarTexto: `Arriba de ${pricing.tourBase.maxM2} m² el precio depende de los metros. Mandanos el pedido y te respondemos con el número.`,
    incluye: ["Captura en una sola visita", "Recorrido navegable", "Link fijo para compartir"],
    hosting:
      `Hosting: ${pricing.hosting.mesesSinCargo} meses sin cargo. Después, ${usd(pricing.hosting.mensual)} por mes ` +
      `o ${usd(pricing.hosting.anual)} por año, por tour.`,
    cta: "Pedir presupuesto por WhatsApp",
    ctaNota: "Se abre WhatsApp con el mensaje listo. Lo podés editar antes de enviarlo.",
  },

  features: {
    title: "Lo que incluye",
    titleAccent: "y lo que no.",
    incluye: {
      label: "Incluye",
      items: [
        {
          titulo: "Captura 360",
          detalle:
            "Vamos al lugar y capturamos en 360 los ambientes que definas, en una sola visita. No hace falta que prepares nada más que el acceso.",
        },
        {
          titulo: "Recorrido navegable",
          detalle:
            "Unimos las capturas en un recorrido con puntos de paso donde tienen sentido, para que se entienda la circulación real del lugar.",
        },
        {
          titulo: "Hosting y link",
          detalle:
            "El tour queda alojado en nuestra infraestructura con un link fijo, listo para pegar en cualquier lado. " +
            precioHosting,
        },
        {
          titulo: "Funciona en cualquier lado",
          detalle:
            "Celular, tablet o computadora, sin instalar nada. El interesado toca el link que le compartiste y entra directo.",
        },
      ],
    },
    noIncluye: {
      label: "No incluye",
      items: [
        "Retoque de decoración o home staging virtual",
        "Planos ni renders 3D de obra",
        "Fotografía de producto (va aparte, es otro servicio)",
      ],
      nota: "Preferimos decirlo antes: si necesitás algo de esta lista, lo hablamos y vemos cómo resolverlo.",
    },
  },

  proceso: {
    title: "Tres pasos,",
    titleAccent: "sin vueltas.",
    pasos: [
      {
        n: "01",
        titulo: "Coordinamos la producción",
        texto:
          "Vamos al lugar y capturamos los ambientes en 360. Una visita, sin que tengas que preparar nada más que el acceso.",
      },
      {
        n: "02",
        titulo: "Armamos el recorrido",
        texto:
          "Unimos los ambientes en un recorrido navegable, con los puntos de paso donde tienen sentido.",
      },
      {
        n: "03",
        titulo: "Te damos el link",
        texto:
          "Queda alojado y listo para pegar en el portal, en tu ficha, en WhatsApp o en el cartel. No necesitás instalar nada.",
      },
    ],
  },

  clientes: {
    title: "Inmobiliarias y comercios",
    titleAccent: "que ya recorren distinto.",
    body: "Desde gimnasios hasta inmuebles en venta y alquiler temporario. Tocá una tarjeta para entrar al tour real.",
    ctaCategoria: "Ver tour",
    ctaMultiple: "Elegir propiedad",
    elegir: "Elegí la propiedad para entrar al tour",
    ctaTexto: "Gimnasio, veterinaria, departamento o casa: el proceso es el mismo.",
  },

  faq: {
    title: "Preguntas",
    titleAccent: "frecuentes.",
    items: [
      {
        pregunta: "¿Cuánto cuesta?",
        respuesta:
          precioTour +
          " Para superficies mayores o varias unidades, el valor depende de los metros: escribinos con el caso y te pasamos un presupuesto concreto, sin vueltas. " +
          pricing.pagoNota,
      },
      {
        pregunta: "¿Cuánto tarda la producción?",
        respuesta:
          "La captura en el lugar se hace en una sola visita. Después de eso, el armado del recorrido y la publicación del link tardan unos días: te confirmamos el plazo exacto cuando coordinamos, según la cantidad de ambientes.",
      },
      {
        pregunta: "¿Qué necesito preparar antes de la visita?",
        respuesta:
          "Poco: que el lugar esté ordenado y con buena luz, y darnos acceso en el horario acordado. Del resto nos encargamos nosotros.",
      },
      {
        pregunta: "¿El tour funciona en cualquier celular?",
        respuesta:
          "Sí. No hace falta instalar nada: se abre directo desde el navegador, tanto en celular como en computadora.",
      },
      {
        pregunta: "¿Puedo pedir un tour para varios ambientes o sucursales?",
        respuesta:
          "Sí, se arma según la cantidad de ambientes o unidades que necesites. Contanos el caso por WhatsApp y te pasamos el presupuesto puntual.",
      },
      {
        pregunta: "¿Cuánto cuesta el hosting?",
        respuesta: precioHosting,
      },
      {
        pregunta: "¿Me sirve si ya tengo fotos?",
        respuesta:
          "Las fotos muestran el lugar. El tour deja recorrerlo: distribución, luz y si cierra o no. Por eso se coordinan menos visitas, y las que se hacen vienen con una decisión más armada. También rinde si el interesado está en otra ciudad y no puede pasar hoy.",
      },
      {
        pregunta: "¿El link vence en algún momento?",
        respuesta:
          "No, el link queda fijo mientras el hosting esté activo (los primeros 3 meses van sin cargo). Si el lugar cambia, se puede actualizar la producción.",
      },
    ],
  },

  closing: {
    title: "Arrancá",
    titleAccent: "con uno solo.",
    body: "Contanos qué propiedad o local tenés en mente y te pasamos presupuesto y tiempos. Empezás por uno solo, ves el resultado y después decidís el resto.",
    stat: { value: 11, suffix: "+", label: "tours ya publicados" },
    ctaPrimary: "Pedir presupuesto por WhatsApp",
    mensaje: "Hola! Vi la web de tours 360 y quiero arrancar con un lugar.",
    celularAlt: "Tour de un departamento abierto en un celular, con el menú de ambientes, mapa y fotos",
  },

  footer: {
    tagline: "Tours virtuales, fotografía y CRM para inmobiliarias y comercios.",
    lugar: "Mar del Plata, Buenos Aires",
    email: "info@showtimeprop.com",
  },

  whatsappFloat: {
    label: "Escribinos por WhatsApp",
    mensaje: "Hola! Vi la web de tours 360 y tengo una consulta.",
  },
};
