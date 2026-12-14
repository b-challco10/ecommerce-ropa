"use client";

import {
  useEffect,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type ReactNode,
} from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Check,
  CircleCheck,
  Copy,
  ExternalLink,
  MessageSquareText,
  RefreshCw,
  TriangleAlert,
} from "lucide-react";
import NoticeDialog from "@/components/tienda/notice-dialog";
import ProofUploader from "@/components/tienda/proof-uploader";
import PurchaseCelebration, {
  friendlyName,
} from "@/components/tienda/purchase-celebration";
import { trackOrder } from "@/lib/order-actions";
import {
  phoneFor,
  readOrderAccess,
  saveOrderAccess,
  subscribeOrderAccess,
} from "@/lib/order-access";
import {
  statusLabel,
  type OrderStatus,
  type TrackResult,
  type TrackedOrder,
} from "@/lib/orders";
import { formatPrice } from "@/lib/format";
import { whatsappUrl } from "@/lib/contact";
import OrderStatusCard from "@/components/tienda/order-status";
type Props = {
  code: string;
  storeName: string;
  whatsapp: string | null;
};
/** Máximo de comprobantes por pedido (el mismo límite que el servidor). */
const MAX_PROOFS = 5;

const BADGE: Record<OrderStatus, string> = {
  por_confirmar_pago: "bg-warning text-warning-foreground",
  pagado: "bg-success/15 text-success",
  enviado: "bg-info/15 text-info",
  entregado: "bg-success/15 text-success",
  cancelado: "bg-destructive/15 text-destructive",
};

/* ---------- Utilidades ---------- */

function useHydrated() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
}

function formatDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleString("es-BO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function buildMessage(order: TrackedOrder) {
  const lines = order.items
    .slice(0, 10)
    .map(
      (item) =>
        `• ${item.quantity} x ${item.productName} (${item.color}, talla ${item.size})`
    );

  if (order.items.length > 10) {
    lines.push(`… y ${order.items.length - 10} más`);
  }

  const intro =
    order.status === "por_confirmar_pago"
      ? order.proofsCount > 0
        ? `Hola, hice el pedido ${order.code} y ya subí mi comprobante de pago.`
        : `Hola, hice el pedido ${order.code} y quiero confirmar mi pago.`
      : `Hola, te escribo por mi pedido ${order.code}.`;

  const delivery =
    order.shippingMethod === "recojo"
      ? "Recojo en tienda"
      : `Envío a ${order.shippingCity ?? "mi ciudad"}`;

  return [
    intro,
    "",
    ...lines,
    "",
    `Total: ${formatPrice(order.total)}`,
    `Entrega: ${delivery}`,
    `A nombre de: ${order.buyerName}`,
  ].join("\n");
}

/* ---------- Piezas ---------- */

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl px-4 pb-20 pt-8 sm:px-6 lg:pt-12">
      {children}
    </div>
  );
}

function Skeleton() {
  return (
    <Shell>
      <div className="animate-pulse space-y-4" aria-hidden="true">
        <div className="h-8 w-48 rounded bg-muted" />
        <div className="h-64 rounded-2xl bg-muted" />
        <div className="h-40 rounded-2xl bg-muted" />
      </div>
    </Shell>
  );
}

function StatusBadge({ order }: { order: TrackedOrder }) {
  return (
    <span
      className={`inline-flex h-9 items-center rounded-full px-4 text-small font-semibold ${BADGE[order.status]}`}
    >
      {statusLabel(order.status, order.shippingMethod)}
    </span>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // El navegador no permitió copiar.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={label}
      className="flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-small font-medium hover:bg-muted"
    >
      {copied ? <Check size={16} /> : <Copy size={16} />}
      {copied ? "Copiado" : "Copiar"}
    </button>
  );
}

