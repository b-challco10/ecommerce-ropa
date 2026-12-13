
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import EditProductForm from "./edit-product-form";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [
    { data: product, error: productError },
    { data: categories },
    { data: variants },
    { data: images },
  ] = await Promise.all([
    supabase.from("products").select("*").eq("id", id).single(),
    supabase.from("categories").select("id, name").order("name"),
    supabase
      .from("product_variants")
      .select("id, size, color, quantity_available")
      .eq("product_id", id),
    supabase
      .from("product_images")
      .select("image_url, position")
      .eq("product_id", id)
      .order("position"),
  ]);

  if (productError || !product) notFound();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/admin/productos"
          className="mb-4 inline-flex items-center gap-2 text-sm text-muted-foreground"
        >
          <ArrowLeft size={18} />
          Volver a productos
        </Link>

        <h1 className="text-2xl font-bold">Editar producto</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Modifica los datos y las cantidades de esta prenda.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 sm:p-6">
        <EditProductForm
          product={product}
          categories={categories || []}
          variants={variants || []}
          images={images || []}
        />
      </div>
    </div>
  );
}
