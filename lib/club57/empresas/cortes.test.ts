import { describe, expect, it } from "vitest";
import {
  agruparPorEmpleado,
  detallePorProducto,
  diasEntre,
  fechaCorta,
  fechaLarga,
  periodoLabel,
  plazoPago,
  restantesLabel,
  sumarDias,
  totalEnvios,
  type CicloLinea,
} from "./cortes";

const pedido = (over: Partial<CicloLinea>): CicloLinea => ({
  tipo: "pedido",
  order_id: "o1",
  order_number: "F57-1",
  fecha: "2026-11-10T16:00:00Z",
  empleado_id: "e1",
  empleado_nombre: "Rosa",
  numero_empleado: "7",
  status: "entregado",
  subtotal: 100,
  shipping_cost: 0,
  total: 100,
  items: [{ product_name: "Martillo", variant_label: "Único", sku: "100", quantity: 2, unit_price: 50 }],
  concepto: null,
  ...over,
});

describe("cortes", () => {
  it("agrupa por empleado y suma", () => {
    const g = agruparPorEmpleado([
      pedido({}),
      pedido({ order_number: "F57-2", total: 250.5, shipping_cost: 99 }),
      pedido({ empleado_id: "e2", empleado_nombre: "Ana", total: 10 }),
      { ...pedido({}), tipo: "ajuste", empleado_id: null, empleado_nombre: null, total: -50, concepto: "Saldo a favor" },
    ]);
    expect(g.map((e) => [e.nombre, e.pedidos.length, e.total])).toEqual([
      ["Ana", 1, 10],
      ["Rosa", 2, 350.5],
    ]);
  });

  it("detalle por producto y envíos", () => {
    const lineas = [
      pedido({}),
      pedido({
        shipping_cost: 99,
        items: [
          { product_name: "Martillo", variant_label: "Único", sku: "100", quantity: 1, unit_price: 50 },
          { product_name: "Pinza", variant_label: "8 in", sku: "200", quantity: 3, unit_price: 80 },
        ],
      }),
    ];
    expect(detallePorProducto(lineas)).toEqual([
      { sku: "200", producto: "Pinza (8 in)", cantidad: 3, importe: 240 },
      { sku: "100", producto: "Martillo", cantidad: 3, importe: 150 },
    ]);
    expect(totalEnvios(lineas)).toBe(99);
  });

  it("formatea periodos y fechas sin corrimiento de zona", () => {
    expect(periodoLabel("2026-11-01", "2026-11-30")).toBe("1 nov – 30 nov 2026");
    expect(fechaCorta("2026-12-15")).toBe("15 dic 2026");
  });
});

describe("plazo de pago (días naturales desde la factura)", () => {
  const facturado = { estado: "facturado" as const, periodo_fin: "2027-06-30", pago_vence: "2027-07-06" };

  it("suma y resta días naturales, fines de semana incluidos", () => {
    expect(sumarDias("2027-07-01", 5)).toBe("2027-07-06");
    expect(sumarDias("2027-02-28", 1)).toBe("2027-03-01");
    expect(diasEntre("2027-07-03", "2027-07-06")).toBe(3);
    expect(fechaLarga("2027-07-06")).toBe("martes 6 de julio");
  });

  it("cuenta los días que quedan y marca hoy dentro del plazo", () => {
    const p = plazoPago(facturado, 5, "2027-07-03");
    expect(p?.vence).toBe("2027-07-06");
    expect(p?.estimado).toBe(false);
    expect(p?.restantes).toBe(3);
    expect(p?.dias.map((d) => d.fecha)).toEqual(["2027-07-02", "2027-07-03", "2027-07-04", "2027-07-05", "2027-07-06"]);
    expect(p?.dias.map((d) => d.estado)).toEqual(["pasado", "hoy", "futuro", "futuro", "futuro"]);
    expect(p?.dias[4].ultimo).toBe(true);
  });

  it("antes de facturar estima el vencimiento desde el día 1 (o desde hoy si ya pasó)", () => {
    const porFacturar = { estado: "conciliado" as const, periodo_fin: "2027-06-30", pago_vence: null };
    expect(plazoPago(porFacturar, 5, "2027-07-01")).toMatchObject({ vence: "2027-07-06", estimado: true });
    expect(plazoPago(porFacturar, 5, "2027-07-03")?.vence).toBe("2027-07-08");
  });

  it("no aplica a cortes abiertos, pagados o sin plazo", () => {
    expect(plazoPago({ ...facturado, estado: "pagado" }, 5, "2027-07-03")).toBeNull();
    expect(plazoPago({ ...facturado, estado: "abierto" }, 5, "2027-07-03")).toBeNull();
    expect(plazoPago(facturado, null, "2027-07-03")).toBeNull();
  });

  it("dice el tiempo restante en palabras", () => {
    expect(restantesLabel(3)).toBe("Te quedan 3 días");
    expect(restantesLabel(1)).toBe("Mañana es el último día");
    expect(restantesLabel(0)).toBe("Hoy es el último día");
    expect(restantesLabel(-1)).toBe("Venció ayer");
    expect(restantesLabel(-4)).toBe("Venció hace 4 días");
  });
});
