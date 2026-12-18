import { defineGuide } from "@/lib/blog/guide-schema";

// Guía PDF de B19 (hoja «Guías PDF», checklist imprimible): pág. 1, checklist
// de las 10 herramientas y consumibles; pág. 2, plan de inversión por etapa y
// espacio para notas. Sin precios ni marcas. Portada aparte (3 páginas).
export default defineGuide({
  topicId: "B19",
  slug: "herramientas-esenciales-para-iniciar-negocio-de-plomeria",
  titulo: "Checklist inicial: caja de herramientas del plomero",
  subtitulo: "Marca lo que ya tienes, ubica lo que falta y planea tus compras por etapa conforme crece tu negocio.",
  paginas: [
    {
      titulo: "Las 10 herramientas y los consumibles",
      intro: "Marca lo que ya tienes. El nivel de inversión es relativo: básico, medio o alto. Consulta los precios actuales en el catálogo o en el mostrador.",
      bloques: [
        {
          type: "tabla",
          titulo: "Mi caja de herramientas",
          columnas: ["Herramienta", "Para qué", "Inversión", "Ya la tengo"],
          anchos: [1.6, 2.4, 1.1, 1],
          filas: [
            ["Llave stillson", "Tubo y conexiones roscadas de fierro", "Media", "______"],
            ["Llave ajustable (perica)", "Tuercas de llaves y mezcladoras", "Básica", "______"],
            ["Cortatubos", "Corte derecho y sin rebaba", "Básica a media", "______"],
            ["Termofusora", "Unir tubería PPR", "Alta", "______"],
            ["Soplete", "Soldar cobre", "Media", "______"],
            ["Arco con segueta", "Cortar fierro y tornillos", "Básica", "______"],
            ["Pinzas de presión", "Sujetar y sacar tuercas barridas", "Básica", "______"],
            ["Flexómetro", "Medir tramos y alturas", "Básica", "______"],
            ["Nivel", "Pendientes y muebles derechos", "Básica", "______"],
            ["Sonda destapacaños", "Lavabos, fregaderos y coladeras", "Básica a media", "______"],
          ],
        },
        {
          type: "checklist",
          titulo: "Consumibles que siempre traigo",
          items: [
            "Cinta teflón y sellador para roscas",
            "Pegamento y limpiador para PVC",
            "Soldadura, pasta y lija o fibra para cobre",
            "Hojas de segueta de repuesto",
            "Empaques, cespol, conexiones y mangueras flexibles",
            "Trapo, cubeta y guantes",
          ],
        },
      ],
    },
    {
      titulo: "Plan de inversión por etapa",
      intro: "Compra cada herramienta cuando un trabajo real te la pida. Anota tus fechas y tus pendientes.",
      bloques: [
        {
          type: "tabla",
          titulo: "Mis etapas",
          columnas: ["Etapa", "Qué comprar", "Cuándo"],
          anchos: [1.2, 2.8, 1.2],
          filas: [
            ["1. Arranque", "Llaves, pinzas, flexómetro, segueta, sonda manual y consumibles", "__________"],
            ["2. Instalaciones", "Cortatubos, termofusora, soplete y nivel", "__________"],
            ["3. Crecimiento", "Taladro con brocas para muro, sonda eléctrica, llave para lavabo y tarraja", "__________"],
          ],
        },
        {
          type: "consejo",
          titulo: "Dónde invertir y dónde ahorrar",
          mitad: true,
          texto: "Calidad profesional en lo que recibe fuerza o calor: llaves, cortatubos, termofusora y soplete. Gama económica en lo que se desgasta o se pierde: flexómetro, nivel, segueta y sonda manual.",
        },
        {
          type: "consejo",
          titulo: "Organiza tu caja",
          mitad: true,
          texto: "En la caja pequeña, lo de todos los días. En la camioneta, lo pesado y de instalación. Usa un organizador con divisiones para empaques y conexiones.",
        },
        {
          type: "tabla",
          titulo: "Notas",
          columnas: ["Pendiente", "Para qué trabajo"],
          anchos: [2, 2],
          filas: [
            ["______________________", "______________________"],
            ["______________________", "______________________"],
            ["______________________", "______________________"],
            ["______________________", "______________________"],
          ],
        },
      ],
    },
  ],
});
