"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Camera,
  ChevronDown,
  Menu,
  MessageSquareText,
  Moon,
  Search,
  ShoppingBag,
  SquarePlay,
  Sun,
  X,
} from "lucide-react";
import { useTheme } from "next-themes";
import CatalogSearch from "@/components/tienda/catalog-search";
import { useCart } from "@/components/tienda/cart-provider";

type Category = {
  id: string;
  name: string;
  slug: string;
};

type Props = {
  storeName: string;
  logoUrl: string | null;
  categories: Category[];
  whatsapp?: string | null;
  tiktok?: string | null;
  instagram?: string | null;
};

/* ---------- Utilidades para armar los enlaces de redes ---------- */

// Acepta un enlace completo o solo el número.
function whatsappHref(value: string) {
  if (/^https?:\/\//i.test(value)) return value;
  return `https://wa.me/${value.replace(/\D/g, "")}`;
}

// Acepta un enlace completo o solo el usuario (con o sin @).
function profileHref(value: string, baseUrl: string) {
  if (/^https?:\/\//i.test(value)) return value;
  return `${baseUrl}${value.replace(/^@/, "")}`;
}

/* ---------- Piezas reutilizables ---------- */

function StoreLogo({
  storeName,
  logoUrl,
}: {
  storeName: string;
  logoUrl: string | null;
}) {
  if (logoUrl) {
    return (
      <Image
        src={logoUrl}
        alt=""
        width={44}
        height={44}
        unoptimized
        className="h-10 w-10 shrink-0 rounded-xl object-contain"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-foreground text-lg font-bold text-background"
    >
      {storeName.charAt(0).toUpperCase()}
    </span>
  );
}

// Muestra el sol en modo oscuro y la luna en modo claro, solo con CSS.
function ThemeIcon({ size }: { size: number }) {
  return (
    <>
      <Sun size={size} className="hidden dark:block" />
      <Moon size={size} className="block dark:hidden" />
    </>
  );
}

/** Botón del carrito: muestra el contador y abre el panel deslizable. */
function CartButton({ className }: { className: string }) {
  const { count, openCart } = useCart();

  return (
    <button
      type="button"
      onClick={openCart}
      aria-label={
        count > 0 ? `Abrir carrito, ${count} productos` : "Abrir carrito"
      }
      className={`relative ${className}`}
    >
      <ShoppingBag size={22} />

      {count > 0 && (
        <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </button>
  );
}

/* ---------- Navbar ---------- */

export default function Navbar({
  storeName,
  logoUrl,
  categories,
  whatsapp,
  tiktok,
  instagram,
}: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileCategoriesOpen, setMobileCategoriesOpen] = useState(true);
  const [desktopCategoriesOpen, setDesktopCategoriesOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();

  const isHome = pathname === "/";
  const isCatalog = pathname.startsWith("/catalogo");

  function toggleTheme() {
    const newTheme = resolvedTheme === "dark" ? "light" : "dark";

    setTheme(newTheme);
    document.cookie = `ecommerce-theme=${newTheme}; path=/; max-age=31536000; samesite=lax`;
  }

  // Cerrar todo con la tecla Escape.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setDesktopCategoriesOpen(false);
        setSearchOpen(false);
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  // Bloquear el scroll de la página mientras el menú lateral está abierto.
  useEffect(() => {
    if (!menuOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [menuOpen]);

  // Cerrar el desplegable de categorías al tocar fuera.
  useEffect(() => {
    if (!desktopCategoriesOpen) return;

    function onPointerDown(event: PointerEvent) {
      if (!dropdownRef.current?.contains(event.target as Node)) {
        setDesktopCategoriesOpen(false);
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [desktopCategoriesOpen]);

  const navLinkClass = (active: boolean) =>
    `text-base font-medium text-foreground underline-offset-8 hover:text-primary ${
      active ? "underline decoration-2" : ""
    }`;

  const hasSocials = Boolean(whatsapp || tiktok || instagram);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:px-6 lg:h-20 lg:gap-8">
        {/* Botón de menú (celular) */}
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Abrir menú"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-foreground hover:bg-muted lg:hidden"
        >
          <Menu size={26} />
        </button>

        {/* Logo y nombre */}
        <Link
          href="/"
          className="flex min-w-0 flex-1 items-center justify-center gap-2.5 lg:flex-none lg:justify-start"
        >
          <StoreLogo storeName={storeName} logoUrl={logoUrl} />
          <span className="truncate text-xl font-bold text-foreground">
            {storeName}
          </span>
        </Link>

        {/* Navegación (computadora) */}
        <nav
          aria-label="Principal"
          className="hidden items-center gap-8 lg:flex"
        >
          <Link
            href="/"
            className={navLinkClass(isHome)}
            aria-current={isHome ? "page" : undefined}
          >
            Inicio
          </Link>
          <Link
            href="/catalogo"
            className={navLinkClass(isCatalog)}
            aria-current={isCatalog ? "page" : undefined}
          >
            Catálogo
          </Link>
          <Link href="/seguimiento" className={navLinkClass(false)}>
            Seguir pedido
          </Link>

          <div
            ref={dropdownRef}
            className="relative"
            onMouseEnter={() => setDesktopCategoriesOpen(true)}
            onMouseLeave={() => setDesktopCategoriesOpen(false)}
          >
            <button
              type="button"
              onClick={() => setDesktopCategoriesOpen(true)}
              aria-expanded={desktopCategoriesOpen}
              aria-haspopup="true"
              className="flex items-center gap-1.5 text-base font-medium text-foreground hover:text-primary"
            >
              Categorías
              <ChevronDown
                size={16}
                className={`transition-transform ${
                  desktopCategoriesOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {desktopCategoriesOpen && (
              <div className="absolute left-0 top-full z-50 pt-3">
                <div className="w-60 rounded-xl border border-border bg-popover p-2 shadow-xl">
                  {categories.map((category) => (
                    <Link
                      key={category.id}
                      href={`/catalogo?categoria=${encodeURIComponent(category.slug)}`}
                      onClick={() => setDesktopCategoriesOpen(false)}
                      className="block rounded-lg px-4 py-3 text-base text-popover-foreground hover:bg-muted"
                    >
                      {category.name}
                    </Link>
                  ))}

                  {categories.length === 0 && (
                    <p className="px-4 py-3 text-sm text-muted-foreground">
                      No hay categorías disponibles.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </nav>

        {/* Acciones (computadora) */}
        <div className="ml-auto hidden items-center gap-3 lg:flex">
          <div className="w-64 xl:w-80">
            <CatalogSearch />
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Cambiar entre modo claro y oscuro"
            className="flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-muted text-foreground hover:bg-accent"
          >
            <ThemeIcon size={21} />
          </button>

          <CartButton className="flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-muted text-foreground hover:bg-accent" />
        </div>

        {/* Acciones (celular) */}
        <div className="flex shrink-0 items-center gap-2 lg:hidden">
          <button
            type="button"
            onClick={() => setSearchOpen((open) => !open)}
            aria-label={searchOpen ? "Cerrar buscador" : "Buscar prendas"}
            aria-expanded={searchOpen}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-foreground"
          >
            {searchOpen ? <X size={22} /> : <Search size={22} />}
          </button>

          <CartButton className="flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-foreground" />
        </div>
      </div>

      {/* Buscador desplegable (celular) */}
      {searchOpen && (
        <div className="border-t border-border px-4 py-3 lg:hidden">
          <CatalogSearch autoFocus />
        </div>
      )}

      {/* Menú lateral (celular) */}
      {menuOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button
            type="button"
            aria-label="Cerrar menú"
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 animate-in bg-black/50 fade-in duration-200"
          />

          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Menú"
            className="absolute inset-y-0 left-0 flex w-[min(86%,380px)] animate-in flex-col bg-background p-5 shadow-2xl duration-200 slide-in-from-left"
          >
            {/* Encabezado del menú */}
            <div className="flex items-center justify-between gap-3 border-b border-border pb-5">
              <Link
                href="/"
                onClick={() => setMenuOpen(false)}
                className="flex min-w-0 items-center gap-2.5"
              >
                <StoreLogo storeName={storeName} logoUrl={logoUrl} />
                <span className="truncate text-xl font-bold text-foreground">
                  {storeName}
                </span>
              </Link>

              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Cerrar menú"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground"
              >
                <X size={22} />
              </button>
            </div>

            {/* Opciones */}
            <div className="flex-1 space-y-4 overflow-y-auto py-5">
              <Link
                href="/"
                onClick={() => setMenuOpen(false)}
                className="block rounded-xl px-4 py-3 text-lg text-foreground hover:bg-muted"
              >
                Inicio
              </Link>
              <Link
                href="/catalogo"
                onClick={() => setMenuOpen(false)}
                className="block rounded-xl px-4 py-3 text-lg text-foreground hover:bg-muted"
              >
                Catálogo
              </Link>
              <Link
                href="/seguimiento"
                onClick={() => setMenuOpen(false)}
                className="block rounded-xl px-4 py-3 text-lg text-foreground hover:bg-muted"
              >
                Seguir mi pedido
              </Link>
              <div className="rounded-xl border border-border bg-muted">
                <button
                  type="button"
                  onClick={() => setMobileCategoriesOpen((open) => !open)}
                  aria-expanded={mobileCategoriesOpen}
                  className="flex w-full items-center justify-between px-4 py-4 text-lg font-medium text-foreground"
                >
                  Categorías
                  <ChevronDown
                    size={20}
                    className={`transition-transform ${
                      mobileCategoriesOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {mobileCategoriesOpen && (
                  <div className="px-3 pb-3">
                    {categories.map((category) => (
                      <Link
                        key={category.id}
                        href={`/catalogo?categoria=${encodeURIComponent(category.slug)}`}
                        onClick={() => setMenuOpen(false)}
                        className="block rounded-lg px-4 py-3 text-base text-foreground hover:bg-background"
                      >
                        {category.name}
                      </Link>
                    ))}

                    {categories.length === 0 && (
                      <p className="px-4 py-3 text-sm text-muted-foreground">
                        No hay categorías disponibles.
                      </p>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                className="flex w-full items-center justify-between rounded-xl border border-border bg-muted px-4 py-4 text-lg text-foreground"
              >
                <span>
                  <span className="dark:hidden">Modo oscuro</span>
                  <span className="hidden dark:inline">Modo claro</span>
                </span>
                <ThemeIcon size={22} />
              </button>
            </div>

            {/* Redes sociales */}
            {hasSocials && (
              <div className="space-y-3 border-t border-border pt-5">
                {whatsapp && (
                  <a
                    href={whatsappHref(whatsapp)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-12 items-center gap-3 rounded-xl bg-muted px-4 text-base font-medium text-foreground hover:bg-accent"
                  >
                    <MessageSquareText size={20} />
                    WhatsApp
                  </a>
                )}

                {tiktok && (
                  <a
                    href={profileHref(tiktok, "https://www.tiktok.com/@")}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-12 items-center gap-3 rounded-xl bg-muted px-4 text-base font-medium text-foreground hover:bg-accent"
                  >
                    <SquarePlay size={20} />
                    TikTok
                  </a>
                )}

                {instagram && (
                  <a
                    href={profileHref(instagram, "https://www.instagram.com/")}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-12 items-center gap-3 rounded-xl bg-muted px-4 text-base font-medium text-foreground hover:bg-accent"
                  >
                    <Camera size={20} />
                    Instagram
                  </a>
                )}
              </div>
            )}
          </aside>
        </div>
      )}
    </header>
  );
}
