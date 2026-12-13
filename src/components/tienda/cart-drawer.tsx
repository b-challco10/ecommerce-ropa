"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Minus,
  Plus,
  Shirt,
  ShoppingBag,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import { useCart } from "@/components/tienda/cart-provider";
import { getCartDetails } from "@/lib/cart-actions";
import type { CartLineDetail } from "@/lib/cart";
import { formatPrice } from "@/lib/format";

type Loaded = {
  key: string;
  lines: Record<string, CartLineDetail>;
  error: boolean;
};

const EMPTY: Loaded = { key: "", lines: {}, error: false };

function Thumb({ url }: { url: string | null }) {
  return (
    <div className="relative h-24 w-[72px] shrink-0 overflow-hidden rounded-xl bg-card">
      {url ? (
        <Image
          src={url}
          alt=""
          fill
          unoptimized
          sizes="72px"
          className="object-cover"
        />
      ) : (
        <div className="flex h-full items-center justify-center text-muted-foreground">
          <Shirt size={24} strokeWidth={1.5} />
        </div>
      )}
    </div>
  );
}

export default function CartDrawer() {
  const {
    items,
    count,
    isOpen,
    closeCart,
    setQuantity,
    limitQuantities,
    remove,
  } = useCart();

  const [loaded, setLoaded] = useState<Loaded>(EMPTY);
  const [retry, setRetry] = useState(0);

  const idsKey = useMemo(
    () =>
      items
        .map((item) => item.variantId)
        .sort()
        .join(","),
    [items]
  );

  // Pide al servidor los datos actuales cuando se abre el panel o cambian los productos.
  useEffect(() => {
    if (!isOpen || !idsKey) return;

    let cancelled = false;

    getCartDetails(idsKey.split(","))
      .then((result) => {
        if (cancelled) return;

        const lines: Record<string, CartLineDetail> = {};
        for (const line of result.lines) lines[line.variantId] = line;

        setLoaded({ key: idsKey, lines, error: !result.ok });

        if (result.ok) {
          // Si hay más unidades en el carrito que en stock, se ajusta a lo disponible.
          const limits: Record<string, number> = {};
          for (const line of result.lines) {
            if (line.available > 0) limits[line.variantId] = line.available;
          }
          limitQuantities(limits);
        }
      })
      .catch(() => {
        if (!cancelled) setLoaded({ key: idsKey, lines: {}, error: true });
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, idsKey, retry, limitQuantities]);

  // Escape para cerrar y sin scroll de fondo mientras está abierto.
  useEffect(() => {
    if (!isOpen) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeCart();
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, closeCart]);

  if (!isOpen) return null;

  const stillLoading = idsKey !== "" && loaded.key !== idsKey;

  const rows = items.map((item) => ({
    item,
    detail: loaded.lines[item.variantId],
  }));

  const hasProblems = rows.some(
    ({ detail }) => !stillLoading && (!detail || detail.available <= 0)
  );

  const canContinue =
    items.length > 0 &&
    !stillLoading &&
    !loaded.error &&
    rows.every(({ detail }) => detail && detail.available > 0);

  const subtotal = rows.reduce((total, { item, detail }) => {
    if (!detail || detail.available <= 0) return total;
    return total + detail.unitPrice * Math.min(item.quantity, detail.available);
  }, 0);

  return (
    <div className="fixed inset-0 z-[60]">
      <button
        type="button"
        aria-label="Cerrar carrito"
        onClick={closeCart}
        className="absolute inset-0 animate-in bg-black/50 fade-in duration-200"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Carrito de compras"
        className="absolute inset-y-0 right-0 flex w-[min(100%,440px)] animate-in flex-col bg-background shadow-2xl duration-200 slide-in-from-right"
      >
        {/* Encabezado */}
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <h2 className="text-xl font-bold">
            Tu carrito
            {count > 0 && (
              <span className="ml-2 text-body font-normal text-muted-foreground">
                ({count})
              </span>
            )}
          </h2>

          <button
            type="button"
            onClick={closeCart}
            aria-label="Cerrar carrito"
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-foreground"
          >
            <X size={22} />
          </button>
        </div>

        {items.length === 0 ? (
          /* Carrito vacío */
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
            <ShoppingBag
              size={44}
              strokeWidth={1.5}
              className="text-muted-foreground"
            />

            <div>
              <p className="text-subtitle">Tu carrito está vacío</p>
              <p className="mt-1 text-body text-muted-foreground">
                Agrega prendas para armar tu pedido.
              </p>
            </div>

            <Link
              href="/catalogo"
              onClick={closeCart}
              className="flex h-12 items-center rounded-xl bg-primary px-6 text-button text-primary-foreground"
            >
              Ver catálogo
            </Link>
          </div>
        ) : (
          <>
            {/* Productos */}
            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
              {loaded.error && !stillLoading && (
                <div
                  role="alert"
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 text-small"
                >
                  <span>No pudimos actualizar tu carrito.</span>

                  <button
                    type="button"
                    onClick={() => {
                      setLoaded(EMPTY);
                      setRetry((value) => value + 1);
                    }}
                    className="shrink-0 font-semibold underline underline-offset-4"
                  >
                    Reintentar
                  </button>
                </div>
              )}

              {rows.map(({ item, detail }) => {
                /* Cargando datos */
                if (!detail && stillLoading) {
                  return (
                    <div
                      key={item.variantId}
                      className="flex animate-pulse gap-4"
                      aria-hidden="true"
                    >
                      <div className="h-24 w-[72px] rounded-xl bg-muted" />
                      <div className="flex-1 space-y-2 py-1">
                        <div className="h-4 w-3/4 rounded bg-muted" />
                        <div className="h-4 w-1/2 rounded bg-muted" />
                      </div>
                    </div>
                  );
                }

                /* Producto que ya no existe o se ocultó */
                if (!detail) {
                  return (
                    <div key={item.variantId} className="flex items-center gap-4">
                      <Thumb url={null} />

                      <div className="min-w-0 flex-1">
                        <p className="text-base font-semibold text-muted-foreground">
                          Este producto ya no está disponible
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => remove(item.variantId)}
                        aria-label="Quitar del carrito"
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted"
                      >
                        <Trash2 size={20} />
                      </button>
                    </div>
                  );
                }

                const soldOut = detail.available <= 0;
                const quantity = Math.min(item.quantity, detail.available);

                return (
                  <div key={item.variantId} className="flex gap-4">
                    <Thumb url={detail.imageUrl} />

                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="line-clamp-2 text-base font-semibold leading-snug">
                            {detail.name}
                          </p>
                          <p className="mt-0.5 text-small text-muted-foreground">
                            {detail.color} · Talla {detail.size}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => remove(item.variantId)}
                          aria-label={`Quitar ${detail.name} del carrito`}
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <Trash2 size={19} />
                        </button>
                      </div>

                      {soldOut ? (
                        <p className="mt-auto pt-2 text-small font-semibold text-destructive">
                          Agotado. Quítalo para continuar.
                        </p>
                      ) : (
                        <div className="mt-auto flex items-center justify-between gap-3 pt-2">
                          <div className="flex items-center rounded-xl border border-border">
                            <button
                              type="button"
                              onClick={() =>
                                setQuantity(item.variantId, quantity - 1)
                              }
                              disabled={quantity <= 1}
                              aria-label="Disminuir cantidad"
                              className="flex h-10 w-10 items-center justify-center disabled:opacity-30"
                            >
                              <Minus size={16} />
                            </button>

                            <span className="min-w-8 text-center text-base font-semibold">
                              {quantity}
                            </span>

                            <button
                              type="button"
                              onClick={() =>
                                setQuantity(item.variantId, quantity + 1)
                              }
                              disabled={quantity >= detail.available}
                              aria-label="Aumentar cantidad"
                              className="flex h-10 w-10 items-center justify-center disabled:opacity-30"
                            >
                              <Plus size={16} />
                            </button>
                          </div>

                          <span className="text-lg font-bold">
                            {formatPrice(detail.unitPrice * quantity)}
                          </span>
                        </div>
                      )}

                      {!soldOut && quantity >= detail.available && (
                        <p className="mt-1 text-small text-muted-foreground">
                          Máximo disponible: {detail.available}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Resumen */}
            <div
              className="border-t border-border px-5 pt-4"
              style={{
                paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
              }}
            >
              <div className="flex items-baseline justify-between">
                <span className="text-body text-muted-foreground">Subtotal</span>
                <span className="text-2xl font-bold">
                  {stillLoading ? "…" : formatPrice(subtotal)}
                </span>
              </div>

              <p className="mt-1 text-small text-muted-foreground">
                El envío y los cupones se calculan en el siguiente paso.
              </p>

              {hasProblems && (
                <p className="mt-3 flex items-center gap-2 text-small font-medium text-destructive">
                  <TriangleAlert size={16} className="shrink-0" />
                  Quita los productos no disponibles para continuar.
                </p>
              )}

              {canContinue ? (
                <Link
                  href="/checkout"
                  onClick={closeCart}
                  className="mt-4 flex h-14 w-full items-center justify-center rounded-xl bg-primary text-button text-primary-foreground transition hover:opacity-90"
                >
                  Continuar con el pedido
                </Link>
              ) : (
                <button
                  type="button"
                  disabled
                  className="mt-4 flex h-14 w-full cursor-not-allowed items-center justify-center rounded-xl bg-primary text-button text-primary-foreground opacity-40"
                >
                  Continuar con el pedido
                </button>
              )}

              <button
                type="button"
                onClick={closeCart}
                className="mt-2 flex h-12 w-full items-center justify-center text-base font-medium text-muted-foreground hover:text-foreground"
              >
                Seguir comprando
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}