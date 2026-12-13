"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  House,
  Package,
  ShoppingBag,
  Store,
  Ticket,
} from "lucide-react";

const navigation = [
  {
    label: "Inicio",
    href: "/admin",
    icon: House,
  },
  {
    label: "Productos",
    href: "/admin/productos",
    icon: Package,
  },
  {
    label: "Pedidos",
    href: "/admin/pedidos",
    icon: ShoppingBag,
  },
  {
    label: "Cupones",
    href: "/admin/cupones",
    icon: Ticket,
  },
  {
    label: "Mi tienda",
    href: "/admin/mi-tienda",
    icon: Store,
  },
];

interface AdminNavigationProps {
  storeName: string;
  logoUrl: string | null;
}

export default function AdminNavigation({
  storeName,
  logoUrl,
}: AdminNavigationProps) {
  const pathname = usePathname();

  function isActive(href: string) {
    if (href === "/admin") {
      return pathname === "/admin";
    }

    return pathname.startsWith(href);
  }

  return (
    <>
      {/* Menú lateral para computadora */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-[#174d7d] bg-[#07356b] text-white md:flex">
        {/* Logo y nombre de la tienda */}
        <div className="flex h-20 items-center gap-3 border-b border-[#174d7d] px-6">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={`Logo de ${storeName}`}
              className="h-10 w-10 rounded-lg bg-white object-contain"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#087fe5] text-white">
              <Store size={22} />
            </div>
          )}

          <div className="min-w-0">
            <p className="truncate font-semibold text-white">
              {storeName}
            </p>
            <p className="text-xs text-blue-200">
              Administración
            </p>
          </div>
        </div>

        {/* Opciones de navegación */}
        <nav className="flex-1 space-y-2 p-4">
          {navigation.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-12 items-center gap-3 rounded-lg px-4 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#087fe5] text-white shadow-sm"
                    : "text-blue-100 hover:bg-[#10477e] hover:text-white"
                }`}
              >
                <Icon size={20} />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Barra inferior para celular */}
      <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card md:hidden">
        <div className="grid grid-cols-5">
          {navigation.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-xs font-medium ${
                  active
                    ? "text-primary"
                    : "text-muted-foreground"
                }`}
              >
                <Icon size={22} strokeWidth={active ? 2.5 : 1.8} />
                <span className="max-w-full truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}