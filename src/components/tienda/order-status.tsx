import {
  BadgeCheck,
  Check,
  CircleX,
  PackageCheck,
  Store,
  Truck,
  Wallet,
} from "lucide-react";
import { statusLabel, type OrderStatus, type TrackedOrder } from "@/lib/orders";

const FLOW = ["por_confirmar_pago", "pagado", "enviado", "entregado"] as const;

type Step = (typeof FLOW)[number];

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

/** Fecha del último cambio a ese estado. */
function dateOf(order: TrackedOrder, status: OrderStatus) {
  const entry = [...order.history]
    .reverse()
    .find((item) => item.status === status);

  return entry ? formatDate(entry.at) : "";
}

function stepIcon(step: Step, pickup: boolean) {
  if (step === "por_confirmar_pago") return Wallet;
  if (step === "pagado") return BadgeCheck;
  if (step === "enviado") return pickup ? Store : Truck;
  return PackageCheck;
}

/** Explica al cliente qué está pasando ahora. */
function stepMessage(step: Step, order: TrackedOrder) {
  const pickup = order.shippingMethod === "recojo";

  switch (step) {
    case "por_confirmar_pago":
      return order.proofsCount > 0
        ? "Estamos revisando tu comprobante."
        : "Falta que subas tu comprobante de pago.";
    case "pagado":
      return "Tu pago fue confirmado. Estamos preparando tu pedido.";
    case "enviado":
      return pickup
        ? "Ya puedes pasar por la tienda a recoger tu pedido."
        : "Tu pedido va en camino.";
    case "entregado":
      return "Tu pedido fue entregado. ¡Gracias por tu compra!";
  }
}

export default function OrderStatusCard({ order }: { order: TrackedOrder }) {
  if (order.status === "cancelado") {
    const cancelledAt = dateOf(order, "cancelado");

    return (
      <section className="rounded-2xl border border-destructive/40 bg-destructive/10 p-5">
        <div className="flex items-start gap-3">
          <CircleX size={28} className="shrink-0 text-destructive" />

          <div>
            <h2 className="text-subtitle">Pedido cancelado</h2>
            {cancelledAt && (
              <p className="text-small text-muted-foreground">{cancelledAt}</p>
            )}
            <p className="mt-2 text-body">
              Si ya pagaste o crees que es un error, escríbenos por WhatsApp.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const status = order.status as Step;
  const current = FLOW.indexOf(status);
  const pickup = order.shippingMethod === "recojo";
  const finished = status === "entregado";
  const CurrentIcon = stepIcon(status, pickup);

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card">
      {/* Estado actual */}
      <div className="p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-subtitle">Estado de tu pedido</h2>
          <span className="shrink-0 text-small text-muted-foreground">
            Paso {current + 1} de {FLOW.length}
          </span>
        </div>

        {/* Barra de avance */}
        <div aria-hidden="true" className="mt-3 flex gap-1.5">
          {FLOW.map((step, index) => (
            <span
              key={step}
              className={`h-1.5 flex-1 rounded-full ${
                index <= current
                  ? finished
                    ? "bg-success"
                    : "bg-primary"
                  : "bg-border"
              }`}
            />
          ))}
        </div>

        <div
          className={`mt-4 flex items-center gap-4 rounded-xl p-4 ${
            finished ? "bg-success/15" : "bg-primary-tint"
          }`}
        >
          <span
            aria-hidden="true"
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${
              finished
                ? "bg-success text-background"
                : "bg-primary text-primary-foreground"
            }`}
          >
            <CurrentIcon size={24} />
          </span>

          <div className="min-w-0">
            <p className="text-base font-bold">
              {statusLabel(status, order.shippingMethod)}
            </p>
            <p className="text-small">{stepMessage(status, order)}</p>
          </div>
        </div>
      </div>

      {/* Recorrido */}
      <ol className="border-t border-border bg-background p-5">
        {FLOW.map((step, index) => {
          const done = index < current || finished;
          const active = index === current && !finished;
          const isLast = index === FLOW.length - 1;
          const date = done || active ? dateOf(order, step) : "";
          const Icon = stepIcon(step, pickup);

          return (
            <li
              key={step}
              aria-current={index === current ? "step" : undefined}
              className="flex gap-4"
            >
              <div className="flex flex-col items-center">
                <span
                  aria-hidden="true"
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                    done
                      ? finished
                        ? "bg-success text-background"
                        : "bg-primary text-primary-foreground"
                      : active
                        ? "border-2 border-primary text-primary"
                        : "border border-border text-muted-foreground"
                  }`}
                >
                  {done ? <Check size={18} /> : <Icon size={18} />}
                </span>

                {!isLast && (
                  <span
                    aria-hidden="true"
                    className={`my-1 min-h-4 w-0.5 flex-1 ${
                      done ? (finished ? "bg-success" : "bg-primary") : "bg-border"
                    }`}
                  />
                )}
              </div>

              <div className={`pt-1.5 ${isLast ? "" : "pb-4"}`}>
                <p
                  className={`text-base ${
                    done || active ? "font-semibold" : "text-muted-foreground"
                  }`}
                >
                  {statusLabel(step, order.shippingMethod)}
                </p>

                {date && (
                  <p className="text-small text-muted-foreground">{date}</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}