import type { Metadata } from "next";
import Link from "next/link";
import { SearchX, X } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import ProductCard from "@/components/tienda/product-card";
import CatalogFilters from "@/components/tienda/catalog-filters";
import CatalogFilterDrawer from "@/components/tienda/catalog-filter-drawer";
import CatalogSort from "@/components/tienda/catalog-sort";
import { io } from "next/cache";
import {
  SORT_OPTIONS,
  buildHref,
  compareSizes,
  effectivePrice,
  getCover,
  isRecent,
  normalize,
  type CatalogParams,
  type CatalogProduct,
} from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Catálogo",
  description: "Mira todas las prendas disponibles en la tienda.",
};

const PAGE_SIZE = 12;
const MAX_ITEMS = 240;

type RawParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined) {
  const text = Array.isArray(value) ? value[0] : value;
  return text?.trim() || undefined;
}

export default async function CatalogoPage({
  searchParams,
}: {
  searchParams: Promise<RawParams>;
}) {
  const raw = await searchParams;

  const orden = SORT_OPTIONS.some((o) => o.value === first(raw.orden))
    ? first(raw.orden)
    : "recientes";

  const params: CatalogParams = {
    categoria: first(raw.categoria),
    talla: first(raw.talla),
    color: first(raw.color),
    buscar: first(raw.buscar),
    orden: orden === "recientes" ? undefined : orden,
    mostrar: first(raw.mostrar),
  };

  const limit = Math.min(
    Math.max(parseInt(params.mostrar ?? "", 10) || PAGE_SIZE, PAGE_SIZE),
    MAX_ITEMS
  );
await io();
  const supabase = await createClient();

  const [categoriesResult, productsResult] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, slug")
      .eq("show_in_store", true)
      .order("name", { ascending: true }),

    supabase
      .from("products")
      .select(
        `
        id,
        name,
        price,
        sale_price,
        category_id,
        created_at,
        product_images ( image_url, position ),
        product_variants ( size, color, quantity_available )
      `
      )
      .eq("show_in_store", true)
      .order("created_at", { ascending: false })
      .limit(500),
  ]);

  const categories = categoriesResult.data ?? [];
  const products = (productsResult.data ?? []) as CatalogProduct[];
  const hasError = Boolean(productsResult.error);

  /* ---------- Filtrado ---------- */

  const searchKey = params.buscar ? normalize(params.buscar) : "";
  const sizeKey = params.talla ? normalize(params.talla) : "";
  const colorKey = params.color ? normalize(params.color) : "";

  const selectedCategory = params.categoria
    ? categories.find((c) => c.slug === params.categoria)
    : undefined;

  const matchesSearch = (p: CatalogProduct) =>
    !searchKey || normalize(p.name).includes(searchKey);

  // Talla y color deben coincidir en la MISMA variante y tener stock.
  const matchesVariant = (p: CatalogProduct) => {
    if (!sizeKey && !colorKey) return true;

    return (p.product_variants ?? []).some(
      (v) =>
        v.quantity_available > 0 &&
        (!sizeKey || normalize(v.size) === sizeKey) &&
        (!colorKey || normalize(v.color) === colorKey)
    );
  };

  const matchesCategory = (p: CatalogProduct) => {
    if (!params.categoria) return true;
    return selectedCategory ? p.category_id === selectedCategory.id : false;
  };

  const searchMatches = products.filter(matchesSearch);

  // Opciones de talla y color: solo las que existen con stock.
  const sizeMap = new Map<string, string>();
  const colorMap = new Map<string, string>();

  for (const product of searchMatches.filter(matchesCategory)) {
    for (const variant of product.product_variants ?? []) {
      if (variant.quantity_available <= 0) continue;

      const sKey = normalize(variant.size);
      if (sKey && !sizeMap.has(sKey)) sizeMap.set(sKey, variant.size.trim());

      const cKey = normalize(variant.color);
      if (cKey && !colorMap.has(cKey)) colorMap.set(cKey, variant.color.trim());
    }
  }

  // Si el filtro elegido ya no existe, igual se muestra para poder quitarlo.
  if (params.talla && !sizeMap.has(sizeKey)) sizeMap.set(sizeKey, params.talla);
  if (params.color && !colorMap.has(colorKey)) colorMap.set(colorKey, params.color);

  const sizes = [...sizeMap.values()].sort(compareSizes);
  const colors = [...colorMap.values()].sort((a, b) => a.localeCompare(b, "es"));

  // Conteo por categoría (respeta búsqueda, talla y color).
  const base = searchMatches.filter(matchesVariant);
  const counts = new Map<string, number>();

  for (const product of base) {
    if (product.category_id) {
      counts.set(product.category_id, (counts.get(product.category_id) ?? 0) + 1);
    }
  }

  const categoryList = categories
    .map((c) => ({ ...c, count: counts.get(c.id) ?? 0 }))
    .filter((c) => c.count > 0 || c.slug === params.categoria);

  // Resultado final y orden.
  const filtered = base.filter(matchesCategory);

  if (orden === "precio-asc") {
    filtered.sort((a, b) => effectivePrice(a) - effectivePrice(b));
  } else if (orden === "precio-desc") {
    filtered.sort((a, b) => effectivePrice(b) - effectivePrice(a));
  }

  const total = filtered.length;
  const visible = filtered.slice(0, limit);

  /* ---------- Enlaces y filtros activos ---------- */

  const clearFiltersHref = buildHref(params, {
    categoria: null,
    talla: null,
    color: null,
  });

  const sortOptions = SORT_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label,
    href: buildHref(params, {
      orden: option.value === "recientes" ? null : option.value,
    }),
  }));

  const chips: { key: string; label: string; href: string }[] = [];

  if (params.categoria) {
    chips.push({
      key: "categoria",
      label: selectedCategory?.name ?? params.categoria,
      href: buildHref(params, { categoria: null }),
    });
  }
  if (params.talla) {
    chips.push({
      key: "talla",
      label: `Talla ${params.talla}`,
      href: buildHref(params, { talla: null }),
    });
  }
  if (params.color) {
    chips.push({
      key: "color",
      label: `Color ${params.color}`,
      href: buildHref(params, { color: null }),
    });
  }
  if (params.buscar) {
    chips.push({
      key: "buscar",
      label: `“${params.buscar}”`,
      href: buildHref(params, { buscar: null }),
    });
  }

  const activeFilterCount = [params.categoria, params.talla, params.color].filter(
    Boolean
  ).length;

  const filtersPanel = (
    <CatalogFilters
      params={params}
      categories={categoryList}
      sizes={sizes}
      colors={colors}
    />
  );

  /* ---------- Pantalla ---------- */

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-10">
      <div className="lg:grid lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-10">
        {/* Barra lateral (computadora) */}
        <aside className="hidden lg:block">
          <div className="sticky top-28 rounded-2xl border border-border bg-card p-5">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-xl font-bold">Filtros</h2>

              {activeFilterCount > 0 && (
                <Link
                  href={clearFiltersHref}
                  scroll={false}
                  className="text-small text-muted-foreground underline underline-offset-4 hover:text-foreground"
                >
                  Limpiar
                </Link>
              )}
            </div>

            {filtersPanel}
          </div>
        </aside>

        <section className="min-w-0">
          {/* Título y orden */}
          <div className="flex items-end justify-between gap-4">
            <div className="lg:flex lg:items-baseline lg:gap-3">
              <h1 className="text-title">Catálogo</h1>
              <p className="mt-1 text-body text-muted-foreground lg:mt-0">
                {total} {total === 1 ? "prenda" : "prendas"}
              </p>
            </div>

            <div className="hidden items-center gap-3 lg:flex">
              <span className="text-small text-muted-foreground">Ordenar:</span>
              <CatalogSort
                value={orden ?? "recientes"}
                options={sortOptions}
                className="w-56"
              />
            </div>
          </div>

          {/* Filtrar y ordenar (celular) */}
          <div className="mt-5 flex gap-3 lg:hidden">
            <CatalogFilterDrawer
              activeCount={activeFilterCount}
              resultsCount={total}
              clearHref={clearFiltersHref}
            >
              {filtersPanel}
            </CatalogFilterDrawer>

            <CatalogSort
              value={orden ?? "recientes"}
              options={sortOptions}
              className="flex-1"
            />
          </div>

          {/* Filtros activos */}
          {chips.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {chips.map((chip) => (
                <Link
                  key={chip.key}
                  href={chip.href}
                  scroll={false}
                  aria-label={`Quitar filtro: ${chip.label}`}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-primary bg-primary-tint px-4 text-small font-medium text-primary"
                >
                  {chip.label}
                  <X size={14} />
                </Link>
              ))}
            </div>
          )}

          {/* Resultados */}
          <div className="mt-6">
            {hasError ? (
              <div className="rounded-2xl border border-border bg-card p-8 text-center text-muted-foreground">
                No se pudieron cargar los productos. Intenta nuevamente.
              </div>
            ) : visible.length > 0 ? (
              <>
                <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 xl:grid-cols-4">
                  {visible.map((product, index) => (
                    <ProductCard
                      key={product.id}
                      id={product.id}
                      name={product.name}
                      price={Number(product.price)}
                      salePrice={
                        product.sale_price === null
                          ? null
                          : Number(product.sale_price)
                      }
                      imageUrl={getCover(product.product_images)}
                      isNew={isRecent(product.created_at)}
                      soldOut={
                        !(product.product_variants ?? []).some(
                          (v) => v.quantity_available > 0
                        )
                      }
                      priority={index < 4}
                    />
                  ))}
                </div>

                {total > visible.length && (
                  <div className="mt-10 flex flex-col items-center gap-3">
                    <p className="text-small text-muted-foreground">
                      Mostrando {visible.length} de {total}
                    </p>

                    <Link
                      href={buildHref(params, {
                        mostrar: String(limit + PAGE_SIZE),
                      })}
                      scroll={false}
                      className="flex h-12 w-full items-center justify-center rounded-xl border border-border bg-card text-base font-semibold text-foreground hover:bg-muted sm:w-auto sm:px-12"
                    >
                      Cargar más
                    </Link>
                  </div>
                )}
              </>
            ) : (
              <div className="flex flex-col items-center rounded-2xl border border-border bg-card px-6 py-14 text-center">
                <SearchX size={40} strokeWidth={1.5} className="text-muted-foreground" />

                <h2 className="mt-4 text-subtitle">
                  No encontramos prendas con esos filtros
                </h2>

                <p className="mt-2 max-w-sm text-body text-muted-foreground">
                  Prueba quitando alguna talla o color para ver más opciones.
                </p>

                <Link
                  href="/catalogo"
                  className="mt-6 inline-flex h-12 items-center rounded-xl border border-border bg-background px-6 text-base font-semibold text-foreground hover:bg-muted"
                >
                  Limpiar filtros
                </Link>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}