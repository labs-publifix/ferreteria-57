import { defineArticle } from "@/lib/blog/article-schema";
import { catalogHref } from "@/content/blog/catalog-links";

// B18 · Fondo · Plomería y agua. Regla de redacción del brief: la tabla de
// tipo de casa → bomba es orientativa y remite a la ficha técnica para la
// potencia; sin cifras de HP, litros ni metros. La carga dinámica se explica
// sin fórmulas. Sin marcas de bombas: búsquedas y categoría de plomería.
// Puesta al día del calendario: se publica al mergearse (17 de diciembre).
export default defineArticle({
  topicId: "B18",
  slug: "como-elegir-bomba-de-agua-periferica-centrifuga",
  title: "Cómo elegir una bomba de agua (periférica o centrífuga) según los pisos de tu casa",
  seoTitle: "Bomba de agua para casa: periférica o centrífuga",
  metaDescription:
    "Elige entre bomba periférica, centrífuga o presurizadora según los pisos, la cisterna y la presión que necesitas en casa.",
  keyword: "bomba de agua para casa",
  secondaryKeywords: [
    "bomba periférica o centrífuga",
    "qué bomba necesito para mi casa",
    "bomba presurizadora",
    "cuántos hp necesita mi bomba",
    "bomba para cisterna",
  ],
  cluster: "plomeria-y-agua",
  pillar: false,
  publishAt: "2026-12-17T08:00:00-06:00",
  updatedAt: "2026-12-17T08:00:00-06:00",
  intro:
    "Para elegir una **bomba de agua para casa** necesitas responder tres preguntas: qué trabajo va a hacer (subir agua de la cisterna al tinaco o dar presión a las llaves), a qué altura y qué tan lejos tiene que llevar el agua, y cuántas salidas se van a usar al mismo tiempo. Con esas respuestas sabrás si te conviene una periférica, una centrífuga, una presurizadora o una sumergible. En esta guía te explicamos cada tipo, cómo leer la ficha técnica sin fórmulas, qué piezas lleva la instalación y los errores que más bombas queman.",
  blocks: [
    { type: "h2", text: "Para qué sirve una bomba y cuándo la necesitas" },
    {
      type: "p",
      text: "En la mayoría de las casas del Bajío el agua de la red llega a una cisterna y de ahí tiene que subir al tinaco. Esa subida no ocurre sola: la hace una bomba. Hay un segundo caso igual de común: el tinaco está en la azotea, pero no tiene suficiente altura sobre la regadera del segundo piso, y el agua sale sin fuerza. Ahí la bomba no sube agua al tinaco, sino que le da presión a la casa.",
    },
    {
      type: "ul",
      items: [
        "**Necesitas bomba para subir agua** si tienes cisterna y tinaco, o si el agua de la calle no llega con fuerza para llenar el tinaco.",
        "**Necesitas bomba presurizadora** si el agua sale débil en las salidas más altas o lejanas, o si el calentador no enciende porque no le llega suficiente presión.",
        "**Necesitas una sumergible** si vas a sacar agua de un pozo, de una cisterna muy profunda o de un lugar inundado.",
      ],
    },
    {
      type: "p",
      text: "Si apenas estás planeando la reserva de agua, primero resuelve el depósito: en nuestra guía para [[B07|instalar tinaco]] o cisterna te explicamos cómo decidir el tamaño y la ubicación. La bomba se elige después, en función de esa instalación.",
    },

    { type: "h2", text: "Periférica, centrífuga, presurizadora y sumergible" },
    {
      type: "p",
      text: "Las cuatro mueven agua, pero cada una está pensada para un trabajo distinto. La diferencia principal entre una **bomba periférica o centrífuga** es que la periférica da más altura con poco caudal, y la centrífuga mueve más agua con menos altura.",
    },
    {
      type: "table",
      caption: "Tipos de bomba de agua para casa",
      headers: ["Tipo", "Lo que hace mejor", "Uso típico en casa"],
      rows: [
        ["Periférica", "Sube el agua a buena altura, aunque con poco caudal", "Llenar el tinaco desde la cisterna en casas de uno o dos pisos"],
        ["Centrífuga", "Mueve mucha agua con altura moderada", "Llenar tinacos grandes, riego, casas con varias salidas en uso al mismo tiempo"],
        ["Presurizadora", "Mantiene la presión pareja en las llaves y regaderas", "Casas donde el agua sale débil aunque el tinaco esté lleno"],
        ["Sumergible", "Trabaja dentro del agua, empujándola hacia arriba", "Pozos, cisternas profundas o achicar agua"],
      ],
    },
    {
      type: "p",
      text: "Una **bomba presurizadora** normalmente se instala a la salida del tinaco o de un hidroneumático y se enciende sola cuando abres una llave. Algunas traen un control electrónico de flujo y otras trabajan con un tanque de presión. Una **bomba para cisterna** puede ser periférica o centrífuga: lo que importa es la altura a la que va a subir el agua y la distancia que recorre.",
    },
    { type: "cta" },

    { type: "h2", text: "Cómo elegir tu bomba de agua para casa: pisos, altura, caudal y salidas" },
    {
      type: "p",
      text: "La pregunta más común en el mostrador es **qué bomba necesito para mi casa**. La respuesta sale de cinco datos que puedes reunir tú mismo antes de ir a comprar:",
    },
    {
      type: "steps",
      items: [
        { title: "Cuenta los pisos", text: "Cuántos niveles tiene la casa y en cuál está el tinaco. Cada piso que sube el agua le pide más trabajo a la bomba." },
        { title: "Mide la altura", text: "Desde el nivel del agua en la cisterna (cuando está baja) hasta la entrada del tinaco. Es la altura que la bomba tiene que vencer." },
        { title: "Mide la distancia", text: "El recorrido completo de la tubería, incluidos los tramos horizontales. Un tubo largo frena el agua aunque no suba." },
        { title: "Cuenta los codos y conexiones", text: "Cada codo, válvula y reducción también resta fuerza. No hace falta ser exacto: con saber si son pocos o muchos basta." },
        { title: "Cuenta las salidas en uso", text: "Si en tu casa se bañan dos personas mientras funciona la lavadora, necesitas más caudal que si solo hay una regadera a la vez." },
      ],
    },
    {
      type: "p",
      text: "Con esos datos entra un concepto que vas a ver en las fichas técnicas: la **carga dinámica total**. Suena complicado, pero es simplemente la altura que sube el agua más todo lo que la frena en el camino (tubo largo, codos, válvulas). Por eso una bomba que funciona bien en una casa de un piso con la cisterna junto a la escalera puede quedarse corta en otra casa igual, pero con la cisterna al fondo del patio.",
    },
    {
      type: "callout",
      variant: "nota",
      title: "Cómo leer la ficha técnica",
      text: "Cada bomba trae en su etiqueta o en su ficha técnica una tabla o curva que relaciona la altura con el caudal. Busca el punto que corresponde a tu altura más la distancia: el caudal que marca ahí es el que vas a recibir. Si tu altura queda al final de la curva, elige el modelo siguiente.",
    },
    {
      type: "p",
      text: "Sobre **cuántos HP necesita mi bomba**: la potencia es la consecuencia de los datos anteriores, no el punto de partida. Dos bombas de la misma potencia pueden dar resultados muy distintos según su tipo y su diseño. Elige por altura y caudal en la ficha técnica, y usa la potencia solo para comparar modelos parecidos y para revisar que tu instalación eléctrica la soporta.",
    },

    { type: "h2", text: "Instalación: succión, válvula check, protección y cebado" },
    {
      type: "p",
      text: "Una buena bomba mal instalada dura poco. Estas son las partes que no pueden faltar:",
    },
    {
      type: "ul",
      items: [
        "**Tubo de succión corto y recto**, del diámetro que pide el manual. Si es más delgado o tiene muchos codos, la bomba se esfuerza de más.",
        "**Válvula de pie (pichancha)** en la punta del tubo dentro de la cisterna: mantiene el tubo lleno de agua y filtra lo grueso.",
        "**Válvula check** a la salida: evita que el agua regrese cuando la bomba se apaga.",
        "**Control de nivel o flotador eléctrico**: apaga la bomba cuando el tinaco se llena o cuando la cisterna se queda sin agua.",
        "**Conexión eléctrica protegida**: con interruptor propio, tierra física y a cubierto de la lluvia.",
        "**Base firme y ventilada**, para que el motor no se caliente ni vibre.",
      ],
    },
    {
      type: "p",
      text: "El material de la tubería también cuenta. Para elegirlo, revisa la [[B04|diferencia entre tubería ppr y pvc]], CPVC y cobre. En la categoría de [plomería](" +
        catalogHref("plomeria") +
        ") encuentras conexiones y válvulas, y puedes buscar [bomba de agua](/buscar?q=bomba%20de%20agua), [bomba periférica](/buscar?q=bomba%20periferica), [válvula check](/buscar?q=valvula%20check), [pichancha](/buscar?q=pichancha) o [flotador eléctrico](/buscar?q=flotador%20electrico) para ver lo que tenemos.",
    },
    {
      type: "callout",
      variant: "seguridad",
      title: "Antes de encenderla, cébala",
      text: "Cebar es llenar de agua el cuerpo de la bomba y el tubo de succión antes de encenderla. Una bomba que arranca sin agua se daña en poco tiempo. Sigue el procedimiento del manual y desconecta la corriente antes de abrir cualquier tapón.",
    },

    { type: "h2", text: "Tabla guía: tipo de casa → bomba orientativa" },
    {
      type: "p",
      text: "Esta tabla te sirve para llegar al mostrador con una idea clara. Es orientativa: la potencia y el modelo exactos dependen de tu altura, tu distancia y la ficha técnica de cada bomba.",
    },
    {
      type: "table",
      caption: "Qué bomba considerar según tu casa (orientativo, valida con la ficha técnica)",
      headers: ["Tu casa", "Bomba a considerar", "Qué revisar en la ficha"],
      rows: [
        ["Un piso, cisterna cerca del tinaco", "Periférica pequeña para subir agua", "Que la altura de tu tinaco quede cómoda dentro de su curva"],
        ["Dos pisos, cisterna cerca", "Periférica de mayor altura o centrífuga pequeña", "Altura total más los tramos horizontales"],
        ["Dos o tres pisos, cisterna lejos o muchos codos", "Centrífuga", "Caudal a tu carga dinámica total, no solo a la altura"],
        ["El agua sale débil arriba aunque el tinaco esté lleno", "Presurizadora a la salida del tinaco", "Número de salidas que soporta y presión de arranque"],
        ["Pozo o cisterna muy profunda", "Sumergible", "Profundidad máxima y diámetro del pozo"],
      ],
    },

    { type: "h2", text: "Errores que queman la bomba" },
    {
      type: "ol",
      items: [
        "**Dejarla trabajar en seco.** Sin control de nivel, la bomba sigue encendida cuando la cisterna se vacía y el motor se sobrecalienta.",
        "**No cebarla** al instalarla o después de una reparación.",
        "**Succión con fugas de aire.** Una rosca mal sellada en el tubo de succión deja entrar aire y la bomba pierde fuerza. Sella las uniones con cinta teflón o con el sellador que indique el fabricante.",
        "**Elegirla por potencia y no por altura.** Una bomba que trabaja al límite de su curva se esfuerza siempre.",
        "**Instalación eléctrica improvisada**: extensiones, cables delgados o sin tierra física.",
        "**Dejarla a la intemperie** sin protección contra la lluvia y el sol directo.",
        "**Olvidar el mantenimiento**: limpiar la pichancha y revisar que el flotador corte a tiempo.",
      ],
    },
    {
      type: "p",
      text: "Si después de instalarla el agua sigue saliendo débil, revisa primero filtros, válvulas a medio cerrar y fugas antes de cambiar de bomba. Y si tienes dudas, trae a Ferretería 57 las medidas de tu instalación (altura, distancia, número de pisos y salidas) y una foto: te ayudamos a elegir la bomba y armar la lista de piezas.",
    },
  ],
  faq: [
    {
      q: "¿Qué bomba de agua necesito para una casa de dos pisos?",
      a: "Depende de dónde esté la cisterna y qué tan lejos quede el tinaco. Si están cerca, suele bastar una periférica con buena altura. Si el recorrido es largo o lleva muchos codos, conviene una centrífuga. Mide la altura desde el agua de la cisterna hasta el tinaco, suma la distancia de la tubería y busca en la ficha técnica un modelo que dé el caudal que necesitas a esa carga.",
    },
    {
      q: "¿Cuál es la diferencia entre bomba periférica y centrífuga?",
      a: "La periférica está diseñada para subir el agua a buena altura con poco caudal, por eso es común para llenar el tinaco en casas de uno o dos pisos. La centrífuga mueve mucha más agua, pero con menos altura por cada unidad de potencia. Si necesitas llenar rápido un tinaco grande o abastecer varias salidas a la vez, la centrífuga suele ser mejor opción.",
    },
    {
      q: "¿Cuántos HP debe tener mi bomba?",
      a: "No existe una potencia correcta para todas las casas. La potencia depende de la altura que sube el agua, la distancia de la tubería, los codos y el caudal que quieres. Primero reúne esos datos y busca en la ficha técnica el modelo cuya curva te dé el caudal necesario a tu altura. Después revisa que tu instalación eléctrica soporte esa potencia.",
    },
  ],
  guia: { titulo: "Guía de selección de bomba de agua" },
  relatedTopicIds: ["B04", "B07", "B23", "B52"],
});
