import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import ProductForm from "../product-form";

export default async function NewProductPage() {
  const supabase = await createClient();

  const { data: categories, error } = await supabase
    .from("categories")
    .select("id, name")
    .order("name");

  if (error) {
    throw new Error("No se pudieron cargar las categorías.");
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/admin/productos"
          className="mb-4 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft size={18} />
          Volver a productos
        </Link>

        <h1 className="text-2xl font-bold text-foreground">
          Nuevo producto
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Completa los datos de la prenda que deseas agregar.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 sm:p-6">
        <ProductForm categories={categories || []} />
      </div>
    </div>
  );
}