/* Tipos y utilidades compartidas del pedido (seguimiento y pago). */

export const ORDER_CODE_RE = /^PED-[A-Z0-9]{10}$/i;

export const ORDER_STATUSES = [
  "por_confirmar_pago",
  "pagado",
  "enviado",
  "entregado",
  "cancelado",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type ShippingMethod = "envio" | "recojo";

export type TrackedOrder = {
  orderId: string;
  code: string;
  status: OrderStatus;
  buyerName: string;
  shippingMethod: ShippingMethod;
  shippingCity: string | null;
  shippingAddress: string | null;
  subtotal: number;
  discount: number;
  shippingCost: number;
  total: number;
  couponCode: string | null;
  createdAt: string;
  items: {
    productName: string;
    size: string;
    color: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }[];
  history: { status: OrderStatus; at: string }[];
  proofsCount: number;
  payment: {
    qrImageUrl: string | null;
    bankName: string | null;
    accountHolder: string | null;
    accountNumber: string | null;
  } | null;
};

export type TrackResult =
  | { ok: true; order: TrackedOrder }
  | {
      ok: false;
      reason: "invalid" | "not_found" | "rate_limited" | "error";
      error: string;
    };

export function statusLabel(status: OrderStatus, method: ShippingMethod) {
  switch (status) {
    case "por_confirmar_pago":
      return "Por confirmar pago";
    case "pagado":
      return "Pagado";
    case "enviado":
      return method === "recojo" ? "Listo para recoger" : "Enviado";
    case "entregado":
      return "Entregado";
    case "cancelado":
      return "Cancelado";
  }
}

function isStatus(value: unknown): value is OrderStatus {
  return (
    typeof value === "string" &&
    (ORDER_STATUSES as readonly string[]).includes(value)
  );
}

function asNumber(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function asString(value: unknown) {
  return typeof value === "string" ? value : "";
}

function asNullable(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** Convierte la respuesta de la función SQL track_order en un objeto tipado. */
export function parseTrackedOrder(data: unknown): TrackedOrder | null {
  if (!data || typeof data !== "object") return null;

  const row = data as Record<string, unknown>;

  if (
    typeof row.order_id !== "string" ||
    typeof row.code !== "string" ||
    !isStatus(row.status)
  ) {
    return null;
  }

  const items = Array.isArray(row.items)
    ? row.items.map((entry) => {
        const item = (entry ?? {}) as Record<string, unknown>;

        return {
          productName: asString(item.product_name),
          size: asString(item.size),
          color: asString(item.color),
          quantity: asNumber(item.quantity),
          unitPrice: asNumber(item.unit_price),
          lineTotal: asNumber(item.line_total),
        };
      })
    : [];

  const history = Array.isArray(row.history)
    ? row.history.flatMap((entry) => {
        const item = (entry ?? {}) as Record<string, unknown>;

        return isStatus(item.status) && typeof item.at === "string"
          ? [{ status: item.status, at: item.at }]
          : [];
      })
    : [];

  const payment =
    row.payment && typeof row.payment === "object"
      ? (() => {
          const info = row.payment as Record<string, unknown>;

          return {
            qrImageUrl: asNullable(info.qr_image_url),
            bankName: asNullable(info.bank_name),
            accountHolder: asNullable(info.account_holder),
            accountNumber: asNullable(info.account_number),
          };
        })()
      : null;

  return {
    orderId: row.order_id,
    code: row.code,
    status: row.status,
    buyerName: asString(row.buyer_name),
    shippingMethod: row.shipping_method === "recojo" ? "recojo" : "envio",
    shippingCity: asNullable(row.shipping_city),
    shippingAddress: asNullable(row.shipping_address),
    subtotal: asNumber(row.subtotal),
    discount: asNumber(row.discount),
    shippingCost: asNumber(row.shipping_cost),
    total: asNumber(row.total),
    couponCode: asNullable(row.coupon_code),
    createdAt: asString(row.created_at),
    items,
    history,
    proofsCount: asNumber(row.proofs_count),
    payment,
  };
}