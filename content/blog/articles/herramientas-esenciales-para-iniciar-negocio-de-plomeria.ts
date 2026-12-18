import { defineArticle } from "@/lib/blog/article-schema";
import { catalogHref } from "@/content/blog/catalog-links";

// B19 · Corto · Pilar del clúster Oficios y negocio ferretero. Regla del
// brief: conocimiento general, sin precios; el nivel de inversión se expresa
// como básico / medio / alto y remite al catálogo. Herramientas solo por
// búsqueda o categoría, sin marcas ni modelos. Público: plomeros y
// contratistas de Querétaro. Puesta al día del calendario: se publica al
// mergearse (17 de diciembre).
export default defineArticle({
  topicId: "B19",
  slug: "herramientas-esenciales-para-iniciar-negocio-de-plomeria",
  title: "Las 10 herramientas esenciales para iniciar tu propio negocio de plomería",
  seoTitle: "10 herramientas de plomero para iniciar tu negocio",
  metaDescription:
    "Lista de las 10 herramientas esenciales para comenzar como plomero independiente: qué comprar primero, qué buscar y cómo armar tu caja.",
  keyword: "herramientas de plomero",
  secondaryKeywords: [
    "herramientas para plomería",
    "caja de herramientas de plomero",
    "cómo iniciar un negocio de plomería",
    "herramientas básicas de plomería",
  ],
  cluster: "oficios-y-negocio-ferretero",
  pillar: true,
  publishAt: "2026-12-17T08:00:00-06:00",
  updatedAt: "2026-12-17T08:00:00-06:00",
  intro:
    "Para arrancar tu propio negocio de plomería no necesitas un taller completo: con diez **herramientas de plomero** bien elegidas puedes atender la mayoría de los trabajos de una casa, desde una fuga en el lavabo hasta una instalación nueva de agua. La clave es comprar primero lo que vas a usar todos los días, invertir más en las herramientas que reciben fuerza o calor, y dejar lo especializado para cuando el trabajo lo pida. Aquí tienes la lista, para qué sirve cada una, qué revisar al comprarla y cómo organizar tu caja.",
  blocks: [
    { type: "h2", text: "Qué trabajos vas a ofrecer primero" },
    {
      type: "p",
      text: "Antes de comprar, define tus primeros servicios. La mayoría de los plomeros que empiezan en Querétaro arrancan con reparaciones de casa: fugas, cambio de llaves y mezcladoras, destapes, conexión de tinacos, calentadores y sanitarios. Después crecen hacia instalaciones completas en obra nueva o remodelaciones. Tu caja inicial debe cubrir lo primero y dejar espacio para lo segundo.",
    },
    {
      type: "p",
      text: "También conviene saber con qué tuberías vas a trabajar más, porque cada material pide herramientas distintas. Si tienes dudas, repasa la [[B04|diferencia entre tubería ppr y pvc]], CPVC y cobre.",
    },

    { type: "h2", text: "Las 10 herramientas de plomero, una por una" },
    {
      type: "steps",
      items: [
        { title: "Llave stillson", text: "Para apretar y aflojar tubo y conexiones roscadas de fierro. Busca mordazas bien templadas y mango cómodo. Conviene tener dos tamaños. Inversión: media." },
        { title: "Llave ajustable (perica)", text: "Para tuercas de llaves, mangueras y conexiones de mezcladoras sin marcar el cromado. Revisa que la quijada no tenga juego. Inversión: básica." },
        { title: "Cortatubos", text: "Corta tubo de cobre, PVC o PPR derecho y sin rebaba, lo que evita fugas en la unión. Busca rodaja de repuesto disponible. Inversión: básica a media." },
        { title: "Termofusora", text: "Indispensable para unir tubería PPR. Revisa que traiga los dados de las medidas que más vas a usar y control de temperatura. Inversión: alta." },
        { title: "Soplete", text: "Para soldar cobre con soldadura y pasta. Busca encendido seguro y boquilla que se pueda cambiar. Inversión: media." },
        { title: "Arco con segueta", text: "Para cortar tubo de fierro, tornillos oxidados o donde no entra el cortatubos. Ten hojas de repuesto. Inversión: básica." },
        { title: "Pinzas de presión", text: "Sujetan una pieza mientras trabajas con la otra mano o sacan tuercas barridas. Busca un buen mecanismo de ajuste. Inversión: básica." },
        { title: "Flexómetro", text: "Para medir tramos, alturas de salidas y distancias. Busca cinta legible y gancho firme. Inversión: básica." },
        { title: "Nivel", text: "Para que los desagües tengan la pendiente correcta y los muebles de baño queden derechos. Uno de tamaño mediano cabe en la caja. Inversión: básica." },
        { title: "Sonda o guía destapacaños", text: "Para destapar lavabos, fregaderos y coladeras sin químicos agresivos. Empieza con una manual de buen largo. Inversión: básica a media." },
      ],
    },
    {
      type: "p",
      text: "Encuentra estas herramientas en la categoría de [herramienta](" +
        catalogHref("herramienta") +
        ") o búscalas directo: [llave stillson](/buscar?q=llave%20stillson), [cortatubos](/buscar?q=cortatubos), [termofusora](/buscar?q=termofusora), [soplete](/buscar?q=soplete), [pinzas de presión](/buscar?q=pinzas%20de%20presion) y [sonda destapacaños](/buscar?q=sonda). Los precios están en cada producto del catálogo.",
    },
    { type: "cta" },

    { type: "h2", text: "Qué comprar de calidad profesional y qué de gama económica" },
    {
      type: "p",
      text: "No todo tiene que ser lo más caro. La regla práctica: invierte más en lo que recibe fuerza, calor o uso diario, y ahorra en lo que se desgasta o se pierde.",
    },
    {
      type: "table",
      caption: "Dónde invertir y dónde ahorrar",
      headers: ["Conviene calidad profesional", "Puede ser gama económica"],
      rows: [
        ["Llave stillson y llave ajustable", "Flexómetro"],
        ["Termofusora", "Arco con segueta"],
        ["Soplete", "Nivel"],
        ["Cortatubos", "Sonda manual"],
      ],
    },

    { type: "h2", text: "Consumibles que siempre debes traer" },
    {
      type: "ul",
      items: [
        "**Cinta teflón** para sellar roscas. Aprende a aplicarla en el sentido correcto: te lo explicamos en nuestra guía de [[B13|cinta teflón]].",
        "Sellador para roscas, pegamento para PVC y limpiador.",
        "Soldadura y pasta para cobre, y lija o fibra para limpiar el tubo.",
        "Hojas de segueta de repuesto.",
        "Empaques, cespol, conexiones y mangueras flexibles de las medidas más comunes.",
        "Trapo, cubeta y guantes.",
      ],
    },
    {
      type: "p",
      text: "Todo esto lo encuentras en la categoría de [plomería](" +
        catalogHref("plomeria") +
        ").",
    },

    { type: "h2", text: "Cómo organizar tu caja y tu camioneta" },
    {
      type: "p",
      text: "Separa en una caja pequeña lo que usas en casi todos los servicios (llaves, pinzas, flexómetro, teflón y sonda) y deja en la camioneta lo pesado o de instalación (termofusora, soplete, nivel y conexiones). Así no cargas todo en cada visita. Un organizador con divisiones para empaques y conexiones te ahorra tiempo y vueltas a la ferretería. Si un destape es tu servicio más frecuente, ten a la mano lo que necesitas para [[B11|cómo destapar un lavabo]] sin dañar la tubería.",
    },

    { type: "h2", text: "Siguientes herramientas cuando crezca el negocio" },
    {
      type: "p",
      text: "Cuando empieces a tomar obras completas, el siguiente paso suele ser un taladro con brocas para muro, una sonda eléctrica para drenajes largos, un juego de llaves para lavabo de difícil acceso y una tarraja para hacer rosca en tubo de fierro. Compra cada una cuando un trabajo real te la pida, no antes.",
    },
    {
      type: "p",
      text: "Si eres plomero o contratista, regístrate en [[B10|Club 57 de Ferretería 57]]: cada compra de herramienta y material suma puntos que después cambias en el catálogo de canje. Y si quieres revisar tu lista con alguien que conoce el oficio, ven al mostrador.",
    },
  ],
  faq: [
    {
      q: "¿Qué herramientas necesita un plomero para empezar?",
      a: "Con diez herramientas cubres la mayoría de los trabajos de una casa: llave stillson, llave ajustable, cortatubos, termofusora, soplete, arco con segueta, pinzas de presión, flexómetro, nivel y una sonda destapacaños. A eso súmale consumibles como cinta teflón, pegamento para PVC, soldadura y empaques. Lo demás se compra cuando un trabajo lo pide.",
    },
    {
      q: "¿Cuánto cuesta equipar a un plomero principiante?",
      a: "Depende de los servicios que vas a ofrecer y de la gama que elijas. La termofusora y el soplete son lo que más pesa en la inversión inicial, mientras que flexómetro, nivel, segueta y pinzas son de inversión básica. Arma tu lista con esta guía y consulta los precios actuales en el catálogo o en el mostrador de Ferretería 57.",
    },
    {
      q: "¿Qué herramientas conviene comprar de mayor calidad primero?",
      a: "Las que reciben fuerza o calor y las que usas todos los días: llave stillson, llave ajustable, cortatubos, termofusora y soplete. Una herramienta de mala calidad en estos casos se barre, marca las piezas o falla a mitad del trabajo. Flexómetro, nivel, segueta y sonda manual pueden empezar en gama económica.",
    },
  ],
  guia: { titulo: "Checklist inicial: caja de herramientas del plomero" },
  relatedTopicIds: ["B04", "B11", "B13", "B25", "B27", "B31", "B33", "B37", "B39", "B52"],
});
