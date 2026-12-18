import type { Metadata } from "next";
import Link from "next/link";
import { Pagination } from "@/components/admin/Pagination";
import { CatalogoUploader } from "@/components/admin/tienda/CatalogoUploader";
import { createClient } from "@/lib/supabase/server";
import { nombreSinNivel, normalizarNombre } from "@/lib/club57/tienda/normalize";

export const metadata: Metadata = { title: "Catálogo de clientes SICAR — Compras en tienda" };

const POR_PAGINA = 50;
const fecha = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: "America/Mexico_City" });

export default async function CatalogoSicarPage({ searchParams }: { searchParams: Record<string, string | undefined> }) {
  const supabase = await createClient();
  const q = (searchParams.q ?? "").trim().slice(0, 80);
  const filtro = searchParams.filtro === "vinculados" || searchParams.filtro === "libres" ? searchParams.filtro : "";
  const paginaPedida = Number.parseInt(searchParams.page ?? "1", 10);
  const page = Number.isFinite(paginaPedida) && paginaPedida > 0 ? paginaPedida : 1;

  const { data: vinculosData } = await supabase
    .from("club57_sicar_vinculos")
    .select("clave, member_id, club57_members(full_name)")
    .limit(5000);
  const vinculos = new Map(
    (vinculosData ?? []).map((row) => {
      const miembro = Array.isArray(row.club57_members) ? row.club57_members[0] : row.club57_members;
      return [row.clave as string, { memberId: row.member_id as string, nombre: (miembro?.full_name as string | undefined) ?? "—" }];
    })
  );

  let query = supabase.from("club57_sicar_clientes").select("clave, nombre, telefono, correo, updated_at", { count: "exact" });
  if (q) {
    const seguro = q.replace(/[%_,()]/g, " ").trim();
    const norm = normalizarNombre(q).replace(/[%_,()]/g, " ").trim();
    const digitos = q.replace(/\D/g, "");
    const filtros = [`clave.ilike.${seguro}%`];
    if (norm) filtros.push(`nombre_norm.ilike.%${norm}%`);
    if (digitos.length >= 4) filtros.push(`telefono.ilike.%${digitos}%`);
    if (seguro.includes("@")) filtros.push(`correo.ilike.%${seguro.toLowerCase()}%`);
    query = query.or(filtros.join(","));
  }
  const clavesVinculadas = Array.from(vinculos.keys());
  if (filtro === "vinculados") query = query.in("clave", clavesVinculadas.length ? clavesVinculadas : ["__ninguna__"]);
  if (filtro === "libres" && clavesVinculadas.length) {
    query = query.not("clave", "in", `(${clavesVinculadas.map((clave) => `"${clave.replace(/"/g, "")}"`).join(",")})`);
  }
  const { data, count } = await query.order("nombre").range((page - 1) * POR_PAGINA, page * POR_PAGINA - 1);
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / POR_PAGINA));

  const buildHref = (pagina: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (filtro) params.set("filtro", filtro);
    if (pagina > 1) params.set("page", String(pagina));
    const texto = params.toString();
    return `/admin/lealtad/tienda/catalogo${texto ? `?${texto}` : ""}`;
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/admin/lealtad/tienda" className="font-sans text-sm text-brand-slate underline underline-offset-2 hover:text-brand-black">
          ← Compras en tienda
        </Link>
        <h1 className="mt-2 font-display text-xl uppercase text-brand-slate sm:text-2xl">Catálogo de clientes SICAR</h1>
        <p className="mt-1 max-w-prose font-sans text-sm text-brand-slate/70">
          Se actualiza una vez al mes con la lista de clientes de SICAR. Sirve para encontrar la clave de un cliente al
          vincularlo con su cuenta de Club 57 y para sugerir coincidencias en la carga semanal.
        </p>
      </div>

      <CatalogoUploader />

      <section className="flex flex-col gap-4">
        <form method="get" className="flex flex-col gap-3 rounded-lg bg-white p-4 shadow-sm sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="q" className="mb-1.5 block font-sans text-sm font-medium text-brand-black">
              Buscar
            </label>
            <input
              id="q"
              name="q"
              type="search"
              defaultValue={q}
              placeholder="Nombre, clave, teléfono o correo"
              className="min-h-11 w-full rounded-md border border-brand-slate/30 bg-white px-3 py-2.5 font-sans text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-slate"
            />
          </div>
          <div>
            <label htmlFor="filtro" className="mb-1.5 block font-sans text-sm font-medium text-brand-black">
              Vínculo
            </label>
            <select
              id="filtro"
              name="filtro"
              defaultValue={filtro}
              className="min-h-11 w-full rounded-md border border-brand-slate/30 bg-white px-3 py-2.5 font-sans text-sm sm:w-48"
            >
              <option value="">Todos</option>
              <option value="vinculados">Con cuenta de Club 57</option>
              <option value="libres">Sin cuenta</option>
            </select>
          </div>
          <button type="submit" className="min-h-11 rounded-md bg-brand-slate px-4 font-sans text-sm font-semibold text-white hover:bg-brand-black">
            Filtrar
          </button>
        </form>

        <p className="font-sans text-sm text-brand-slate">
          {count ?? 0} {count === 1 ? "cliente" : "clientes"} · {vinculos.size} con cuenta de Club 57
        </p>

        <div className="min-w-0 overflow-x-auto rounded-lg bg-white shadow-sm">
          <table className="w-full min-w-[640px] text-left font-sans text-sm">
            <thead>
              <tr className="border-b border-brand-slate/10 text-xs font-semibold uppercase tracking-wide text-brand-slate/70">
                <th className="px-4 py-3">Clave</th>
                <th className="px-4 py-3">Cliente</th>
                <th className="px-4 py-3">Contacto</th>
                <th className="px-4 py-3">Cuenta de Club 57</th>
              </tr>
            </thead>
            <tbody>
              {(data ?? []).length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-brand-slate/70">
                    {q || filtro ? "Ningún cliente coincide con la búsqueda." : "El catálogo está vacío: sube el Excel de clientes de SICAR."}
                  </td>
                </tr>
              )}
              {(data ?? []).map((row) => {
                const vinculo = vinculos.get(row.clave as string);
                return (
                  <tr key={row.clave as string} className="border-b border-brand-slate/10 last:border-0">
                    <td className="px-4 py-3 tabular-nums">{row.clave as string}</td>
                    <td className="px-4 py-3">
                      {nombreSinNivel(row.nombre as string)}
                      <span className="block text-xs text-brand-slate/60">Actualizado {fecha.format(new Date(row.updated_at as string))}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-brand-slate">
                      {(row.telefono as string | null) ?? "—"}
                      {row.correo ? <span className="block">{row.correo as string}</span> : null}
                    </td>
                    <td className="px-4 py-3">
                      {vinculo ? (
                        <Link
                          href={`/admin/lealtad/clientes/${vinculo.memberId}`}
                          className="text-brand-slate underline underline-offset-2 hover:text-brand-black"
                        >
                          {vinculo.nombre}
                        </Link>
                      ) : (
                        <span className="text-brand-slate/60">Sin cuenta</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Pagination page={page} totalPages={totalPages} buildHref={buildHref} label="Paginación del catálogo" />
      </section>
    </div>
  );
}
