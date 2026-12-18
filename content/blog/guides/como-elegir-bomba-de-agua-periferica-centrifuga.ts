import { defineGuide } from "@/lib/blog/guide-schema";

// Guía PDF de B18 (hoja «Guías PDF»): pág. 1, cuestionario (pisos, distancia,
// altura, uso) y tabla orientativa de tipo de casa → bomba; pág. 2, checklist
// de instalación y errores comunes. Sin cifras de potencia: remite a la ficha
// técnica. Portada aparte (3 páginas en total).
export default defineGuide({
  topicId: "B18",
  slug: "como-elegir-bomba-de-agua-periferica-centrifuga",
  titulo: "Guía de selección de bomba de agua",
  subtitulo: "Reúne los datos de tu casa, identifica el tipo de bomba que te conviene y deja la instalación lista para que dure.",
  paginas: [
    {
      titulo: "¿Qué bomba necesito?",
      intro: "Llena este cuestionario antes de ir a comprar. Con estas respuestas, en el mostrador te pueden recomendar un modelo y revisar su ficha técnica contigo.",
      bloques: [
        {
          type: "tabla",
          titulo: "Datos de mi casa",
          columnas: ["Pregunta", "Mi respuesta"],
          anchos: [2.2, 1.8],
          filas: [
            ["¿Para qué la quiero? (subir agua al tinaco / dar presión / pozo)", "______________________"],
            ["¿Cuántos pisos tiene la casa y en cuál está el tinaco?", "______________________"],
            ["Altura desde el agua de la cisterna hasta la entrada del tinaco", "______________________"],
            ["Largo total de la tubería, incluidos los tramos horizontales", "______________________"],
            ["¿Cuántos codos y válvulas lleva el recorrido? (pocos / muchos)", "______________________"],
            ["¿Cuántas salidas se usan al mismo tiempo?", "______________________"],
            ["¿Tengo contacto con tierra física cerca de la bomba?", "______________________"],
          ],
        },
        {
          type: "tabla",
          titulo: "Tabla orientativa",
          columnas: ["Mi casa", "Bomba a considerar", "Qué revisar en la ficha"],
          anchos: [1.6, 1.4, 1.6],
          filas: [
            ["Un piso, cisterna cerca", "Periférica pequeña", "Que mi altura quede cómoda en su curva"],
            ["Dos pisos, cisterna cerca", "Periférica de mayor altura o centrífuga pequeña", "Altura más tramos horizontales"],
            ["Cisterna lejos o muchos codos", "Centrífuga", "Caudal a mi carga dinámica total"],
            ["Agua débil arriba con tinaco lleno", "Presurizadora", "Salidas que soporta y presión de arranque"],
            ["Pozo o cisterna muy profunda", "Sumergible", "Profundidad máxima y diámetro"],
          ],
        },
        {
          type: "consejo",
          titulo: "Carga dinámica total, sin fórmulas",
          texto: "Es la altura que sube el agua más todo lo que la frena en el camino: tubo largo, codos y válvulas. Busca ese punto en la curva de la ficha técnica; si queda al final de la curva, elige el modelo siguiente.",
        },
      ],
    },
    {
      titulo: "Instalación y errores comunes",
      intro: "Marca cada punto al terminarlo. Para la conexión eléctrica y el cebado, sigue el manual del fabricante.",
      bloques: [
        {
          type: "checklist",
          titulo: "Instalación",
          items: [
            "El tubo de succión es corto, recto y del diámetro que pide el manual.",
            "Puse válvula de pie (pichancha) en la punta del tubo dentro de la cisterna.",
            "Instalé válvula check a la salida de la bomba.",
            "Hay control de nivel o flotador eléctrico que la apaga con el tinaco lleno o la cisterna vacía.",
            "La bomba tiene interruptor propio, tierra física y está protegida de la lluvia y el sol.",
            "La base es firme y tiene ventilación.",
            "Sellé todas las roscas, sobre todo las de la succión.",
            "Cebé la bomba antes del primer arranque.",
            "Probé todas las uniones con la bomba trabajando.",
          ],
        },
        {
          type: "callout",
          variante: "seguridad",
          titulo: "Lo que más bombas quema",
          items: [
            "Trabajar en seco porque no hay control de nivel.",
            "Arrancar sin cebar.",
            "Entrada de aire por una rosca mal sellada en la succión.",
            "Elegirla por potencia y no por altura y caudal.",
            "Extensiones, cable delgado o conexión sin tierra física.",
          ],
        },
        {
          type: "callout",
          variante: "nota",
          titulo: "Mantenimiento",
          mitad: true,
          items: [
            "Limpio la pichancha de vez en cuando.",
            "Reviso que el flotador corte a tiempo.",
            "Escucho si hace ruidos o vibra distinto.",
          ],
        },
        {
          type: "consejo",
          titulo: "Si el agua sigue débil",
          mitad: true,
          texto: "Antes de cambiar la bomba, revisa filtros sucios, válvulas a medio cerrar y fugas. Trae tus medidas y una foto a Ferretería 57 y te ayudamos.",
        },
      ],
    },
  ],
});
