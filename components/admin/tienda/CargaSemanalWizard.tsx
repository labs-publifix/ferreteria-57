"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, FileSpreadsheet, Link2, Upload } from "lucide-react";
import { Button, buttonClassName } from "@/components/ui";
import {
  analizarCargaSemanal,
  confirmarCargaSemanal,
  type ConfirmarResponse,
} from "@/app/(admin)/admin/(protected)/lealtad/tienda/actions";
import { vincularClaveSicar } from "@/app/(admin)/admin/(protected)/lealtad/tienda/vinculos-actions";
import type { AnalisisCompleto } from "@/lib/club57/tienda/server";
import { MOTIVO_EXCLUSION_LABEL, type ClienteVista, type LineaVista } from "@/lib/club57/tienda/carga";
import { diasEntre, formatoDia, nombreSinNivel } from "@/lib/club57/tienda/normalize";

const pesos = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const fieldClass =
  "min-h-11 w-full rounded-md border border-brand-slate/30 bg-white px-3 py-2.5 font-sans text-sm text-brand-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-slate";
const labelClass = "mb-1.5 block font-sans text-sm font-medium text-brand-black";

export interface SemanaCargada {
  inicio: string;
  fin: string;
}

function sumarDias(dia: string, dias: number): string {
  const fecha = new Date(`${dia}T12:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
}

const horaVenta = (fecha: string) => `${formatoDia(fecha.slice(0, 10))} ${fecha.slice(11, 16)}`;

// Asistente de la carga semanal: 1 periodo → 2 archivos → 3 validación →
// 4 vista previa en cuatro grupos → 5 confirmar. Nada se guarda hasta el
// último paso; al confirmar el servidor vuelve a leer y validar los
// archivos.
export function CargaSemanalWizard({
  hoy,
  sugerida,
  cargadas,
}: {
  hoy: string;
  sugerida: SemanaCargada;
  cargadas: SemanaCargada[];
}) {
  const inicioId = useId();
  const finId = useId();
  const archivosId = useId();
  const [inicio, setInicio] = useState(sugerida.inicio);
  const [fin, setFin] = useState(sugerida.fin);
  const [archivos, setArchivos] = useState<File[]>([]);
  const [revisando, setRevisando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analisis, setAnalisis] = useState<AnalisisCompleto | null>(null);
  const [resultado, setResultado] = useState<ConfirmarResponse["resultado"] | null>(null);
  const [vinculando, setVinculando] = useState<string | null>(null);
  const [mensajeVinculo, setMensajeVinculo] = useState<string | null>(null);
  const confirmandoRef = useRef(false);

  const recarga = cargadas.some((semana) => semana.inicio === inicio && semana.fin === fin);
  const encimada = cargadas.find((semana) => !(semana.inicio === inicio && semana.fin === fin) && semana.inicio <= fin && semana.fin >= inicio);
  const dias = inicio && fin ? diasEntre(inicio, fin) + 1 : 0;

  function formData(): FormData {
    const form = new FormData();
    form.set("inicio", inicio);
    form.set("fin", fin);
    for (const archivo of archivos) form.append("archivos", archivo);
    return form;
  }

  async function revisar(event?: React.FormEvent) {
    event?.preventDefault();
    if (archivos.length !== 2) {
      setError("Elige los dos reportes de SICAR: Reporte de Ventas y Ventas por cliente.");
      return;
    }
    setRevisando(true);
    setError(null);
    setResultado(null);
    const respuesta = await analizarCargaSemanal(formData());
    setRevisando(false);
    if ("error" in respuesta) {
      setAnalisis(null);
      setError(respuesta.error);
      return;
    }
    setAnalisis(respuesta.analisis);
  }

  async function vincular(clave: string, memberId: string, nombre: string) {
    setVinculando(`${clave}:${memberId}`);
    setMensajeVinculo(null);
    const respuesta = await vincularClaveSicar(clave, memberId);
    setVinculando(null);
    if (respuesta.error) {
      setMensajeVinculo(respuesta.error);
      return;
    }
    setMensajeVinculo(`Listo: la clave ${clave} quedó vinculada a ${nombre}. Sus ventas de esta semana ya cuentan como vinculadas.`);
    await revisar();
  }

  async function confirmar() {
    if (confirmandoRef.current) return;
    confirmandoRef.current = true;
    setConfirmando(true);
    setError(null);
    const respuesta = await confirmarCargaSemanal(formData());
    confirmandoRef.current = false;
    setConfirmando(false);
    if (respuesta.analisis) setAnalisis(respuesta.analisis);
    if (respuesta.error || !respuesta.resultado) {
      setError(respuesta.error ?? "No se pudo confirmar la carga.");
      return;
    }
    setResultado(respuesta.resultado);
  }

  function reiniciar() {
    setArchivos([]);
    setAnalisis(null);
    setResultado(null);
    setError(null);
    setMensajeVinculo(null);
  }

  if (resultado) {
    return (
      <section className="flex flex-col gap-4 rounded-lg bg-white p-6 shadow-sm" aria-live="polite">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-green-700" aria-hidden="true" />
          <div>
            <h2 className="font-display text-lg uppercase text-brand-slate">
              {resultado.esRecarga ? "Semana recargada" : "Carga confirmada"}
            </h2>
            <p className="mt-1 font-sans text-sm text-brand-black">
              {resultado.puntos} puntos para {resultado.miembros} {resultado.miembros === 1 ? "miembro" : "miembros"} (
              {resultado.asignadas} {resultado.asignadas === 1 ? "venta" : "ventas"}). Se guardaron {resultado.ventasNuevas}{" "}
              documentos nuevos.
            </p>
          </div>
        </div>
        <ul className="list-disc pl-6 font-sans text-sm text-brand-black">
          {resultado.canceladas > 0 && (
            <li>
              {resultado.canceladas} {resultado.canceladas === 1 ? "venta cancelada" : "ventas canceladas"} en SICAR.
            </li>
          )}
          {resultado.puntosRevertidos > 0 && <li>Se revirtieron {resultado.puntosRevertidos} puntos por cancelaciones y devoluciones.</li>}
          {resultado.ticketsResueltos > 0 && (
            <li>
              {resultado.ticketsResueltos === 1
                ? "Se resolvió 1 ticket que esperaba esta semana."
                : `Se resolvieron ${resultado.ticketsResueltos} tickets que esperaban esta semana.`}
            </li>
          )}
          <li>
            {resultado.correosEnviados} {resultado.correosEnviados === 1 ? "correo enviado" : "correos enviados"} con el resumen de puntos
            {resultado.correosFallidos > 0 ? `; ${resultado.correosFallidos} no se pudieron enviar` : ""}.
          </li>
        </ul>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/lealtad/tienda" className={buttonClassName("primary")}>
            Volver a Compras en tienda
          </Link>
          <Link href="/admin/lealtad/tienda/oportunidades" className={buttonClassName("secondary")}>
            Ver oportunidades
          </Link>
        </div>
      </section>
    );
  }

  const bloqueada = Boolean(analisis && analisis.errores.length > 0);

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={revisar} className="flex flex-col gap-5 rounded-lg bg-white p-5 shadow-sm">
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 font-display text-base uppercase text-brand-slate">1 · Periodo</legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div>
              <label htmlFor={inicioId} className={labelClass}>
                Desde
              </label>
              <input
                id={inicioId}
                type="date"
                value={inicio}
                max={hoy}
                onChange={(event) => {
                  setInicio(event.target.value);
                  if (event.target.value) setFin(sumarDias(event.target.value, 6) > hoy ? hoy : sumarDias(event.target.value, 6));
                  setAnalisis(null);
                }}
                className={fieldClass}
                required
              />
            </div>
            <div>
              <label htmlFor={finId} className={labelClass}>
                Hasta
              </label>
              <input
                id={finId}
                type="date"
                value={fin}
                min={inicio}
                max={hoy}
                onChange={(event) => {
                  setFin(event.target.value);
                  setAnalisis(null);
                }}
                className={fieldClass}
                required
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setInicio(sugerida.inicio);
                setFin(sugerida.fin);
                setAnalisis(null);
              }}
              className="min-h-11 px-2 text-left font-sans text-sm text-brand-slate underline underline-offset-2 hover:text-brand-black"
            >
              Semana anterior (lunes a domingo)
            </button>
          </div>
          <p className="font-sans text-sm text-brand-slate/80">
            {dias > 0 ? `${dias} ${dias === 1 ? "día" : "días"}. ` : ""}
            Exporta los dos reportes en SICAR con exactamente estas fechas.
            {dias !== 7 && dias > 0 && " Lo normal es una semana de lunes a domingo."}
          </p>
          {recarga && (
            <p className="rounded-md bg-amber-50 px-3 py-2 font-sans text-sm text-amber-900">
              Esta semana ya se cargó. Al subirla otra vez solo se procesan los folios nuevos y se revierten los puntos de las ventas
              que ahora vengan canceladas.
            </p>
          )}
          {encimada && (
            <p role="alert" className="rounded-md bg-red-50 px-3 py-2 font-sans text-sm text-red-700">
              Este periodo se encima con la semana ya cargada del {formatoDia(encimada.inicio)} al {formatoDia(encimada.fin)}. Elige
              exactamente esa semana para recargarla o un periodo que no se encime.
            </p>
          )}
          {cargadas.length > 0 && (
            <details className="font-sans text-sm text-brand-slate">
              <summary className="cursor-pointer py-1">Semanas ya cargadas</summary>
              <ul className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2">
                {cargadas.map((semana) => (
                  <li key={semana.inicio}>
                    {formatoDia(semana.inicio)} – {formatoDia(semana.fin)}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 font-display text-base uppercase text-brand-slate">2 · Archivos de SICAR</legend>
          <label
            htmlFor={archivosId}
            className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-brand-slate/30 px-4 py-6 text-center font-sans text-sm text-brand-slate hover:border-brand-slate"
          >
            <Upload className="size-6" aria-hidden="true" />
            <span>
              <strong>Elige los dos reportes</strong> (Reporte de Ventas y Ventas por cliente), tal como los exporta SICAR.
            </span>
          </label>
          <input
            id={archivosId}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            multiple
            className="sr-only"
            onChange={(event) => {
              setArchivos(Array.from(event.target.files ?? []).slice(0, 2));
              setAnalisis(null);
              setError(null);
            }}
          />
          {archivos.length > 0 && (
            <ul className="flex flex-col gap-1 font-sans text-sm text-brand-black">
              {archivos.map((archivo) => (
                <li key={archivo.name} className="flex items-center gap-2">
                  <FileSpreadsheet className="size-4 text-brand-slate" aria-hidden="true" />
                  {archivo.name}
                </li>
              ))}
            </ul>
          )}
        </fieldset>

        {error && (
          <p role="alert" className="rounded-md bg-red-50 px-4 py-2.5 font-sans text-sm text-red-700">
            {error}
          </p>
        )}

        <div>
          <Button type="submit" disabled={revisando || archivos.length !== 2 || Boolean(encimada)}>
            {revisando ? "Revisando…" : analisis ? "Revisar de nuevo" : "3 · Revisar archivos"}
          </Button>
        </div>
      </form>

      {analisis && (
        <Vista
          analisis={analisis}
          bloqueada={bloqueada}
          confirmando={confirmando}
          vinculando={vinculando}
          mensajeVinculo={mensajeVinculo}
          onVincular={vincular}
          onConfirmar={confirmar}
          onReiniciar={reiniciar}
        />
      )}
    </div>
  );
}

function Vista({
  analisis,
  bloqueada,
  confirmando,
  vinculando,
  mensajeVinculo,
  onVincular,
  onConfirmar,
  onReiniciar,
}: {
  analisis: AnalisisCompleto;
  bloqueada: boolean;
  confirmando: boolean;
  vinculando: string | null;
  mensajeVinculo: string | null;
  onVincular: (clave: string, memberId: string, nombre: string) => void;
  onConfirmar: () => void;
  onReiniciar: () => void;
}) {
  const { totales } = analisis;
  const hayCambios = analisis.documentos.length > analisis.yaCargados.sinCambio;

  return (
    <section aria-labelledby="vista-titulo" className="flex flex-col gap-5">
      <h2 id="vista-titulo" className="font-display text-lg uppercase text-brand-slate">
        {bloqueada ? "3 · Validación" : "4 · Vista previa"}
      </h2>

      {analisis.errores.length > 0 && (
        <div role="alert" className="flex flex-col gap-2 rounded-lg border-l-4 border-red-600 bg-red-50 p-4 font-sans text-sm text-red-800">
          <p className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="size-4" aria-hidden="true" />
            No se puede confirmar todavía
          </p>
          <ul className="list-disc pl-5">
            {analisis.errores.map((texto) => (
              <li key={texto}>{texto}</li>
            ))}
          </ul>
        </div>
      )}
      {analisis.avisos.length > 0 && (
        <ul className="list-disc rounded-lg bg-amber-50 py-3 pl-8 pr-4 font-sans text-sm text-amber-900">
          {analisis.avisos.map((texto) => (
            <li key={texto}>{texto}</li>
          ))}
        </ul>
      )}

      {!bloqueada && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Tarjeta titulo="Vinculados" ventas={totales.vinculados.ventas} monto={totales.vinculados.monto} extra={`${totales.vinculados.puntos} pts para ${totales.vinculados.clientes} ${totales.vinculados.clientes === 1 ? "miembro" : "miembros"}`} destacada />
            <Tarjeta titulo="Por vincular" ventas={totales.porVincular.ventas} monto={totales.porVincular.monto} extra={`${totales.porVincular.clientes} ${totales.porVincular.clientes === 1 ? "cliente parece" : "clientes parecen"} miembro`} />
            <Tarjeta titulo="No registrados" ventas={totales.noRegistrados.ventas} monto={totales.noRegistrados.monto} extra={`${totales.noRegistrados.clientes} clientes para invitar`} />
            <Tarjeta titulo="Excluidos" ventas={totales.excluidos.ventas} monto={totales.excluidos.monto} extra="No suman puntos" />
          </div>

          {mensajeVinculo && (
            <p role="status" className="rounded-md bg-brand-slate/5 px-4 py-2.5 font-sans text-sm text-brand-black">
              {mensajeVinculo}
            </p>
          )}

          <Grupo titulo="Vinculados" descripcion="Su clave de SICAR ya está ligada a una cuenta de Club 57: al confirmar reciben los puntos de cada venta." abierto>
            <ListaClientes clientes={analisis.vinculados} vacio="Ningún cliente de esta semana está vinculado todavía." />
          </Grupo>

          <Grupo
            titulo="Por vincular"
            descripcion="La clave no tiene cuenta, pero hay un miembro con nombre, teléfono o correo parecido. Si lo vinculas antes de confirmar, sus ventas suman en esta carga. Si no, se guardan como no registradas."
            abierto={analisis.porVincular.length > 0}
          >
            <ListaClientes
              clientes={analisis.porVincular}
              vacio="No hay sugerencias esta semana."
              renderExtra={(cliente) => (
                <ul className="mt-2 flex flex-col gap-2">
                  {cliente.sugerencias?.map((sugerencia) => (
                    <li key={sugerencia.memberId} className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="text-brand-black">
                        {sugerencia.nombre}
                        {sugerencia.email ? <span className="text-brand-slate/70"> · {sugerencia.email}</span> : null}
                      </span>
                      <span className="rounded-full bg-brand-slate/10 px-2 py-0.5 text-xs text-brand-slate">Coincide por {sugerencia.motivo}</span>
                      <button
                        type="button"
                        disabled={vinculando !== null}
                        onClick={() => onVincular(cliente.clave, sugerencia.memberId, sugerencia.nombre)}
                        className="inline-flex min-h-11 items-center gap-1 px-2 font-semibold text-brand-slate underline underline-offset-2 hover:text-brand-black disabled:opacity-50"
                      >
                        <Link2 className="size-4" aria-hidden="true" />
                        {vinculando === `${cliente.clave}:${sugerencia.memberId}` ? "Vinculando…" : "Es esta cuenta: vincular"}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            />
          </Grupo>

          <Grupo
            titulo="No registrados"
            descripcion="Clientes con clave que no están en Club 57. Sus ventas se guardan: si se registran y los vinculan en los siguientes 7 días, reciben estos puntos."
          >
            <ListaClientes clientes={analisis.noRegistrados} vacio="Todos los clientes de esta semana son miembros." />
          </Grupo>

          <Grupo titulo="Excluidos" descripcion="No suman puntos. Las ventas a Público en General se guardan para validar tickets.">
            {analisis.excluidos.length === 0 ? (
              <p className="font-sans text-sm text-brand-slate/70">Nada excluido.</p>
            ) : (
              <div className="flex flex-col gap-3">
                {analisis.excluidos.map((grupo) => (
                  <details key={grupo.motivo} className="rounded-md border border-brand-slate/10 p-3">
                    <summary className="cursor-pointer font-sans text-sm text-brand-black">
                      <strong>{MOTIVO_EXCLUSION_LABEL[grupo.motivo]}</strong> · {grupo.lineas.length}{" "}
                      {grupo.lineas.length === 1 ? "documento" : "documentos"} · {pesos.format(grupo.monto)}
                    </summary>
                    <TablaLineas lineas={grupo.lineas} conNombre />
                  </details>
                ))}
              </div>
            )}
          </Grupo>

          {analisis.yaCargados.seCancelan.length > 0 && (
            <Grupo titulo="Se cancelan" descripcion="Ventas que ya estaban cargadas y ahora vienen canceladas en SICAR: al confirmar se revierten sus puntos." abierto>
              <TablaLineas lineas={analisis.yaCargados.seCancelan} conNombre puntosNegativos />
            </Grupo>
          )}

          <div className="flex flex-col gap-3 rounded-lg bg-white p-5 shadow-sm">
            <h2 className="font-display text-base uppercase text-brand-slate">5 · Confirmar</h2>
            <p className="font-sans text-sm text-brand-black">
              {hayCambios
                ? `Se asignarán ${totales.vinculados.puntos} puntos a ${totales.vinculados.clientes} ${totales.vinculados.clientes === 1 ? "miembro" : "miembros"} con la regla vigente de Club 57 (1 punto por cada ${pesos.format(analisis.montoPorPunto)}), se resolverán los tickets que esperaban esta semana y cada miembro recibirá un correo con su resumen.`
                : "No hay folios nuevos ni cambios en esta semana: no se asignará nada."}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={onConfirmar} disabled={confirmando || !hayCambios}>
                {confirmando ? "Asignando puntos…" : analisis.recargaDe ? "Confirmar recarga" : "Confirmar carga"}
              </Button>
              <button
                type="button"
                onClick={onReiniciar}
                disabled={confirmando}
                className="min-h-11 px-3 font-sans text-sm text-brand-slate underline underline-offset-2 hover:text-brand-black"
              >
                Empezar de nuevo
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

function Tarjeta({ titulo, ventas, monto, extra, destacada = false }: { titulo: string; ventas: number; monto: number; extra: string; destacada?: boolean }) {
  return (
    <div className={`rounded-lg bg-white p-4 shadow-sm ${destacada ? "border-l-4 border-brand-orange" : ""}`}>
      <p className="font-sans text-xs font-semibold uppercase tracking-wide text-brand-slate/70">{titulo}</p>
      <p className="mt-1 font-display text-lg text-brand-black">
        {ventas} {ventas === 1 ? "venta" : "ventas"}
      </p>
      <p className="font-sans text-sm text-brand-black">{pesos.format(monto)}</p>
      <p className="mt-1 font-sans text-xs text-brand-slate/70">{extra}</p>
    </div>
  );
}

function Grupo({ titulo, descripcion, abierto = false, children }: { titulo: string; descripcion: string; abierto?: boolean; children: React.ReactNode }) {
  return (
    <details open={abierto} className="rounded-lg bg-white p-5 shadow-sm">
      <summary className="cursor-pointer font-display text-base uppercase text-brand-slate">{titulo}</summary>
      <p className="mt-2 max-w-prose font-sans text-sm text-brand-slate/80">{descripcion}</p>
      <div className="mt-4">{children}</div>
    </details>
  );
}

function ListaClientes({
  clientes,
  vacio,
  renderExtra,
}: {
  clientes: ClienteVista[];
  vacio: string;
  renderExtra?: (cliente: ClienteVista) => React.ReactNode;
}) {
  if (clientes.length === 0) return <p className="font-sans text-sm text-brand-slate/70">{vacio}</p>;
  return (
    <ul className="flex flex-col divide-y divide-brand-slate/10">
      {clientes.map((cliente) => (
        <li key={cliente.clave} className="py-3 font-sans">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm text-brand-black">
              <strong>{nombreSinNivel(cliente.nombre)}</strong>
              <span className="text-brand-slate/70"> · clave {cliente.clave}</span>
              {cliente.miembro && <span className="block text-xs text-brand-slate">Cuenta: {cliente.miembro.nombre}</span>}
            </p>
            <p className="text-sm text-brand-black">
              {cliente.ventas} {cliente.ventas === 1 ? "venta" : "ventas"} · {pesos.format(cliente.monto)} ·{" "}
              <strong>{cliente.puntos} pts</strong>
            </p>
          </div>
          {renderExtra?.(cliente)}
          <details className="mt-1">
            <summary className="cursor-pointer text-xs text-brand-slate">Ver folios</summary>
            <TablaLineas lineas={cliente.lineas} />
          </details>
        </li>
      ))}
    </ul>
  );
}

function TablaLineas({ lineas, conNombre = false, puntosNegativos = false }: { lineas: LineaVista[]; conNombre?: boolean; puntosNegativos?: boolean }) {
  return (
    <div className="mt-2 min-w-0 overflow-x-auto">
      <table className="w-full min-w-[420px] text-left font-sans text-xs">
        <thead>
          <tr className="text-brand-slate/70">
            <th className="py-1 pr-3">Folio</th>
            <th className="py-1 pr-3">Fecha</th>
            {conNombre && <th className="py-1 pr-3">Cliente</th>}
            <th className="py-1 pr-3">Total</th>
            <th className="py-1">Puntos</th>
          </tr>
        </thead>
        <tbody>
          {lineas.map((linea) => (
            <tr key={`${linea.tipo_doc}-${linea.folio}`} className="border-t border-brand-slate/10">
              <td className="py-1 pr-3">
                {linea.folio}
                {linea.nota && <span className="block text-brand-slate/70">{linea.nota}</span>}
              </td>
              <td className="py-1 pr-3">{horaVenta(linea.fecha)}</td>
              {conNombre && <td className="py-1 pr-3">{nombreSinNivel(linea.nombre)}</td>}
              <td className="py-1 pr-3">{pesos.format(linea.total)}</td>
              <td className="py-1">{puntosNegativos ? (linea.puntos ? `−${linea.puntos}` : "—") : linea.puntos}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
