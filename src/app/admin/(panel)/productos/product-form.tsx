"use client";
import ActionFeedbackModal from "@/components/admin/action-feedback-modal";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, ImagePlus, Plus, Trash2, ChevronDown, X } from "lucide-react";
import { createCategory, createProduct } from "./actions";

type Category = {
  id: string;
  name: string;
};

type Variant = {
  size: string;
  color: string;
  quantity: number;
};

export default function ProductForm({
  categories: initialCategories,
}: {
  categories: Category[];
}) {
  const router = useRouter();
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const [categories, setCategories] = useState(initialCategories);
  const [categoryId, setCategoryId] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [showNewCategory, setShowNewCategory] = useState(false);

  const [sizes, setSizes] = useState<string[]>([]);
  const [colors, setColors] = useState<string[]>([]);
  const [sizeInput, setSizeInput] = useState("");
  const [colorInput, setColorInput] = useState("");
  const [quantities, setQuantities] = useState<Record<string, number>>({});

  const [images, setImages] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [showMore, setShowMore] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  function closeFeedback() {
    const wasSuccessful = Boolean(success);

    setError("");
    setSuccess("");

    if (wasSuccessful) {
      router.push("/admin/productos");
      router.refresh();
    }
  }
  function addSize() {
    const value = sizeInput.trim().toUpperCase();

    if (value && !sizes.includes(value)) {
      setSizes((old) => [...old, value]);
    }

    setSizeInput("");
  }

  function addColor() {
    const value = colorInput.trim();

    if (value && !colors.includes(value)) {
      setColors((old) => [...old, value]);
    }

    setColorInput("");
  }

  function removeSize(value: string) {
    setSizes((old) => old.filter((item) => item !== value));
  }

  function removeColor(value: string) {
    setColors((old) => old.filter((item) => item !== value));
  }

  const variants: Variant[] = sizes.flatMap((size) =>
    colors.map((color) => ({
      size,
      color,
      quantity: quantities[`${size}|${color}`] || 0,
    })),
  );

  async function compressImage(file: File): Promise<File> {
    const image = await createImageBitmap(file);

    const maxWidth = 1400;
    const scale = Math.min(1, maxWidth / image.width);

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);

    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("No se pudo procesar una fotografía.");
    }

    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    image.close();

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error("No se pudo comprimir una fotografía."));
        },
        "image/webp",
        0.82,
      );
    });

    return new File([blob], `${crypto.randomUUID()}.webp`, {
      type: "image/webp",
    });
  }

  async function addImages(files: FileList | null) {
    if (!files) return;

    setError("");

    try {
      const selected = Array.from(files);

      if (images.length + selected.length > 8) {
        throw new Error("Puedes agregar un máximo de 8 fotografías.");
      }

      const compressed: File[] = [];

      for (const file of selected) {
        if (!file.type.startsWith("image/")) {
          throw new Error("Selecciona archivos de imagen.");
        }

        compressed.push(await compressImage(file));
      }

      setImages((old) => [...old, ...compressed]);
      setPreviews((old) => [
        ...old,
        ...compressed.map((file) => URL.createObjectURL(file)),
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudieron procesar las fotos.",
      );
    }
  }

  function removeImage(index: number) {
    URL.revokeObjectURL(previews[index]);

    setImages((old) => old.filter((_, i) => i !== index));
    setPreviews((old) => old.filter((_, i) => i !== index));
  }

  function moveImage(index: number, direction: number) {
    const target = index + direction;

    if (target < 0 || target >= images.length) return;

    setImages((old) => {
      const next = [...old];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

    setPreviews((old) => {
      const next = [...old];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function handleCreateCategory() {
    setError("");

    startTransition(async () => {
      const result = await createCategory(newCategory);

      if (!result.success || !result.category) {
        setError(result.error || "No se pudo crear la categoría.");
        return;
      }

      setCategories((old) => [...old, result.category!]);
      setCategoryId(result.category.id);
      setNewCategory("");
      setShowNewCategory(false);
    });
  }

  function handleSubmit(formData: FormData) {
    setError("");
    setSuccess("");

    if (variants.length === 0) {
      setError("Agrega al menos una talla y un color.");
      return;
    }

    if (images.length === 0) {
      setError("Agrega al menos una fotografía.");
      return;
    }

    const hasInvalidQuantity = variants.some(
      (variant) => !Number.isInteger(variant.quantity) || variant.quantity < 0,
    );

    if (hasInvalidQuantity) {
      setError("Revisa las cantidades de las combinaciones.");
      return;
    }

    formData.set("categoryId", categoryId);
    formData.set("variants", JSON.stringify(variants));

    images.forEach((image) => {
      formData.append("images", image);
    });

    startTransition(async () => {
      const result = await createProduct(formData);

      if (!result.success) {
        setError(result.error || "No se pudo guardar el producto.");
        return;
      }

      setSuccess(result.message || "Producto guardado correctamente.");
    });
  }

  return (
    <form action={handleSubmit} className="space-y-6">
      <section className="space-y-3">
        <div>
          <h2 className="font-semibold text-foreground">Fotografías</h2>
          <p className="text-sm text-muted-foreground">
            La primera fotografía será la portada.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-card p-4 text-sm font-medium"
          >
            <Camera size={25} />
            Tomar fotografía
          </button>

          <button
            type="button"
            onClick={() => galleryRef.current?.click()}
            className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-card p-4 text-sm font-medium"
          >
            <ImagePlus size={25} />
            Elegir de galería
          </button>
        </div>

        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          multiple
          className="hidden"
          onChange={(event) => addImages(event.target.files)}
        />

        <input
          ref={galleryRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(event) => addImages(event.target.files)}
        />

        {previews.length > 0 && (
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {previews.map((preview, index) => (
              <div key={preview} className="relative">
                <img
                  src={preview}
                  alt={`Fotografía ${index + 1}`}
                  className="aspect-square w-full rounded-lg border border-border object-cover"
                />

                {index === 0 && (
                  <span className="absolute bottom-1 left-1 rounded bg-black px-2 py-1 text-xs text-white">
                    Portada
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => removeImage(index)}
                  aria-label="Eliminar fotografía"
                  className="absolute right-1 top-1 rounded-full bg-black p-1 text-white"
                >
                  <X size={15} />
                </button>

                <div className="mt-1 flex justify-between">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => moveImage(index, -1)}
                    className="text-xs underline disabled:opacity-30"
                  >
                    Anterior
                  </button>

                  <button
                    type="button"
                    disabled={index === previews.length - 1}
                    onClick={() => moveImage(index, 1)}
                    className="text-xs underline disabled:opacity-30"
                  >
                    Siguiente
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div>
          <label className="mb-2 block text-sm font-medium">
            Nombre del producto
          </label>
          <input
            name="name"
            required
            maxLength={120}
            placeholder="Ej. Polera oversize"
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
            placeholder="75"
            className="w-full rounded-lg border border-input bg-background px-4 py-3"
          />
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="font-semibold">Tallas y colores</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Elige las opciones disponibles. Se crearán todas sus combinaciones.
          </p>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Tallas</label>
          <div className="flex gap-2">
            <input
              value={sizeInput}
              onChange={(event) => setSizeInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addSize();
                }
              }}
              placeholder="Ej. S, M, L o 38"
              className="min-w-0 flex-1 rounded-lg border border-input px-3 py-3"
            />
            <button
              type="button"
              onClick={addSize}
              className="rounded-lg bg-primary px-4 text-primary-foreground"
            >
              <Plus size={20} />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {sizes.map((size) => (
              <span
                key={size}
                className="flex items-center gap-2 rounded-full bg-muted px-3 py-2 text-sm"
              >
                {size}
                <button type="button" onClick={() => removeSize(size)}>
                  <X size={14} />
                </button>
              </span>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Colores</label>
          <div className="flex gap-2">
            <input
              value={colorInput}
              onChange={(event) => setColorInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addColor();
                }
              }}
              placeholder="Ej. Negro, Blanco"
              className="min-w-0 flex-1 rounded-lg border border-input px-3 py-3"
            />
            <button
              type="button"
              onClick={addColor}
              className="rounded-lg bg-primary px-4 text-primary-foreground"
            >
              <Plus size={20} />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {colors.map((color) => (
              <span
                key={color}
                className="flex items-center gap-2 rounded-full bg-muted px-3 py-2 text-sm"
              >
                {color}
                <button type="button" onClick={() => removeColor(color)}>
                  <X size={14} />
                </button>
              </span>
            ))}
          </div>
        </div>

        {variants.length > 0 && (
          <div className="space-y-3 rounded-xl border border-border p-3">
            <h3 className="font-semibold">
              Cantidad por combinación ({variants.length})
            </h3>

            {variants.map((variant) => {
              const key = `${variant.size}|${variant.color}`;

              return (
                <div
                  key={key}
                  className="flex items-center justify-between gap-3 border-b border-border pb-3 last:border-0"
                >
                  <div>
                    <p className="text-sm font-medium">{variant.color}</p>
                    <p className="text-xs text-muted-foreground">
                      Talla {variant.size}
                    </p>
                  </div>

                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={quantities[key] ?? 0}
                    onChange={(event) =>
                      setQuantities((old) => ({
                        ...old,
                        [key]: Math.max(0, Number(event.target.value)),
                      }))
                    }
                    aria-label={`Cantidad ${variant.size} ${variant.color}`}
                    className="w-24 rounded-lg border border-input px-3 py-2 text-center"
                  />
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div>
          <label className="mb-2 block text-sm font-medium">Categoría</label>
          <select
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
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

        <button
          type="button"
          onClick={() => setShowNewCategory((old) => !old)}
          className="flex items-center gap-2 text-sm font-medium text-primary"
        >
          <Plus size={18} />
          Crear una categoría nueva
        </button>

        {showNewCategory && (
          <div className="space-y-2 rounded-lg border border-border p-3">
            <input
              value={newCategory}
              onChange={(event) => setNewCategory(event.target.value)}
              placeholder="Nombre de la categoría"
              className="w-full rounded-lg border border-input px-3 py-3"
            />
            <button
              type="button"
              disabled={pending || !newCategory.trim()}
              onClick={handleCreateCategory}
              className="w-full rounded-lg bg-primary px-4 py-3 font-medium text-primary-foreground disabled:opacity-50"
            >
              Crear categoría
            </button>
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-border">
        <button
          type="button"
          onClick={() => setShowMore((old) => !old)}
          className="flex w-full items-center justify-between p-4 text-left font-semibold"
        >
          Más opciones
          <ChevronDown
            className={`transition-transform ${showMore ? "rotate-180" : ""}`}
          />
        </button>

        {showMore && (
          <div className="space-y-4 border-t border-border p-4">
            <div>
              <label className="mb-2 block text-sm font-medium">
                Descripción
              </label>
              <textarea
                name="description"
                rows={4}
                maxLength={5000}
                placeholder="Describe tu producto..."
                className="w-full rounded-lg border border-input px-3 py-3"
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
                placeholder="Opcional"
                className="w-full rounded-lg border border-input px-3 py-3"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Link de video de TikTok
              </label>
              <input
                name="tiktokVideoUrl"
                type="url"
                placeholder="https://www.tiktok.com/..."
                className="w-full rounded-lg border border-input px-3 py-3"
              />
            </div>
          </div>
        )}
      </section>

      <ActionFeedbackModal
        message={error || success}
        success={!error && Boolean(success)}
        onClose={closeFeedback}
      />

      <button
        type="submit"
        disabled={pending}
        className="min-h-14 w-full rounded-xl bg-primary px-5 py-4 text-base font-semibold text-primary-foreground disabled:opacity-60"
      >
        {pending ? "Guardando producto..." : "Publicar"}
      </button>

      <p className="text-center text-xs text-muted-foreground">
        El producto se guardará inicialmente oculto. Podrás mostrarlo en la
        tienda desde el listado.
      </p>
    </form>
  );
}
