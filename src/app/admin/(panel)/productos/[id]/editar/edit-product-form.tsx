"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateProduct } from "../../actions";
import ActionFeedbackModal from "@/components/admin/action-feedback-modal";
type Variant = {
  id: string;
  size: string;
  color: string;
  quantity_available: number;
};

type Category = {
  id: string;
  name: string;
};

type Product = {
  id: string;
  name: string;
  price: number;
  sale_price: number | null;
  description: string | null;
  tiktok_video_url: string | null;
  category_id: string | null;
};

export default function EditProductForm({
  product,
  categories,
  variants: initialVariants,
  images,
}: {
  product: Product;
  categories: Category[];
  variants: Variant[];
  images: { image_url: string; position: number }[];
}) {
  const router = useRouter();
  const [variants, setVariants] = useState(initialVariants);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function changeQuantity(id: string, value: string) {
    const quantity = Math.max(0, Math.floor(Number(value) || 0));

    setVariants((old) =>
      old.map((variant) =>
        variant.id === id
          ? { ...variant, quantity_available: quantity }
          : variant,
      ),
    );
  }
  function closeFeedback() {
    const wasSuccessful = Boolean(success);

    setError("");
    setSuccess("");

    if (wasSuccessful) {
      router.push("/admin/productos");
      router.refresh();
    }
  }
  function handleSubmit(formData: FormData) {
    setError("");
    setSuccess("");

    if (variants.length === 0) {
      setError("El producto debe tener al menos una variante.");
      return;
    }

    formData.set(
      "variants",
      JSON.stringify(
        variants.map((variant) => ({
          size: variant.size,
          color: variant.color,
          quantity: variant.quantity_available,
        })),
      ),
    );

    startTransition(async () => {
      const result = await updateProduct(product.id, formData);

      if (!result.success) {
        setError(result.error || "No se pudo actualizar el producto.");
        return;
      }

      setSuccess(result.message || "Producto actualizado correctamente.");
    });
  }

  return (
    <form action={handleSubmit} className="space-y-6">
      <div>
        <label className="mb-2 block text-sm font-medium">
          Nombre del producto
        </label>
        <input
          name="name"
          required
          defaultValue={product.name}
          className="w-full rounded-lg border border-input bg-background px-4 py-3"
        />
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium">Precio (Bs)</label>
        <input
          name="price"
          type="number"
          min="0"
          step="0.01"
          required
          defaultValue={product.price}
          className="w-full rounded-lg border border-input bg-background px-4 py-3"
        />
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium">
          Precio de oferta (Bs)
        </label>
        <input
          name="salePrice"
          type="number"
          min="0"
          step="0.01"
          defaultValue={product.sale_price ?? ""}
          placeholder="Opcional"
          className="w-full rounded-lg border border-input bg-background px-4 py-3"
        />
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium">Categoría</label>
        <select
          name="categoryId"
          defaultValue={product.category_id || ""}
          className="w-full rounded-lg border border-input bg-background px-4 py-3"
        >
          <option value="">Sin categoría</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium">Descripción</label>
        <textarea
          name="description"
          rows={4}
          defaultValue={product.description || ""}
          className="w-full rounded-lg border border-input bg-background px-4 py-3"
        />
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium">
          Link de video de TikTok
        </label>
        <input
          name="tiktokVideoUrl"
          type="url"
          defaultValue={product.tiktok_video_url || ""}
          placeholder="https://www.tiktok.com/..."
          className="w-full rounded-lg border border-input bg-background px-4 py-3"
        />
      </div>

      {images.length > 0 && (
        <div>
          <h2 className="mb-3 font-semibold">Fotografías actuales</h2>
          <div className="grid grid-cols-3 gap-3">
            {images.map((image, index) => (
              <img
                key={image.image_url}
                src={image.image_url}
                alt={`Fotografía ${index + 1}`}
                className="aspect-square w-full rounded-lg object-cover"
              />
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Las fotografías actuales se conservarán al guardar los cambios.
          </p>
        </div>
      )}

      <div className="space-y-3">
        <h2 className="font-semibold">Tallas, colores y cantidades</h2>

        {variants.map((variant) => (
          <div
            key={variant.id}
            className="flex items-center justify-between gap-3 rounded-lg border border-border p-3"
          >
            <div>
              <p className="font-medium">{variant.color}</p>
              <p className="text-sm text-muted-foreground">
                Talla {variant.size}
              </p>
            </div>

            <input
              type="number"
              min="0"
              step="1"
              value={variant.quantity_available}
              onChange={(event) =>
                changeQuantity(variant.id, event.target.value)
              }
              className="w-24 rounded-lg border border-input bg-background px-3 py-2 text-center"
              aria-label={`Cantidad ${variant.size} ${variant.color}`}
            />
          </div>
        ))}
      </div>

      <ActionFeedbackModal
        message={error || success}
        success={!error && Boolean(success)}
        onClose={closeFeedback}
      />

      <button
        type="submit"
        disabled={pending}
        className="min-h-14 w-full rounded-xl bg-primary px-5 py-4 font-semibold text-primary-foreground disabled:opacity-60"
      >
        {pending ? "Guardando cambios..." : "Guardar cambios"}
      </button>
    </form>
  );
}