function PhoneForm({
  title,
  message,
  onSubmit,
}: {
  title: string;
  message?: string | null;
  onSubmit: (phone: string) => void;
}) {
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handle(event: FormEvent) {
    event.preventDefault();

    const digits = phone.replace(/\D/g, "");

    if (digits.length < 7 || digits.length > 15) {
      setError("Escribe el teléfono con el que hiciste el pedido.");
      return;
    }

    setError(null);
    onSubmit(phone.trim());
  }

  return (
    <form
      onSubmit={handle}
      noValidate
      className="rounded-2xl border border-border bg-card p-5"
    >
      <h2 className="text-subtitle">{title}</h2>

      {message && (
        <p
          role="alert"
          className="mt-3 flex items-start gap-2 text-small font-medium text-destructive"
        >
          <TriangleAlert size={16} className="mt-0.5 shrink-0" />
          {message}
        </p>
      )}

      <label
        htmlFor="op-phone"
        className="mb-2 mt-4 block text-small font-semibold"
      >
        Teléfono del pedido
      </label>

      <input
        id="op-phone"
        type="tel"
        inputMode="tel"
        value={phone}
        onChange={(event) =>
          setPhone(event.target.value.replace(/[^\d+\s-]/g, ""))
        }
        autoComplete="tel"
        maxLength={20}
        placeholder="Ej: 71234567"
        aria-invalid={Boolean(error)}
        className={`h-12 w-full rounded-xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring ${
          error ? "border-destructive" : "border-border"
        }`}
      />

      {error && <p className="mt-2 text-small text-destructive">{error}</p>}

      <button
        type="submit"
        className="mt-4 flex h-14 w-full items-center justify-center rounded-xl bg-primary text-button text-primary-foreground hover:opacity-90"
      >
        Ver mi pedido
      </button>
    </form>
  );
}

/** Pago con QR: solo se muestra mientras todavía no hay comprobante. */
function PaymentCard({
  order,
  phone,
  onUploaded,
}: {
  order: TrackedOrder;
  phone: string;
  onUploaded: () => void;
}) {
  const payment = order.payment;
  const hasBank = Boolean(
    payment &&
      (payment.bankName || payment.accountHolder || payment.accountNumber)
  );
  const hasQr = Boolean(payment?.qrImageUrl);

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-subtitle">Paga tu pedido</h2>
      <p className="mt-1 text-body text-muted-foreground">
        Tu pedido está apartado. Paga y sube tu comprobante para confirmarlo.
      </p>

      {/* Monto exacto */}
      <div className="mt-5 flex items-center justify-between gap-3 rounded-xl bg-background p-4">
        <div>
          <p className="text-small text-muted-foreground">
            Monto exacto a pagar
          </p>
          <p className="text-3xl font-bold">{formatPrice(order.total)}</p>
        </div>

        <CopyButton
          value={order.total.toFixed(2)}
          label="Copiar monto a pagar"
        />
      </div>

      {/* QR */}
      {hasQr && payment?.qrImageUrl && (
        <div className="mt-5 flex flex-col items-center gap-3">
          {/* Fondo blanco: el QR debe verse claro también en modo oscuro */}
          <div className="rounded-2xl bg-white p-3">
            <Image
              src={payment.qrImageUrl}
              alt="Código QR para pagar el pedido"
              width={288}
              height={288}
              unoptimized
              className="h-auto w-full max-w-[288px]"
            />
          </div>

          <a
            href={payment.qrImageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-small text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            <ExternalLink size={14} />
            Abrir QR en grande (mantén presionado para guardarlo)
          </a>
        </div>
      )}

      {/* Datos de la cuenta */}
      {hasBank && payment && (
        <dl className="mt-5 space-y-3 border-t border-border pt-5">
          {payment.bankName && (
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-small text-muted-foreground">Banco</dt>
              <dd className="text-base font-semibold">{payment.bankName}</dd>
            </div>
          )}

          {payment.accountHolder && (
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-small text-muted-foreground">Titular</dt>
              <dd className="text-right text-base font-semibold">
                {payment.accountHolder}
              </dd>
            </div>
          )}

          {payment.accountNumber && (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <dt className="text-small text-muted-foreground">
                  Número de cuenta
                </dt>
                <dd className="break-all text-base font-semibold">
                  {payment.accountNumber}
                </dd>
              </div>

              <CopyButton
                value={payment.accountNumber}
                label="Copiar número de cuenta"
              />
            </div>
          )}
        </dl>
      )}

      {!hasQr && !hasBank && (
        <p className="mt-5 rounded-xl bg-background p-4 text-body text-muted-foreground">
          El vendedor te enviará los datos de pago por WhatsApp.
        </p>
      )}

      {/* Comprobante */}
      <div className="mt-6 border-t border-border pt-5">
        <h3 className="text-base font-semibold">Sube tu comprobante</h3>

        <p className="mb-3 mt-1 text-small text-muted-foreground">
          Después de pagar, sube una captura del pago para que el vendedor lo
          confirme.
        </p>

        <ProofUploader
          code={order.code}
          phone={phone}
          onUploaded={onUploaded}
        />
      </div>
    </section>
  );
}

