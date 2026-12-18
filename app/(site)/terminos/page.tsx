import type { Metadata } from "next";
import {
  LegalArticle,
  LegalExternalLink,
  LegalH2,
  LegalH3,
  LegalP,
  LegalPageHeader,
  LegalUl,
} from "@/components/legal/LegalContent";
import { NO_INDEX, SITE_URL } from "@/lib/seo";

const title = "Términos y Condiciones — Ferretería 57";
const description = "Condiciones generales de uso y compra en la tienda en línea de Ferretería 57.";

// noindex, sí follow — mismo criterio que /aviso-privacidad (ver ese
// archivo).
export const metadata: Metadata = {
  title,
  description,
  robots: NO_INDEX,
  alternates: { canonical: `${SITE_URL}/terminos` },
  openGraph: { title, description, url: `${SITE_URL}/terminos` },
};

// Header y Footer no se repiten aquí, ya envuelven la página desde
// app/layout.tsx. Texto tal cual lo aprobó el cliente — no se resume ni
// se completa con nada adicional.
export default function TerminosPage() {
  return (
    <main className="px-4 py-16 sm:py-20 lg:px-8">
      <LegalPageHeader
        title="Términos y Condiciones"
        subtitle="Condiciones generales de uso y compra en la tienda en línea de Ferretería 57"
        lastUpdated="18 de diciembre de 2026"
      />

      <LegalArticle>
        <LegalH2>1. Aceptación de los términos</LegalH2>
        <LegalP>
          Al acceder, navegar o realizar una compra en{" "}
          <LegalExternalLink href="https://www.ferreteria57.com">www.ferreteria57.com</LegalExternalLink> (en
          adelante, &quot;el Sitio&quot;), usted acepta en su totalidad los presentes Términos y Condiciones
          (&quot;T&amp;C&quot;) y el Aviso de Privacidad vigente. Si no está de acuerdo con alguna de las
          condiciones aquí descritas, le solicitamos abstenerse de usar el Sitio. Ferretería 57, operada por
          Ricardo Castañeda Baeza, persona física con actividad empresarial (RFC: CABR950412PW0), con domicilio en
          Lateral Carretera Federal No. 57 #230, Casa Blanca, C.P. 76030, Santiago de Querétaro, Querétaro, México,
          se reserva el derecho de modificar estos T&amp;C en cualquier momento, publicando la versión actualizada
          en el Sitio.
        </LegalP>

        <LegalH2>2. Descripción del servicio</LegalH2>
        <LegalP>
          Ferretería 57 opera como tienda física y en línea especializada en la venta de herramientas, materiales y
          productos para ferretería de la marca Truper y sus marcas hermanas (Pretul, Foset, Volteck, Fiero, Hermex
          y Klintek). El Sitio permite a los usuarios explorar el catálogo de productos, realizar compras, elegir
          entre recolección en tienda o envío a domicilio, y gestionar sus pedidos. Ferretería 57 se reserva el
          derecho de modificar, suspender o descontinuar cualquier producto o función del Sitio sin previo aviso.
        </LegalP>

        <LegalH2>3. Registro y cuenta de usuario</LegalH2>
        <LegalP>
          Para realizar una compra puede ser necesario crear una cuenta de usuario. Usted es responsable de
          mantener la confidencialidad de sus credenciales de acceso y de todas las actividades realizadas desde
          su cuenta. Ferretería 57 no será responsable por pérdidas derivadas del uso no autorizado de su cuenta
          cuando dicho uso sea resultado de su negligencia. Para el registro se requiere ser mayor de 18 años o
          contar con la autorización de un tutor legal. Al registrarse, usted declara que la información
          proporcionada es veraz, completa y actualizada.
        </LegalP>
        <LegalP>
          Al crear una cuenta, el cliente podrá además inscribirse en el programa de lealtad y referidos &quot;Club
          57&quot;, sujeto a sus propias reglas de acumulación, vigencia y canje de puntos, las cuales se ponen a
          disposición del cliente en el Sitio.
        </LegalP>

        <LegalH2>4. Proceso de compra</LegalH2>

        <LegalH3>4.1 Disponibilidad y precios</LegalH3>
        <LegalP>
          Todos los precios publicados en el Sitio están expresados en pesos mexicanos (MXN) e incluyen el Impuesto
          al Valor Agregado (IVA) cuando aplique. Ferretería 57 se reserva el derecho de modificar precios sin
          previo aviso. La disponibilidad de productos está sujeta a existencia en inventario. En caso de que un
          producto adquirido no esté disponible, Ferretería 57 contactará al cliente para ofrecer una alternativa o
          realizar el reembolso íntegro.
        </LegalP>

        <LegalH3>4.2 Confirmación del pedido</LegalH3>
        <LegalP>
          Una vez concluido el proceso de pago, recibirá un correo electrónico de confirmación con el detalle de
          su pedido. Este correo no constituye una garantía de disponibilidad del producto, sino la constancia de
          recepción de su solicitud. El contrato de compraventa se perfecciona al momento en que Ferretería 57
          confirma el envío o la disponibilidad para recolección del pedido.
        </LegalP>

        <LegalH3>4.3 Métodos de pago</LegalH3>
        <LegalP>
          El Sitio acepta pagos con tarjeta de crédito o débito a través de Mercado Pago, procesados mediante
          conexión cifrada. Ferretería 57 no almacena datos bancarios de sus clientes. La opción de pago a meses
          sin intereses se habilitará próximamente y se anunciará oportunamente en el Sitio.
        </LegalP>

        <LegalH3>4.4 Cancelación de pedidos</LegalH3>
        <LegalP>
          El cliente podrá solicitar la cancelación de su pedido dentro de un plazo de 2 horas después de la
          compra, siempre que el pedido no haya sido preparado o enviado, enviando su solicitud a
          contacto@ferreteria57.com o al teléfono 442 778 2708, indicando su número de pedido. Una vez que el
          pedido haya sido preparado, enviado o esté listo para recolección, la cancelación ya no procederá y
          deberá sujetarse a la política de cambios y devoluciones. El reembolso de pedidos cancelados procedentes
          se realizará al método de pago original en un plazo de 5 a 10 días hábiles bancarios.
        </LegalP>

        <LegalH2>5. Envíos y entregas</LegalH2>
        <LegalP>
          Las condiciones de envío y recolección se rigen por la Política de Envíos disponible en el Sitio, la
          cual forma parte integral de los presentes T&amp;C. El costo de envío, cuando aplique, se calcula y
          muestra de forma transparente durante el proceso de checkout antes de confirmar el pago. Ferretería 57
          no se hace responsable por retrasos ocasionados por causas ajenas a su control, incluyendo huelgas,
          desastres naturales o restricciones gubernamentales.
        </LegalP>

        <LegalH2>6. Política de cambios, devoluciones y garantía</LegalH2>

        <LegalH3>6.1 Productos con defecto de fabricación</LegalH3>
        <LegalP>
          Ferretería 57 garantiza la calidad de los productos que comercializa. Si recibe un producto con defecto
          de fabricación o que llegó dañado, tiene un plazo de 7 días naturales a partir de la compra en tienda o
          de la recepción del pedido para notificarlo en sucursal o a contacto@ferreteria57.com adjuntando
          fotografías del producto. En este caso, Ferretería 57 podrá a su elección:
        </LegalP>
        <LegalUl>
          <li>Reemplazar el producto por uno nuevo en perfectas condiciones sin costo adicional, o</li>
          <li>Emitir un crédito o reembolso por el valor íntegro del producto, según corresponda.</li>
        </LegalUl>

        <LegalH3>6.2 Garantía del fabricante</LegalH3>
        <LegalP>
          Adicionalmente, los productos Truper y marcas hermanas cuentan con la garantía del fabricante conforme a
          sus propias políticas. El cliente podrá hacerla válida presentando su ticket de compra directamente en
          sucursal, o a través de los centros de servicio autorizados Truper. Una vez transcurrido el plazo de 7
          días naturales señalado en esta sección, Ferretería 57 puede brindar apoyo al cliente en la gestión de la
          garantía con el proveedor.
        </LegalP>

        <LegalH3>6.3 Cambios y devoluciones por cambio de opinión</LegalH3>
        <LegalP>
          Ferretería 57 acepta devoluciones o cambios por cambio de opinión dentro de un plazo de 7 días naturales
          a partir de la compra en tienda o de la recepción del pedido, siempre que el producto se encuentre sin uso, en su empaque original y con
          todos sus accesorios, acompañado del comprobante de compra. El costo del envío de devolución, en su
          caso, correrá a cargo del cliente, salvo que se trate de un error imputable a Ferretería 57. Una vez
          recibido y validado el producto, Ferretería 57 realizará el reembolso o cambio en un plazo de 5 a 10 días
          hábiles.
        </LegalP>

        <LegalH3>6.4 Puntos de Club 57 en devoluciones y canjes</LegalH3>
        <LegalP>
          Cuando una compra se cancela o se corrige por una devolución o un cambio, los puntos de Club 57 que esa
          compra generó se descuentan del saldo del miembro, aun cuando el saldo quede negativo. Un saldo negativo
          se compensa con los puntos de compras posteriores. El miembro puede consultar estos movimientos en el
          historial de su cuenta.
        </LegalP>
        <LegalP>
          Los artículos obtenidos mediante el canje de puntos de Club 57 no admiten devolución ni cambio, y los
          puntos utilizados en un canje no se reintegran, salvo que Ferretería 57 cancele el canje (por ejemplo,
          por falta de existencias), en cuyo caso los puntos se devuelven al saldo del miembro.
        </LegalP>
        <LegalP>
          Ferretería 57 puede otorgar, a su criterio, puntos de cortesía a los miembros de Club 57 (por ejemplo, como
          compensación, en una promoción o como agradecimiento). Estos puntos quedan disponibles para canje desde
          que se otorgan, no cuentan como compra para el bono de referidos y, si se otorgaron por error, Ferretería
          57 puede anularlos; en ese caso se descuentan del saldo del miembro, aun cuando el saldo quede negativo, y
          el movimiento se muestra en el historial de su cuenta.
        </LegalP>

        <LegalH3>6.5 Puntos de Club 57 por compras en sucursal</LegalH3>
        <LegalP>
          Las compras hechas en las sucursales de Ferretería 57 también suman puntos de Club 57, con las mismas reglas
          y la misma configuración vigente que las compras en línea. Ferretería 57 carga cada semana las ventas de la
          semana anterior registradas en su sistema de punto de venta: las compras hechas a nombre de un cliente cuya
          clave esté ligada a una cuenta de Club 57 suman puntos de forma automática, y el miembro recibe un correo con
          el resumen. Los puntos quedan pendientes durante el periodo de espera del programa antes de poder canjearse.
        </LegalP>
        <LegalP>
          Si la clave se liga después de la compra, se asignan los puntos de las compras de los 7 días anteriores que ya
          estén cargadas. Las compras registradas como «Público en general» pueden sumar puntos si el miembro registra su
          ticket (folio, fecha y total) en su cuenta dentro de los 30 días siguientes a la compra, con un máximo de 10
          tickets por cuenta cada 7 días. Cada ticket suma una sola vez y solo a una cuenta; un ticket emitido a nombre de
          otro cliente no puede registrarse. Si la venta se cancela o se devuelve, los puntos se descuentan conforme al
          punto 6.4.
        </LegalP>

        <LegalH3>6.6 Derechos del consumidor</LegalH3>
        <LegalP>
          Nada de lo establecido en esta política limita o excluye los derechos que le corresponden como
          consumidor conforme a la Ley Federal de Protección al Consumidor (LFPC) y demás disposiciones aplicables
          en México. Para cualquier queja o reclamación puede acudir a la PROFECO:{" "}
          <LegalExternalLink href="https://www.profeco.gob.mx">www.profeco.gob.mx</LegalExternalLink>.
        </LegalP>

        <LegalH2>7. Propiedad intelectual</LegalH2>
        <LegalP>
          Todo el contenido del Sitio, incluyendo pero no limitado a textos, imágenes, logotipos, videos, diseños y
          código fuente, es propiedad exclusiva de Ferretería 57 o sus licenciantes (incluidas las marcas Truper,
          Pretul, Foset, Volteck, Fiero, Hermex y Klintek, propiedad de sus respectivos titulares) y está protegido
          por las leyes de propiedad intelectual aplicables en México. Queda prohibida su reproducción,
          distribución o uso comercial sin autorización previa y por escrito de Ferretería 57.
        </LegalP>

        <LegalH2>8. Limitación de responsabilidad</LegalH2>
        <LegalP>
          Ferretería 57 no será responsable por daños indirectos, incidentales, especiales o consecuentes derivados
          del uso o la imposibilidad de uso del Sitio o los productos adquiridos, más allá de lo establecido por la
          legislación mexicana aplicable. La responsabilidad máxima de Ferretería 57 ante cualquier reclamación
          estará limitada al monto pagado por el cliente en la transacción específica objeto de la reclamación.
        </LegalP>

        <LegalH2>9. Legislación aplicable y jurisdicción</LegalH2>
        <LegalP>
          Los presentes T&amp;C se rigen por las leyes de los Estados Unidos Mexicanos. Para la resolución de
          cualquier controversia, las partes se someten a la jurisdicción de los tribunales competentes de la
          ciudad de Querétaro, Querétaro, renunciando a cualquier otro fuero que pudiera corresponderles.
        </LegalP>

        <LegalH2>10. Contacto</LegalH2>
        <LegalP>Para dudas, aclaraciones o ejercicio de sus derechos puede contactarnos en:</LegalP>
        <LegalUl>
          <li>Correo electrónico: contacto@ferreteria57.com</li>
          <li>Teléfono: 442 778 2708</li>
          <li>Dirección: Lateral Carretera Federal No. 57 #230, Casa Blanca, C.P. 76030, Santiago de Querétaro, Qro.</li>
        </LegalUl>
      </LegalArticle>
    </main>
  );
}
