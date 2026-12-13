"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import {
  Search,
  Plus,
  Package,
  Copy,
  Trash2,
  Pencil,
  Eye,
  EyeOff,
  Minus,
} from "lucide-react";
import {
  duplicateProduct,
  deleteProduct,
  updateProductVisibility,
  updateVariantQuantity,
} from "./actions";
import ActionFeedbackModal from "@/components/admin/action-feedback-modal";
import { useRouter } from "next/navigation";
type Product = {
  id: string;
  name: string;
  price: number;
  sale_price: number | null;
  show_in_store: boolean;
  image_url: string | null;
  variants: {
    id: string;
    size: string;
    color: string;
    quantity_available: number;
  }[];
};

export default function ProductList({
  initialProducts,
}: {
  initialProducts: Product[];
}) {
  const router = useRouter();
  const [products, setProducts] = useState(initialProducts);
  useEffect(() => {
    setProducts(initialProducts);
  }, [initialProducts]);
  const [search, setSearch] = useState("");
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [messageSuccess, setMessageSuccess] = useState(true);

  function showMessage(text: string, success: boolean) {
    setMessage(text);
    setMessageSuccess(success);
  }

  function closeMessage() {
    setMessage("");
  }

  const filteredProducts = useMemo(() => {
    const value = search.trim().toLowerCase();

    if (!value) return products;

    return products.filter((product) =>
      product.name.toLowerCase().includes(value),
    );
  }, [products, search]);

  function refreshProduct(productId: string) {
    window.location.reload();
  }

  function changeVisibility(product: Product) {
    const nextValue = !product.show_in_store;
    setMessage("");

    startTransition(async () => {
      const result = await updateProductVisibility(product.id, nextValue);

      if (!result.success) {
        showMessage(
          result.error || "No se pudo cambiar la visibilidad.",
          false,
        );
        return;
      }

      setProducts((old) =>
        old.map((item) =>
          item.id === product.id ? { ...item, show_in_store: nextValue } : item,
        ),
      );
    });
  }

  function changeQuantity(
    productId: string,
    variantId: string,
    current: number,
    amount: number,
  ) {
    const next = Math.max(0, current + amount);
    setMessage("");

    startTransition(async () => {
      const result = await updateVariantQuantity(variantId, next);

      if (!result.success) {
        showMessage(result.error || "No se pudo cambiar la cantidad.", false);
        return;
      }

      setProducts((old) =>
        old.map((product) =>
          product.id === productId
            ? {
                ...product,
                variants: product.variants.map((variant) =>
                  variant.id === variantId
                    ? { ...variant, quantity_available: next }
                    : variant,
                ),
              }
            : product,
        ),
      );
    });
  }

  function duplicate(product: Product) {
    if (!confirm(`¿Deseas duplicar "${product.name}"?`)) return;

    setMessage("");

    startTransition(async () => {
      const result = await duplicateProduct(product.id);

      if (!result.success) {
        showMessage(result.error || "No se pudo duplicar.", false);
        return;
      }

      showMessage(result.message || "Producto duplicado correctamente.", true);

      router.refresh();
    });
  }

  function remove(product: Product) {
    if (
      !confirm(
        `¿Eliminar "${product.name}"? Si ya aparece en pedidos, esos pedidos conservarán sus datos históricos.`,
      )
    ) {
      return;
    }

    setMessage("");

    startTransition(async () => {
      const result = await deleteProduct(product.id);

      if (!result.success) {
        showMessage(result.error || "No se pudo eliminar.", false);
        return;
      }

      setProducts((old) => old.filter((item) => item.id !== product.id));
      showMessage("Producto eliminado correctamente.", true);
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Productos</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Administra las prendas y sus cantidades.
          </p>
        </div>

        <Link
          href="/admin/productos/nuevo"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 font-semibold text-primary-foreground"
        >
          <Plus size={19} />
          Nuevo producto
        </Link>
      </div>

      <div className="relative">
        <Search
          size={19}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
        />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar producto por nombre..."
          className="min-h-12 w-full rounded-xl border border-input bg-background pl-10 pr-4"
        />
      </div>

      <ActionFeedbackModal
        message={message}
        success={messageSuccess}
        onClose={closeMessage}
      />

      {filteredProducts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center">
          <Package className="mx-auto mb-3 text-muted-foreground" size={32} />
          <p className="font-medium">
            {search
              ? "No encontramos ese producto."
              : "Todavía no hay productos."}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {search
              ? "Prueba con otro nombre."
              : "Agrega tu primera prenda para comenzar."}
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredProducts.map((product) => {
            const total = product.variants.reduce(
              (sum, variant) => sum + variant.quantity_available,
              0,
            );

            const soldOut = total === 0;

            return (
              <article
                key={product.id}
                className="rounded-xl border border-border bg-card p-4"
              >
                <div className="flex gap-3">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-muted">
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <Package className="text-muted-foreground" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-semibold">{product.name}</h2>

                    <p className="mt-1 font-semibold">
                      {product.sale_price !== null &&
                      Number(product.sale_price) > 0 &&
                      Number(product.sale_price) < Number(product.price) ? (
                        <>
                          Bs {Number(product.sale_price).toFixed(2)}
                          <span className="ml-2 text-sm text-muted-foreground line-through">
                            Bs {Number(product.price).toFixed(2)}
                          </span>
                        </>
                      ) : (
                        <>Bs {Number(product.price).toFixed(2)}</>
                      )}
                    </p>

                    <div className="mt-2 flex flex-wrap gap-2">
                      {soldOut ? (
                        <span className="rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-medium text-destructive">
                          Agotado
                        </span>
                      ) : (
                        <span className="rounded-full bg-muted px-2.5 py-1 text-xs">
                          {total} unidades
                        </span>
                      )}

                      <span className="rounded-full bg-muted px-2.5 py-1 text-xs">
                        {product.show_in_store ? "Visible en tienda" : "Oculto"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => changeVisibility(product)}
                    className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border px-3 text-sm font-medium"
                  >
                    {product.show_in_store ? (
                      <>
                        <EyeOff size={17} /> Ocultar
                      </>
                    ) : (
                      <>
                        <Eye size={17} /> Mostrar en tienda
                      </>
                    )}
                  </button>

                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/admin/productos/${product.id}/editar`}
                      aria-label={`Editar ${product.name}`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-border"
                    >
                      <Pencil size={17} />
                    </Link>

                    <button
                      type="button"
                      onClick={() => duplicate(product)}
                      aria-label={`Duplicar ${product.name}`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-border"
                    >
                      <Copy size={17} />
                    </button>

                    <button
                      type="button"
                      onClick={() => remove(product)}
                      aria-label={`Eliminar ${product.name}`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-border text-destructive"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>

                {product.variants.length > 0 && (
                  <details className="mt-3 border-t border-border pt-3">
                    <summary className="cursor-pointer py-2 text-sm font-medium">
                      Ajustar cantidades por talla y color
                    </summary>

                    <div className="mt-2 space-y-3">
                      {product.variants.map((variant) => (
                        <div
                          key={variant.id}
                          className="flex items-center justify-between gap-3"
                        >
                          <div>
                            <p className="text-sm font-medium">
                              {variant.color}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Talla {variant.size}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={
                                pending || variant.quantity_available === 0
                              }
                              onClick={() =>
                                changeQuantity(
                                  product.id,
                                  variant.id,
                                  variant.quantity_available,
                                  -1,
                                )
                              }
                              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border disabled:opacity-40"
                            >
                              <Minus size={16} />
                            </button>

                            <span className="w-8 text-center text-sm font-semibold tabular-nums">
                              {variant.quantity_available}
                            </span>

                            <button
                              type="button"
                              disabled={pending}
                              onClick={() =>
                                changeQuantity(
                                  product.id,
                                  variant.id,
                                  variant.quantity_available,
                                  1,
                                )
                              }
                              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border"
                            >
                              <Plus size={16} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
