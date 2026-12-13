"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  MAX_LINES,
  UUID_RE,
  type CartDetailsResult,
  type CartLineDetail,
} from "@/lib/cart";
import { unitPrice } from "@/lib/pricing";

const idsSchema = z.array(z.string().regex(UUID_RE)).min(1).max(MAX_LINES);

type ProductRow = {
  id: string;
  name: string;
  price: number | string;
  sale_price: number | string | null;
  product_images: { image_url: string; position: number | null }[] | null;
};

type VariantRow = {
  id: string;
  size: string;
  color: string;
  quantity_available: number;
  optional_price: number | string | null;
  products: ProductRow | ProductRow[] | null;
};

/**
 * Datos actuales (nombre, foto, precio y stock) de las variantes del carrito.
 * Solo muestra información pública; el cobro real lo calcula create_order.
 */
export async function getCartDetails(
  variantIds: string[]
): Promise<CartDetailsResult> {
  const parsed = idsSchema.safeParse(variantIds);
  if (!parsed.success) return { ok: false, lines: [] };

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("product_variants")
    .select(
      `
      id,
      size,
      color,
      quantity_available,
      optional_price,
      products!inner (
        id,
        name,
        price,
        sale_price,
        show_in_store,
        product_images ( image_url, position )
      )
    `
    )
    .in("id", parsed.data)
    .eq("products.show_in_store", true);

  if (error) return { ok: false, lines: [] };

  const lines: CartLineDetail[] = [];

  for (const row of (data ?? []) as unknown as VariantRow[]) {
    const product = Array.isArray(row.products) ? row.products[0] : row.products;
    if (!product) continue;

    const cover = [...(product.product_images ?? [])].sort(
      (a, b) => (a.position ?? 0) - (b.position ?? 0)
    )[0];

    lines.push({
      variantId: row.id,
      productId: product.id,
      name: product.name,
      size: row.size,
      color: row.color,
      imageUrl: cover?.image_url ?? null,
      unitPrice: unitPrice(product.price, product.sale_price, row.optional_price),
      available: Math.max(0, row.quantity_available),
    });
  }

  return { ok: true, lines };
}