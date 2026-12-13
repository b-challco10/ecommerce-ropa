"use client";
import NoticeDialog from "@/components/tienda/notice-dialog";
import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type ReactNode,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
  LoaderCircle,
  MessageSquareText,
  Shirt,
  ShoppingBag,
  Store,
  Ticket,
  TriangleAlert,
  Truck,
} from "lucide-react";
import { useCart } from "@/components/tienda/cart-provider";
import { getCartDetails } from "@/lib/cart-actions";
import type { CartLineDetail } from "@/lib/cart";
import { placeOrder, quoteCheckout } from "@/lib/checkout-actions";
import {
  LAST_ORDER_KEY,
  buyerSchema,
  type DeliveryMethod,
  type Quote,
} from "@/lib/checkout";
import { formatPrice } from "@/lib/format";
import { whatsappUrl } from "@/lib/contact";

type Props = {
  cities: { city: string; cost: number }[];
  pickupAvailable: boolean;
  storeAddress: string | null;
  whatsapp: string | null;
};

type FieldKey = "name" | "phone" | "city" | "address";
type FieldErrors = Partial<Record<FieldKey, string>>;

type QuoteState = { key: string; quote: Quote | null; error: string | null };
type DetailsState = {
  key: string;
  lines: Record<string, CartLineDetail>;
};

/* ---------- Utilidades ---------- */

/** false en el servidor y en la primera carga; true cuando ya hay navegador. */
function useHydrated() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

const inputClass = (invalid: boolean) =>
  `h-12 w-full rounded-xl border bg-background px-4 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring ${
    invalid ? "border-destructive" : "border-border"
  }`;

