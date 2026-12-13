
import { createClient } from "@/lib/supabase/server";
import ProductList from "./product-list";

export default async function ProductsPage() {
  const supabase = await createClient();

  const { data: products, error } = await supabase
    .from("products")
    .select(`
      id,
      name,
      price,
      sale_price,
      show_in_store,
      product_images (
        image_url,
        position
      ),
      product_variants (
        id,
        size,
        color,
        quantity_available
      )
    `)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error("No se pudieron cargar los productos.");
  }

  const formattedProducts = (products || []).map((product) => ({
    id: product.id,
    name: product.name,
    price: Number(product.price),
    sale_price:
      product.sale_price === null ? null : Number(product.sale_price),
    show_in_store: product.show_in_store,
    image_url:
      [...(product.product_images || [])].sort(
        (a, b) => a.position - b.position
      )[0]?.image_url || null,
    variants: product.product_variants || [],
  }));

  return <ProductList initialProducts={formattedProducts} />;
}
