import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DetalleProducto from "@/components/tienda/detalle-producto";
import ProductCard from "@/components/tienda/product-card";
import { getCover, isRecent } from "@/lib/catalog";
import { io } from "next/cache";
type Props = {
  params: Promise<{ id: string }>;
};

/* El producto se pide una sola vez aunque lo usen la página y los metadatos. */
const getProduct = cache(async (id: string) => {
  await io();
  const supabase = await createClient();

  const { data } = await supabase
    .from("products")
    .select(
      `
      id,
      name,
      price,
      sale_price,
      description,
      tiktok_video_url,
      category_id,
      product_images ( image_url, position ),
      product_variants ( id, size, color, quantity_available, optional_price )
    `
    )
    .eq("id", id)
    .eq("show_in_store", true)
    .maybeSingle();

  return data;
});

type RelatedRow = {
  id: string;
  name: string;
  price: number;
  sale_price: number | null;
  created_at: string | null;
  product_images: { image_url: string; position: number | null }[] | null;
  product_variants: { quantity_available: number }[] | null;
};

const RELATED_SELECT = `
  id,
  name,
  price,
  sale_price,
  created_at,
  product_images ( image_url, position ),
  product_variants ( quantity_available )
`;

/** "Te puede gustar": misma categoría; si faltan, se completa con los más recientes. */
async function getRelated(productId: string, categoryId: string | null) {
  const supabase = await createClient();
  const wanted = 4;
  let rows: RelatedRow[] = [];

  if (categoryId) {
    const { data } = await supabase
      .from("products")
      .select(RELATED_SELECT)
      .eq("show_in_store", true)
      .eq("category_id", categoryId)
      .neq("id", productId)
      .order("created_at", { ascending: false })
      .limit(8);

    rows = (data ?? []) as RelatedRow[];
  }

  if (rows.length < wanted) {
    const excluded = [productId, ...rows.map((row) => row.id)];

    const { data } = await supabase
      .from("products")
      .select(RELATED_SELECT)
      .eq("show_in_store", true)
      .not("id", "in", `(${excluded.join(",")})`)
      .order("created_at", { ascending: false })
      .limit(wanted - rows.length);

    rows = [...rows, ...((data ?? []) as RelatedRow[])];
  }

  return rows
    .map((row) => ({
      id: row.id,
      name: row.name,
      price: Number(row.price),
      salePrice: row.sale_price === null ? null : Number(row.sale_price),
      imageUrl: getCover(row.product_images),
      isNew: isRecent(row.created_at),
      soldOut: !(row.product_variants ?? []).some(
        (variant) => variant.quantity_available > 0
      ),
    }))
    // Los que tienen stock van primero.
    .sort((a, b) => Number(a.soldOut) - Number(b.soldOut))
    .slice(0, wanted);
}

/* Título, descripción y foto para buscadores y para compartir el link. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const product = await getProduct(id);

  if (!product) return { title: "Producto no encontrado" };

  const image = getCover(product.product_images);
  const description =
    product.description?.trim().slice(0, 160) ||
    `${product.name}, disponible en la tienda.`;

  return {
    title: product.name,
    description,
    openGraph: {
      title: product.name,
      description,
      images: image ? [{ url: image }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: product.name,
      description,
      images: image ? [image] : undefined,
    },
  };
}

export default async function ProductoPage({ params }: Props) {
  const { id } = await params;
  const product = await getProduct(id);

  if (!product) notFound();

  const supabase = await createClient();

  const [{ data: store }, related] = await Promise.all([
    supabase
      .from("store_settings")
      .select("whatsapp")
      .eq("id", 1)
      .maybeSingle(),
    getRelated(product.id, product.category_id),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 pb-32 pt-6 sm:px-6 lg:pb-16 lg:pt-10">
      <DetalleProducto
        producto={{
          id: product.id,
          name: product.name,
          price: Number(product.price),
          sale_price:
            product.sale_price === null ? null : Number(product.sale_price),
          description: product.description,
          tiktok_video_url: product.tiktok_video_url,
          images: product.product_images ?? [],
          variants: (product.product_variants ?? []).map((variant) => ({
            id: variant.id,
            size: variant.size,
            color: variant.color,
            quantity_available: variant.quantity_available,
            optional_price:
              variant.optional_price === null
                ? null
                : Number(variant.optional_price),
          })),
          whatsapp: store?.whatsapp ?? null,
        }}
      />

      {related.length > 0 && (
        <section className="mt-14 border-t border-border pt-10">
          <h2 className="mb-6 text-title">Te puede gustar</h2>

          <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.id} {...item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}