/** Reemplaza al QR cuando el cliente ya subió su comprobante. */
function ProofReceivedCard({
  order,
  phone,
  onUploaded,
}: {
  order: TrackedOrder;
  phone: string;
  onUploaded: () => void;
}) {
  const [showExtra, setShowExtra] = useState(false);

  const name = friendlyName(order.buyerName);
  const plural = order.proofsCount > 1;

  return (
    <section className="rounded-2xl border border-success/40 bg-success/10 p-5">
      <div className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-success/20 text-success"
        >
          <CircleCheck size={28} />
        </span>

        <div className="min-w-0">
          <h2 className="break-words text-subtitle">
            ¡Gracias por tu compra{name ? `, ${name}` : ""}!
          </h2>

          <p className="mt-1 text-body">
            Recibimos {plural ? "tus comprobantes" : "tu comprobante"} y
            estamos verificando tu pago. Cuando el vendedor lo confirme, verás
            el cambio en el estado de tu pedido.
          </p>
        </div>
      </div>

      <div className="mt-4 border-t border-success/30 pt-4">
        {order.proofsCount >= MAX_PROOFS ? (
          <p className="text-small text-muted-foreground">
            Ya enviaste el máximo de comprobantes para este pedido.
          </p>
        ) : showExtra ? (
          <div className="space-y-2">
            <ProofUploader
              code={order.code}
              phone={phone}
              buttonLabel="Subir otra captura"
              onUploaded={() => {
                setShowExtra(false);
                onUploaded();
              }}
            />

            <button
              type="button"
              onClick={() => setShowExtra(false)}
              className="flex h-11 items-center text-small font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              Cancelar
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowExtra(true)}
            className="flex h-11 items-center text-small font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            ¿Te equivocaste de captura? Sube otra
          </button>
        )}
      </div>
    </section>
  );
}
function Summary({ order }: { order: TrackedOrder }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-subtitle">Detalle del pedido</h2>

      <ul className="mt-4 space-y-3">
        {order.items.map((item, index) => (
          <li key={`${item.productName}-${item.size}-${item.color}-${index}`}>
            <div className="flex justify-between gap-3">
              <div className="min-w-0">
                <p className="text-base font-semibold leading-snug">
                  {item.productName}
                </p>
                <p className="text-small text-muted-foreground">
                  {item.color} · Talla {item.size} · x{item.quantity}
                </p>
              </div>

              <span className="shrink-0 text-base font-semibold">
                {formatPrice(item.lineTotal)}
              </span>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-5 space-y-2 border-t border-border pt-5">
        <div className="flex justify-between gap-3">
          <span className="text-body text-muted-foreground">Subtotal</span>
          <span className="text-base font-semibold">
            {formatPrice(order.subtotal)}
          </span>
        </div>

        {order.discount > 0 && (
          <div className="flex justify-between gap-3">
            <span className="text-body text-muted-foreground">
              Descuento{order.couponCode ? ` (${order.couponCode})` : ""}
            </span>
            <span className="text-base font-semibold text-success">
              − {formatPrice(order.discount)}
            </span>
          </div>
        )}

        <div className="flex justify-between gap-3">
          <span className="text-body text-muted-foreground">Envío</span>
          <span className="text-base font-semibold">
            {order.shippingCost === 0
              ? "Gratis"
              : formatPrice(order.shippingCost)}
          </span>
        </div>

        <div className="flex items-baseline justify-between gap-3 pt-2">
          <span className="text-subtitle">Total</span>
          <span className="text-2xl font-bold">{formatPrice(order.total)}</span>
        </div>
      </div>

      <div className="mt-5 border-t border-border pt-5 text-body">
        <p className="text-small font-semibold text-muted-foreground">
          Entrega
        </p>

        {order.shippingMethod === "recojo" ? (
          <p className="mt-1">Recojo en tienda</p>
        ) : (
          <p className="mt-1">
            {order.shippingCity}
            {order.shippingAddress ? ` — ${order.shippingAddress}` : ""}
          </p>
        )}

        <p className="mt-3 text-small font-semibold text-muted-foreground">
          A nombre de
        </p>
        <p className="mt-1">{order.buyerName}</p>
      </div>
    </section>
  );
}

/* ---------- Pantalla del pedido ---------- */

export default function OrderView({ code, storeName, whatsapp }: Props) {
  const hydrated = useHydrated();
  const raw = useSyncExternalStore(
    subscribeOrderAccess,
    readOrderAccess,
    () => ""
  );
  const phone = phoneFor(raw, code);

  const [tick, setTick] = useState(0);
  const key = `${code}|${phone ?? ""}|${tick}`;
  const [loaded, setLoaded] = useState<{
    key: string;
    result: TrackResult | null;
  }>({ key: "", result: null });

  // "first": primer comprobante (celebración). "extra": uno adicional (aviso simple).
  const [celebration, setCelebration] = useState<"first" | "extra" | null>(
    null
  );

  useEffect(() => {
    if (!phone) return;

    let cancelled = false;

    trackOrder(code, phone)
      .then((result) => {
        if (!cancelled) setLoaded({ key, result });
      })
      .catch(() => {
        if (cancelled) return;

        setLoaded({
          key,
          result: {
            ok: false,
            reason: "error",
            error:
              "No pudimos consultar tu pedido. Revisa tu conexión e intenta de nuevo.",
          },
        });
      });

    return () => {
      cancelled = true;
    };
  }, [code, phone, key]);

  function submitPhone(value: string) {
    saveOrderAccess(code, value);
    setTick((current) => current + 1);
  }

  function handleUploaded(first: boolean) {
    setCelebration(first ? "first" : "extra");
    setTick((current) => current + 1);
  }

  function closeCelebration() {
    setCelebration(null);
    // Así se ve arriba la tarjeta de "Gracias por tu compra".
    window.scrollTo({ top: 0 });
  }

  if (!hydrated) return <Skeleton />;

  if (!phone) {
    return (
      <Shell>
        <h1 className="text-title">Tu pedido</h1>
        <p className="mb-6 mt-1 text-body text-muted-foreground">
          Código: <span className="font-semibold">{code}</span>
        </p>

        <PhoneForm
          title="Confirma tu teléfono para ver tu pedido"
          onSubmit={submitPhone}
        />
      </Shell>
    );
  }

  // Mientras se actualiza se sigue mostrando el pedido anterior: no hay
  // parpadeo y el cliente no pierde lo que estaba haciendo.
  const sameOrder = loaded.key.startsWith(`${code}|${phone}|`);
  const refreshing = loaded.key !== key;
  const result = sameOrder ? loaded.result : null;

  if (!result || (!result.ok && refreshing)) return <Skeleton />;

  if (!result.ok) {
    if (result.reason === "not_found" || result.reason === "invalid") {
      return (
        <Shell>
          <h1 className="text-title">Tu pedido</h1>
          <p className="mb-6 mt-1 text-body text-muted-foreground">
            Código: <span className="font-semibold">{code}</span>
          </p>

          <PhoneForm
            title="Prueba con otro teléfono"
            message={result.error}
            onSubmit={submitPhone}
          />
        </Shell>
      );
    }

    return (
      <Shell>
        <div className="flex flex-col items-center gap-4 py-16 text-center">
          <TriangleAlert size={40} className="text-destructive" />
          <p className="max-w-sm text-body">{result.error}</p>

          <button
            type="button"
            onClick={() => setTick((current) => current + 1)}
            className="flex h-12 items-center gap-2 rounded-xl border border-border px-6 text-base font-semibold hover:bg-muted"
          >
            <RefreshCw size={18} />
            Reintentar
          </button>
        </div>
      </Shell>
    );
  }

  const order = result.order;
  const waHref = whatsapp ? whatsappUrl(whatsapp, buildMessage(order)) : null;
  const payable = order.status === "por_confirmar_pago";
  const proofReceived = payable && order.proofsCount > 0;

  // El mensaje de la celebración siempre dice que ya se subió el comprobante,
  // aunque el pedido todavía no se haya recargado.
  const celebrationHref = whatsapp
    ? whatsappUrl(
        whatsapp,
        buildMessage({
          ...order,
          proofsCount: Math.max(order.proofsCount, 1),
        })
      )
    : null;

  const notifyButton = waHref && order.status !== "entregado" && (
    <a
      href={waHref}
      target="_blank"
      rel="noopener noreferrer"
      className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-whatsapp text-button text-whatsapp-foreground transition hover:opacity-90"
    >
      <MessageSquareText size={20} />
      {payable
        ? `Avisar a ${storeName} por WhatsApp`
        : "Escribir por WhatsApp"}
    </a>
  );

  return (
    <Shell>
      {/* Encabezado */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-small text-muted-foreground">Pedido</p>
          <h1 className="text-title tracking-wide">{order.code}</h1>
          <p className="text-small text-muted-foreground">
            {formatDate(order.createdAt)}
          </p>
        </div>

        <StatusBadge order={order} />
      </div>

      <div className="mt-6 space-y-5">
        {payable && (
          <>
            {proofReceived ? (
              <ProofReceivedCard
                order={order}
                phone={phone}
                onUploaded={() => handleUploaded(false)}
              />
            ) : (
              <PaymentCard
                order={order}
                phone={phone}
                onUploaded={() => handleUploaded(true)}
              />
            )}

            {notifyButton}
          </>
        )}

        <OrderStatusCard order={order} />
        <Summary order={order} />

        {!payable && notifyButton}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={() => setTick((current) => current + 1)}
            disabled={refreshing}
            className="flex h-11 items-center gap-2 text-small font-medium text-muted-foreground hover:text-foreground disabled:opacity-60"
          >
            <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
            Actualizar estado
          </button>

          <Link
            href="/catalogo"
            className="text-small font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            Seguir comprando
          </Link>
        </div>
      </div>

      <PurchaseCelebration
        open={celebration === "first"}
        buyerName={order.buyerName}
        code={order.code}
        shippingMethod={order.shippingMethod}
        whatsappHref={celebrationHref}
        onClose={closeCelebration}
      />

      <NoticeDialog
        open={celebration === "extra"}
        variant="success"
        title="Comprobante recibido"
        message="Agregamos tu captura al pedido. El vendedor revisará todos tus comprobantes."
        onClose={() => setCelebration(null)}
      />
    </Shell>
  );
}