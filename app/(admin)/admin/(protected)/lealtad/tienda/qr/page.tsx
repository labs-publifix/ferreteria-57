import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import QRCode from "qrcode";
import { ImprimirButton } from "@/components/admin/tienda/ImprimirButton";
import { SITE_URL } from "@/lib/seo";

export const metadata: Metadata = { title: "QR de registro — Compras en tienda" };

// Cartel para caja: el QR abre el registro de Club 57 marcado como alta
// desde la sucursal (origen_alta = 'sucursal'), para medir cuántas cuentas
// nacen en tienda.
export default async function QrSucursalPage() {
  const url = `${SITE_URL}/cuenta?registro=1&origen=sucursal`;
  const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#3F515A", light: "#FFFFFF" } });

  return (
    <div className="flex flex-col gap-6">
      <div className="print:hidden">
        <Link href="/admin/lealtad/tienda" className="font-sans text-sm text-brand-slate underline underline-offset-2 hover:text-brand-black">
          ← Compras en tienda
        </Link>
        <h1 className="mt-2 font-display text-xl uppercase text-brand-slate sm:text-2xl">QR de registro en sucursal</h1>
        <p className="mt-1 max-w-prose font-sans text-sm text-brand-slate/70">
          Imprímelo en carta y colócalo junto a la caja. Quien lo escanea llega al registro de Club 57 y su alta queda marcada
          como «Sucursal» en los indicadores.
        </p>
        <div className="mt-4">
          <ImprimirButton />
        </div>
      </div>

      <article className="mx-auto flex w-full max-w-[640px] flex-col items-center gap-6 rounded-lg bg-white px-6 py-10 text-center shadow-sm print:max-w-none print:shadow-none">
        <Image src="/brand/logo-naranja.png" alt="Ferretería 57" width={220} height={60} className="h-auto w-48" />
        <h2 className="font-display text-3xl uppercase leading-tight text-brand-slate sm:text-4xl">
          Tus compras en tienda
          <span className="block text-brand-orange">suman puntos</span>
        </h2>
        <p className="max-w-md font-sans text-base text-brand-black">
          Únete gratis a Club 57 y gana puntos con cada compra que hagas aquí. Canjéalos por herramientas y productos.
        </p>
        <div
          className="w-64 max-w-full sm:w-72 [&>svg]:h-auto [&>svg]:w-full"
          role="img"
          aria-label="Código QR para registrarte en Club 57"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
        <ol className="grid w-full max-w-md grid-cols-1 gap-3 text-left font-sans text-sm text-brand-black sm:grid-cols-3">
          <li className="rounded-md bg-brand-gray p-3">
            <strong className="block font-display text-brand-orange">1</strong>
            Escanea y crea tu cuenta.
          </li>
          <li className="rounded-md bg-brand-gray p-3">
            <strong className="block font-display text-brand-orange">2</strong>
            Pide en caja que liguen tu cuenta a tu nombre de cliente.
          </li>
          <li className="rounded-md bg-brand-gray p-3">
            <strong className="block font-display text-brand-orange">3</strong>
            ¿Compraste como público en general? Registra tu ticket en tu cuenta.
          </li>
        </ol>
        <p className="font-sans text-xs text-brand-slate/70">{url.replace(/^https?:\/\//, "")}</p>
      </article>
    </div>
  );
}
