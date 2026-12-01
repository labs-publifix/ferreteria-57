import {
  BadgePercent,
  ClipboardList,
  Gift,
  Home,
  Images,
  LayoutGrid,
  MessageSquareMore,
  Newspaper,
  Package,
  Image as ImageIcon,
  Settings,
  ShieldCheck,
  Star,
  type LucideIcon,
} from "lucide-react";

export interface AdminNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Solo para el admin completo: el operador no lo ve en el menú. */
  fullAdminOnly?: boolean;
}

// Orden fijo pedido para el menú lateral. Cada entrada ya tiene su propia
// ruta con placeholder (ver app/(admin)/admin/(protected)/), aunque el
// contenido real de cada sección llegue en prompts posteriores.
export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { href: "/admin", label: "Inicio", icon: Home },
  { href: "/admin/pedidos", label: "Pedidos", icon: ClipboardList },
  { href: "/admin/categorias", label: "Categorías", icon: LayoutGrid },
  { href: "/admin/productos", label: "Productos", icon: Package },
  { href: "/admin/descuentos", label: "Descuentos", icon: BadgePercent },
  { href: "/admin/resenas", label: "Reseñas", icon: Star },
  { href: "/admin/top-banner", label: "Top Banner", icon: ImageIcon },
  { href: "/admin/promo-banners", label: "Promo Banners", icon: Images },
  { href: "/admin/pop-up-banner", label: "Pop-Up Banner", icon: MessageSquareMore },
  { href: "/admin/lealtad", label: "Club 57", icon: Gift },
  { href: "/admin/blog", label: "Blog", icon: Newspaper },
  // Las últimas dos: a diferencia de las 7 anteriores (gestión de
  // contenido de la tienda), estas son administración del propio panel —
  // mismo criterio que separa "Programa de Lealtad" del resto de
  // categorías en el header de la tienda, aquí como los últimos ítems en
  // vez de un tratamiento visual aparte.
  { href: "/admin/accesos", label: "Accesos", icon: ShieldCheck, fullAdminOnly: true },
  { href: "/admin/configuracion", label: "Configuración", icon: Settings, fullAdminOnly: true },
];
