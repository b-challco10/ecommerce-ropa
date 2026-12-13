import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Shirt } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import ProductCard from "@/components/tienda/product-card";
import { io } from "next/cache";
/* Textos del banner. Más adelante pueden venir de store_settings. */
const HERO = {
  badge: "Nueva colección",
  title: "Encuentra tu próximo estilo",
  text: "Descubre prendas que combinan comodidad, calidad y estilo.",
  button: "Ver novedades",
};

const NEW_DAYS = 14;

type ProductImage = { image_url: string; position: number | null };

/** Devuelve la foto de portada (la de menor posición). */
function getCover(images: ProductImage[] | null | undefined) {
  if (!images || images.length === 0) return null;

  return [...images].sort((a, b) => (a.position ?? 0) - (b.position ?? 0))[0]
    .image_url;
}

/** ¿El producto se creó en los últimos NEW_DAYS días? */
function isRecent(createdAt: string | null) {
  if (!createdAt) return false;

  const ageMs = Date.now() - new Date(createdAt).getTime();
  return ageMs < NEW_DAYS * 24 * 60 * 60 * 1000;
}

/** Encabezado de sección con enlace "Ver todo". */
function SectionHeader({ title, href }: { title: string; href: string }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <h2 className="text-title">{title}</h2>
      <Link
        href={href}
        className="text-small text-muted-foreground underline underline-offset-4 hover:text-foreground"
      >
        Ver todo
      </Link>
    </div>
  );
}

export default async function HomePage() {
  await io();
  const supabase = await createClient();

  const [{ data: categories }, { data: products }] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, slug")
      .eq("show_in_store", true)
      .order("name", { ascending: true }),

    // Una sola consulta: de aquí salen novedades, ofertas, fotos de
    // categorías y la foto del banner.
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
        product_images (
          image_url,
          position
        )
      `
      )
      .eq("show_in_store", true)
      .order("created_at", { ascending: false })
      .limit(60),
  ]);

  const publishedCategories = categories ?? [];
  const allProducts = products ?? [];

  const newest = allProducts.slice(0, 8);
const offers = allProducts
  .filter((p) => p.sale_price !== null && p.sale_price > 0 && p.sale_price < p.price)
  .slice(0, 4);

  // Foto del banner: la del producto más reciente que tenga imagen.
  const heroImage =
    allProducts.map((p) => getCover(p.product_images)).find(Boolean) ?? null;

  // Foto de cada categoría: la de su producto más reciente con imagen.
  const categoryImages = new Map<string, string>();
  for (const product of allProducts) {
    const cover = getCover(product.product_images);

    if (cover && product.category_id && !categoryImages.has(product.category_id)) {
      categoryImages.set(product.category_id, cover);
    }
  }

  return (
    <div className="bg-background text-foreground">
      {/* ---------- Banner ---------- */}
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:pt-10">
        <div className="grid overflow-hidden rounded-3xl bg-card lg:grid-cols-2">
          {/* Foto (arriba en celular, a la derecha en computadora) */}
          <div className="relative aspect-[4/3] bg-muted lg:order-2 lg:aspect-auto lg:min-h-[420px]">
            {heroImage ? (
              <Image
                src={heroImage}
                alt=""
                fill
                priority
                unoptimized
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground">
                <Shirt size={56} strokeWidth={1.25} />
              </div>
            )}
          </div>

          {/* Texto */}
          <div className="flex flex-col items-start justify-center gap-4 p-6 sm:p-10 lg:order-1 lg:p-14">
            <span className="rounded-full bg-primary-soft px-3 py-1 text-small font-medium text-primary">
              {HERO.badge}
            </span>

            <h1 className="max-w-md text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
              {HERO.title}
            </h1>

            <p className="max-w-md text-body text-muted-foreground">
              {HERO.text}
            </p>

            <Link
              href="/catalogo"
              className="mt-2 inline-flex h-12 items-center gap-2 rounded-xl border border-border bg-background px-6 text-button font-semibold hover:bg-muted"
            >
              {HERO.button}
              <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </section>

      {/* ---------- Categorías ---------- */}
      {publishedCategories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6">
          <h2 className="mb-5 text-title">Explora por categoría</h2>

          <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-4 lg:overflow-visible lg:px-0 lg:pb-0">
            {publishedCategories.map((category) => {
              const image = categoryImages.get(category.id);

              return (
                <Link
                  key={category.id}
                  href={`/catalogo?categoria=${encodeURIComponent(category.slug)}`}
                  className="group flex w-20 shrink-0 flex-col items-center gap-2 lg:w-auto lg:flex-row lg:gap-4 lg:rounded-2xl lg:border lg:border-border lg:bg-card lg:p-4 lg:hover:bg-muted"
                >
                  <span className="relative block h-16 w-16 shrink-0 overflow-hidden rounded-full bg-card ring-1 ring-border lg:bg-muted">
                    {image ? (
                      <Image
                        src={image}
                        alt=""
                        fill
                        unoptimized
                        sizes="64px"
                        className="object-cover"
                      />
                    ) : (
                      <span className="flex h-full items-center justify-center text-muted-foreground">
                        <Shirt size={24} strokeWidth={1.5} />
                      </span>
                    )}
                  </span>

                  <span className="w-full truncate text-center text-small font-semibold lg:text-left lg:text-body">
                    {category.name}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* ---------- Novedades ---------- */}
      <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6">
        <SectionHeader title="Novedades" href="/catalogo" />

        {newest.length > 0 ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4">
            {newest.map((product, index) => (
              <ProductCard
                key={product.id}
                id={product.id}
                name={product.name}
                price={product.price}
                salePrice={product.sale_price}
                imageUrl={getCover(product.product_images)}
                isNew={isRecent(product.created_at)}
                priority={index < 4}
              />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-border bg-card p-8 text-center text-muted-foreground">
            Todavía no hay productos publicados en la tienda.
          </p>
        )}
      </section>

      {/* ---------- Ofertas (solo si hay) ---------- */}
      {offers.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6">
          <SectionHeader title="Ofertas" href="/catalogo" />

          <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4">
            {offers.map((product) => (
              <ProductCard
                key={product.id}
                id={product.id}
                name={product.name}
                price={product.price}
                salePrice={product.sale_price}
                imageUrl={getCover(product.product_images)}
                isNew={isRecent(product.created_at)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Espacio antes del footer */}
      <div className="h-16" />
    </div>
  );
}