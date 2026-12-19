import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonClassName } from "@/components/ui";

const PASOS = [
  {
    titulo: "Crea tu cuenta de Club 57",
    texto: "En línea o escaneando el QR que está junto a la caja.",
  },
  {
    titulo: "En caja, pide que liguen tu cuenta",
    texto: "Con tu nombre de cliente ligado, tus compras suman solas cada semana y te avisamos por correo.",
  },
  {
    titulo: "¿Pagaste como público en general?",
    texto: "Registra tu ticket en tu cuenta dentro de los 30 días siguientes y también suma.",
  },
];

// Club 57 › Compras en tienda en el home. El ticket de la derecha no es
// decoración: marca los tres datos que el cliente captura al registrar un
// ticket (folio, fecha y total), así que la ilustración enseña el paso 3.
// La zona pizarra hace de mostrador; el ticket se inclina al revés que la
// tarjeta de Club 57 de arriba para que las dos piezas se lean como pareja.
export function InStorePointsSection() {
  return (
    <section className="mt-14 sm:mt-20" aria-labelledby="tienda-suma-heading">
      <div className="grid overflow-hidden rounded-2xl bg-white shadow-[0_18px_40px_-24px_rgba(26,26,26,0.45)] ring-1 ring-brand-slate/10 md:grid-cols-[1.15fr_0.85fr]">
        <div className="flex flex-col gap-6 px-5 py-8 sm:px-10 sm:py-12">
          <div>
            <h2
              id="tienda-suma-heading"
              className="text-balance font-display text-2xl uppercase leading-tight text-brand-slate sm:text-3xl"
            >
              Tus compras en tienda también suman
            </h2>
            <p className="mt-3 max-w-prose font-sans text-sm text-brand-black/75 sm:text-base">
              Lo que compras en nuestra sucursal te da puntos de Club 57 con las mismas reglas que en línea.
            </p>
          </div>

          <ol className="flex flex-col gap-5">
            {PASOS.map((paso, index) => (
              <li key={paso.titulo} className="grid grid-cols-[2.5rem_1fr] items-start gap-4">
                <span
                  className="flex size-10 items-center justify-center rounded-full font-display text-lg text-brand-black ring-2 ring-brand-orange"
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
                <div>
                  <p className="font-sans text-base font-semibold text-brand-black">{paso.titulo}</p>
                  <p className="mt-1 max-w-[52ch] font-sans text-sm text-brand-black/70">{paso.texto}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-6">
            <Link href="/cuenta?registro=1" className={buttonClassName("primary")}>
              Únete a Club 57
            </Link>
            <Link
              href="/cuenta?tab=tienda"
              className="group inline-flex min-h-11 items-center justify-center gap-1.5 font-sans text-sm font-semibold text-brand-slate underline decoration-brand-orange decoration-2 underline-offset-4 hover:text-brand-black sm:justify-start"
            >
              Ya soy miembro: registrar un ticket
              <ArrowRight
                className="size-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5 motion-reduce:transition-none"
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>

        <figure className="relative flex flex-col items-center justify-center gap-6 bg-brand-slate px-6 py-10 sm:py-14">
          <TicketIlustrado />
          <figcaption className="max-w-[17rem] text-center font-sans text-sm text-white/85">
            <span className="font-semibold text-white">Folio, fecha y total:</span> los tres datos que registras en tu cuenta.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span>{etiqueta}</span>
      <span className="rounded-sm bg-brand-orange/25 px-1.5 font-semibold text-brand-black">{valor}</span>
    </div>
  );
}

function TicketIlustrado() {
  return (
    <div className="relative w-full max-w-[16.5rem] rotate-2 drop-shadow-[0_22px_28px_rgba(0,0,0,0.35)]" aria-hidden="true">
      <div className="rounded-t-md bg-white px-5 pb-6 pt-5 font-mono text-[12px] leading-relaxed text-brand-black/80">
        <p className="text-center font-display text-base uppercase tracking-wide text-brand-slate">Ferretería 57</p>
        <p className="text-center text-[11px] text-brand-black/60">Ticket de venta</p>

        <div className="my-3 border-t border-dashed border-brand-black/25" />
        <ul className="flex flex-col gap-0.5 tabular-nums">
          <li>1 Martillo uña</li>
          <li>2 Cinta métrica</li>
          <li>1 Caja de taquetes</li>
        </ul>
        <div className="my-3 border-t border-dashed border-brand-black/25" />

        <div className="flex flex-col gap-1.5 tabular-nums">
          <Dato etiqueta="FOLIO" valor="9116" />
          <Dato etiqueta="FECHA" valor="18/12/2026" />
          <Dato etiqueta="TOTAL" valor="$1,250.00" />
        </div>

        <p className="mt-4 text-center text-[11px] text-brand-black/60">Gracias por tu compra</p>
      </div>
      {/* Borde de papel recortado: semicírculos del color del mostrador. */}
      <div
        className="h-3 w-full"
        style={{
          backgroundImage: "radial-gradient(circle at 7px 0, transparent 6.5px, #FFFFFF 7px)",
          backgroundSize: "14px 12px",
          backgroundRepeat: "repeat-x",
        }}
      />

      <div className="absolute -right-6 top-[17%] flex size-24 -rotate-12 flex-col items-center justify-center rounded-full border-[3px] border-orange-700 bg-white/90 text-center font-display uppercase leading-none text-orange-700 shadow-[0_6px_14px_-6px_rgba(0,0,0,0.4)]">
        <span className="text-[11px] tracking-widest">Club 57</span>
        <span className="mt-1 text-lg">Suma</span>
        <span className="text-[11px] tracking-widest">puntos</span>
      </div>
    </div>
  );
}