function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-small font-semibold">
        {label}
      </label>

      {children}

      {error ? (
        <p id={`${id}-error`} className="mt-2 text-small text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-2 text-small text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

function MethodOption({
  checked,
  onSelect,
  icon,
  title,
  description,
}: {
  checked: boolean;
  onSelect: () => void;
  icon: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <label className="block cursor-pointer">
      <input
        type="radio"
        name="delivery"
        checked={checked}
        onChange={onSelect}
        className="peer sr-only"
      />

      <span className="flex items-start gap-3 rounded-xl border border-border bg-background p-4 transition peer-checked:border-primary peer-checked:ring-1 peer-checked:ring-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
        <span className="mt-0.5 text-muted-foreground">{icon}</span>

        <span className="min-w-0">
          <span className="block text-base font-semibold">{title}</span>
          <span className="block text-small text-muted-foreground">
            {description}
          </span>
        </span>
      </span>
    </label>
  );
}

function Row({
  label,
  children,
  tone = "default",
}: {
  label: string;
  children: ReactNode;
  tone?: "default" | "success";
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-body text-muted-foreground">{label}</span>
      <span
        className={`text-base font-semibold ${
          tone === "success" ? "text-success" : "text-foreground"
        }`}
      >
        {children}
      </span>
    </div>
  );
}

function CheckoutSkeleton() {
  return (
    <div className="mx-auto max-w-6xl animate-pulse px-4 py-8 sm:px-6">
      <div className="h-8 w-56 rounded bg-muted" />
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="h-96 rounded-2xl bg-muted" />
        <div className="h-96 rounded-2xl bg-muted" />
      </div>
    </div>
  );
}

/* ---------- Formulario ---------- */

export default function CheckoutForm({
  cities,
  pickupAvailable,
  storeAddress,
  whatsapp,
}: Props) {
  const router = useRouter();
  const hydrated = useHydrated();
  const { items, clear, openCart } = useCart();

  const canShip = cities.length > 0;
  const hasDelivery = canShip || pickupAvailable;

  const [method, setMethod] = useState<DeliveryMethod>(
    canShip ? "envio" : "recojo",
  );
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");

  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState<{
    title: string;
    message: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [placed, setPlaced] = useState(false);

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  /* ----- Datos de los productos (nombre, foto, precio) ----- */

  const idsKey = useMemo(
    () =>
      items
        .map((item) => item.variantId)
        .sort()
        .join(","),
    [items],
  );

  const [details, setDetails] = useState<DetailsState>({ key: "", lines: {} });

  useEffect(() => {
    if (!hydrated || !idsKey) return;

    let cancelled = false;

    getCartDetails(idsKey.split(","))
      .then((result) => {
        if (cancelled) return;

        const lines: Record<string, CartLineDetail> = {};
        for (const line of result.lines) lines[line.variantId] = line;

        setDetails({ key: idsKey, lines });
      })
      .catch(() => {
        if (!cancelled) setDetails({ key: idsKey, lines: {} });
      });

    return () => {
      cancelled = true;
    };
  }, [hydrated, idsKey]);

  const detailsLoading = idsKey !== "" && details.key !== idsKey;

  /* ----- Total calculado en el servidor ----- */

  const quoteMethod: DeliveryMethod | null =
    method === "recojo" ? "recojo" : city ? "envio" : null;
  const quoteCity = quoteMethod === "envio" ? city : null;

  const quoteKey = JSON.stringify([
    items,
    quoteMethod,
    quoteCity,
    appliedCoupon,
    refreshTick,
  ]);

  const [quoteState, setQuoteState] = useState<QuoteState>({
    key: "",
    quote: null,
    error: null,
  });

  useEffect(() => {
    if (!hydrated || items.length === 0) return;

    let cancelled = false;

    quoteCheckout({
      items,
      method: quoteMethod,
      city: quoteCity,
      coupon: appliedCoupon,
    })
      .then((result) => {
        if (cancelled) return;

        setQuoteState(
          result.ok
            ? { key: quoteKey, quote: result.quote, error: null }
            : { key: quoteKey, quote: null, error: result.error },
        );
      })
      .catch(() => {
        if (cancelled) return;

        setQuoteState({
          key: quoteKey,
          quote: null,
          error:
            "No pudimos calcular tu total. Revisa tu conexión e intenta de nuevo.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [hydrated, items, quoteMethod, quoteCity, appliedCoupon, quoteKey]);

  const quoting = items.length > 0 && quoteState.key !== quoteKey;
  const quote = quoteState.quote;
  const quoteError = quoteState.key === quoteKey ? quoteState.error : null;

  const rows = items.map((item) => ({
    item,
    detail: details.lines[item.variantId],
  }));

  const detailsSubtotal = rows.reduce(
    (total, { item, detail }) =>
      detail ? total + detail.unitPrice * item.quantity : total,
    0,
  );

  const selectedZone = cities.find((zone) => zone.city === city);

  /* ----- Cupón ----- */

  async function applyCoupon() {
    const code = couponInput.trim().toUpperCase();
    if (!code || couponBusy) return;

    setCouponBusy(true);
    setCouponError(null);

    try {
      const result = await quoteCheckout({
        items,
        method: quoteMethod,
        city: quoteCity,
        coupon: code,
      });

      if (result.ok) {
        setAppliedCoupon(result.quote.couponCode ?? code);
        setCouponInput("");
      } else {
        setCouponError(result.error);
      }
    } catch {
      setCouponError("No pudimos validar el cupón. Intenta de nuevo.");
    } finally {
      setCouponBusy(false);
    }
  }

  function removeCoupon() {
    setAppliedCoupon(null);
    setCouponError(null);
  }

  /* ----- Confirmar el pedido ----- */

  async function onSubmit(event: FormEvent) {
    event.preventDefault();

    if (submitting || !quote || quoting || quoteError) return;
    const parsed = buyerSchema.safeParse({
      name,
      phone,
      method,
      city,
      address,
    });

    if (!parsed.success) {
      const fieldErrors: FieldErrors = {};

      for (const issue of parsed.error.issues) {
        const key = issue.path[0];

        if (
          (key === "name" ||
            key === "phone" ||
            key === "city" ||
            key === "address") &&
          !fieldErrors[key]
        ) {
          fieldErrors[key] = issue.message;
        }
      }

      setErrors(fieldErrors);

      const first = (["name", "phone", "city", "address"] as const).find(
        (key) => fieldErrors[key],
      );
      if (first) document.getElementById(`co-${first}`)?.focus();

      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const result = await placeOrder({
        buyer: parsed.data,
        items,
        coupon: appliedCoupon,
        expectedTotal: quote.total,
      });

      if (!result.ok) {
        setNotice({
          title: result.priceChanged
            ? "El total cambió"
            : "No pudimos crear tu pedido",
          message: result.error,
        });
        setSubmitting(false);

        // Cambió algún precio: se vuelve a calcular el total.
        if (result.priceChanged) setRefreshTick((tick) => tick + 1);
        return;
      }

      try {
        window.sessionStorage.setItem(
          LAST_ORDER_KEY,
          JSON.stringify({ code: result.orderCode, phone: parsed.data.phone }),
        );
      } catch {
        // Sin almacenamiento: la pantalla siguiente pedirá el teléfono.
      }

      setPlaced(true);
      clear();
      router.push(`/pedido/${encodeURIComponent(result.orderCode)}`);
    } catch {
      setNotice({
        title: "Sin conexión",
        message:
          "No pudimos crear tu pedido. Revisa tu internet e intenta de nuevo.",
      });
      setSubmitting(false);
    }
  }

  /* ---------- Pantallas especiales ---------- */

  if (!hydrated) return <CheckoutSkeleton />;

  if (placed) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-24 text-center">
        <LoaderCircle size={36} className="animate-spin text-primary" />
        <p className="text-subtitle">Pedido creado</p>
        <p className="text-body text-muted-foreground">
          Te llevamos a la pantalla de pago…
        </p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-24 text-center">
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
          className="flex h-12 items-center rounded-xl bg-primary px-6 text-button text-primary-foreground"
        >
          Ver catálogo
        </Link>
      </div>
    );
  }

  const canSubmit =
    hasDelivery && Boolean(quote) && !quoting && !quoteError && !submitting;

  const shippingLabel =
    method === "recojo"
      ? "Gratis"
      : !city
        ? "Elige tu ciudad"
        : quote
          ? quote.shippingCost === 0
            ? "Gratis"
            : formatPrice(quote.shippingCost)
          : "…";

  /* ---------- Pantalla principal ---------- */

  return (
    <div className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:pb-16 lg:pt-10">
      <Link
        href="/catalogo"
        className="inline-flex items-center gap-2 text-small text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft size={16} />
        Seguir comprando
      </Link>

      <h1 className="mt-3 text-title">Finalizar pedido</h1>

      <form
        onSubmit={onSubmit}
        noValidate
        className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-12"
      >
        {/* ===== Datos y entrega ===== */}
        <div className="space-y-8">
          <section>
            <h2 className="mb-4 text-subtitle">1. Tus datos</h2>

            <div className="space-y-4">
              <Field id="co-name" label="Nombre completo" error={errors.name}>
                <input
                  id="co-name"
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                  maxLength={100}
                  placeholder="Ej: María Fernández"
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? "co-name-error" : undefined}
                  className={inputClass(Boolean(errors.name))}
                />
              </Field>

              <Field
                id="co-phone"
                label="Teléfono o WhatsApp"
                error={errors.phone}
                hint="Lo usamos para coordinar tu pedido y para que lo consultes después."
              >
                <input
                  id="co-phone"
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(event) =>
                    setPhone(event.target.value.replace(/[^\d+\s-]/g, ""))
                  }
                  autoComplete="tel"
                  maxLength={20}
                  placeholder="Ej: 71234567"
                  aria-invalid={Boolean(errors.phone)}
                  aria-describedby={errors.phone ? "co-phone-error" : undefined}
                  className={inputClass(Boolean(errors.phone))}
                />
              </Field>
            </div>
          </section>

          <section>
            <h2 className="mb-4 text-subtitle">2. Entrega</h2>

            {!hasDelivery ? (
              <p className="rounded-xl border border-border bg-card p-4 text-body text-muted-foreground">
                La tienda aún no tiene opciones de entrega configuradas.
                Escríbenos por WhatsApp para coordinar tu pedido.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="space-y-3">
                  {canShip && (
                    <MethodOption
                      checked={method === "envio"}
                      onSelect={() => setMethod("envio")}
                      icon={<Truck size={22} />}
                      title="Envío a domicilio"
                      description="Te lo llevamos a la dirección que indiques."
                    />
                  )}

                  {pickupAvailable && (
                    <MethodOption
                      checked={method === "recojo"}
                      onSelect={() => setMethod("recojo")}
                      icon={<Store size={22} />}
                      title="Recojo en tienda"
                      description={
                        storeAddress
                          ? `Gratis. Recoges en: ${storeAddress}`
                          : "Gratis. Coordinamos el recojo contigo."
                      }
                    />
                  )}
                </div>

                {method === "envio" && canShip && (
                  <div className="space-y-4">
                    <Field id="co-city" label="Ciudad" error={errors.city}>
                      <div className="relative">
                        <select
                          id="co-city"
                          value={city}
                          onChange={(event) => setCity(event.target.value)}
                          aria-invalid={Boolean(errors.city)}
                          aria-describedby={
                            errors.city ? "co-city-error" : undefined
                          }
                          className={`${inputClass(Boolean(errors.city))} appearance-none pr-10`}
                        >
                          <option value="">Elige tu ciudad</option>

                          {cities.map((zone) => (
                            <option key={zone.city} value={zone.city}>
                              {zone.city} —{" "}
                              {zone.cost === 0
                                ? "Envío gratis"
                                : formatPrice(zone.cost)}
                            </option>
                          ))}
                        </select>

                        <ChevronDown
                          size={18}
                          className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground"
                        />
                      </div>
                    </Field>

                    <Field
                      id="co-address"
                      label="Dirección de entrega"
                      error={errors.address}
                      hint="Calle, número, zona y alguna referencia."
                    >
                      <textarea
                        id="co-address"
                        value={address}
                        onChange={(event) => setAddress(event.target.value)}
                        autoComplete="street-address"
                        rows={3}
                        maxLength={300}
                        placeholder="Ej: Av. Arce 2345, zona Sopocachi, edificio azul"
                        aria-invalid={Boolean(errors.address)}
                        aria-describedby={
                          errors.address ? "co-address-error" : undefined
                        }
                        className={`${inputClass(Boolean(errors.address))} h-auto resize-none py-3`}
                      />
                    </Field>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        {/* ===== Resumen ===== */}
        <aside className="rounded-2xl border border-border bg-card p-5 lg:sticky lg:top-28">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-subtitle">Resumen</h2>

            <button
              type="button"
              onClick={openCart}
              className="text-small text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              Editar carrito
            </button>
          </div>

          {/* Productos */}
          <ul className="mt-4 space-y-4">
            {detailsLoading
              ? items.map((item) => (
                  <li
                    key={item.variantId}
                    className="flex animate-pulse gap-3"
                    aria-hidden="true"
                  >
                    <div className="h-[72px] w-14 rounded-lg bg-muted" />
                    <div className="flex-1 space-y-2 py-1">
                      <div className="h-4 w-3/4 rounded bg-muted" />
                      <div className="h-4 w-1/2 rounded bg-muted" />
                    </div>
                  </li>
                ))
              : rows.map(({ item, detail }) =>
                  detail ? (
                    <li key={item.variantId} className="flex gap-3">
                      <div className="relative h-[72px] w-14 shrink-0 overflow-hidden rounded-lg bg-background">
                        {detail.imageUrl ? (
                          <Image
                            src={detail.imageUrl}
                            alt=""
                            fill
                            unoptimized
                            sizes="56px"
                            className="object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-muted-foreground">
                            <Shirt size={20} strokeWidth={1.5} />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-base font-semibold leading-snug">
                          {detail.name}
                        </p>
                        <p className="text-small text-muted-foreground">
                          {detail.color} · Talla {detail.size} · x
                          {item.quantity}
                        </p>
                      </div>

                      <span className="shrink-0 text-base font-semibold">
                        {formatPrice(detail.unitPrice * item.quantity)}
                      </span>
                    </li>
                  ) : (
                    <li
                      key={item.variantId}
                      className="text-small font-medium text-destructive"
                    >
                      Un producto ya no está disponible. Quítalo desde “Editar
                      carrito”.
                    </li>
                  ),
                )}
          </ul>

          {/* Cupón */}
          <div className="mt-5 border-t border-border pt-5">
            {appliedCoupon ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-primary bg-primary-tint px-4 py-3">
                <span className="flex min-w-0 items-center gap-2 text-small font-semibold text-primary">
                  <Ticket size={18} className="shrink-0" />
                  <span className="truncate">{appliedCoupon}</span>
                </span>

                <button
                  type="button"
                  onClick={removeCoupon}
                  className="shrink-0 text-small font-medium underline underline-offset-4"
                >
                  Quitar
                </button>
              </div>
            ) : (
              <div>
                <label htmlFor="co-coupon" className="sr-only">
                  Código de cupón
                </label>

                <div className="flex gap-2">
                  <input
                    id="co-coupon"
                    type="text"
                    value={couponInput}
                    onChange={(event) => {
                      setCouponInput(event.target.value.toUpperCase());
                      setCouponError(null);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        applyCoupon();
                      }
                    }}
                    maxLength={40}
                    autoComplete="off"
                    autoCapitalize="characters"
                    placeholder="Código de cupón"
                    className={inputClass(Boolean(couponError))}
                  />

                  <button
                    type="button"
                    onClick={applyCoupon}
                    disabled={!couponInput.trim() || couponBusy}
                    className="flex h-12 min-w-24 items-center justify-center rounded-xl border border-border bg-background px-4 text-base font-semibold hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {couponBusy ? (
                      <LoaderCircle size={20} className="animate-spin" />
                    ) : (
                      "Aplicar"
                    )}
                  </button>
                </div>

                {couponError && (
                  <p role="alert" className="mt-2 text-small text-destructive">
                    {couponError}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Totales */}
          <div
            className={`mt-5 space-y-2 border-t border-border pt-5 transition-opacity ${
              quoting ? "opacity-60" : ""
            }`}
          >
            <Row label="Subtotal">
              {formatPrice(quote?.subtotal ?? detailsSubtotal)}
            </Row>

            {quote && quote.discount > 0 && (
              <Row label="Descuento" tone="success">
                − {formatPrice(quote.discount)}
              </Row>
            )}

            <Row label="Envío">{shippingLabel}</Row>

            <div className="flex items-baseline justify-between gap-3 pt-2">
              <span className="text-subtitle">Total</span>
              <span className="text-2xl font-bold">
                {quote ? formatPrice(quote.total) : "…"}
              </span>
            </div>

            {method === "envio" && !city && selectedZone === undefined && (
              <p className="text-small text-muted-foreground">
                El costo de envío se suma al elegir tu ciudad.
              </p>
            )}
          </div>

          {/* Avisos */}
          {quoteError && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-destructive p-3 text-small font-medium text-destructive"
            >
              <TriangleAlert size={18} className="mt-0.5 shrink-0" />

              <span>
                {quoteError}{" "}
                <button
                  type="button"
                  onClick={openCart}
                  className="underline underline-offset-4"
                >
                  Editar carrito
                </button>
              </span>
            </div>
          )}

          <button
            type="submit"
            disabled={!canSubmit}
            className="mt-5 flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-primary text-button text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitting ? (
              <>
                <LoaderCircle size={20} className="animate-spin" />
                Creando tu pedido…
              </>
            ) : (
              `Confirmar pedido${quote ? ` — ${formatPrice(quote.total)}` : ""}`
            )}
          </button>

          <p className="mt-3 text-center text-small text-muted-foreground">
            Pagas con QR en el siguiente paso. Tu pedido queda apartado.
          </p>

          {whatsapp && (
            <a
              href={whatsappUrl(
                whatsapp,
                "Hola, tengo una consulta sobre mi pedido.",
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 flex items-center justify-center gap-2 text-small text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              <MessageSquareText size={16} />
              ¿Dudas? Escríbenos por WhatsApp
            </a>
          )}
        </aside>
        <NoticeDialog
          open={notice !== null}
          variant="error"
          title={notice?.title ?? ""}
          message={notice?.message ?? ""}
          onClose={() => setNotice(null)}
        />
      </form>
    </div>
  );
}
