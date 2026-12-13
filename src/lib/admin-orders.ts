import type { OrderStatus } from "@/lib/orders";
import { formatPrice } from "@/lib/format";

/** Zona horaria de la tienda (las fechas del servidor vienen en UTC). */
export const STORE_TIME_ZONE = "America/La_Paz";

/** Código de país que se antepone a los teléfonos de 8 dígitos o menos. */
const DEFAULT_COUNTRY_CODE = "591";

export const TARGET_STATUSES = [
  "pagado",
  "enviado",
  "entregado",
  "cancelado",
] as const;

export type TargetStatus = (typeof TARGET_STATUSES)[number];

export type OrderRow = {
  id: string;
  code: string;
  buyer_name: string;
  buyer_phone: string;
  shipping_method: string;
  shipping_city: string | null;
  total: number | string;
  status: OrderStatus;
  created_at: string;
  payment_proofs: { count: number }[] | null;
};

export const STATUS_DOT: Record<OrderStatus, string> = {
  por_confirmar_pago: "bg-warning",
  pagado: "bg-success",
  enviado: "bg-info",
  entregado: "bg-success",
  cancelado: "bg-destructive",
};

export const STATUS_BG: Record<OrderStatus, string> = {
  por_confirmar_pago: "bg-warning/20",
  pagado: "bg-success/15",
  enviado: "bg-info/15",
  entregado: "bg-success/15",
  cancelado: "bg-destructive/15",
};

/** Cantidad de comprobantes de un pedido de la lista. */
export function proofCount(row: OrderRow) {
  return row.payment_proofs?.[0]?.count ?? 0;
}

export function formatDateTime(iso: string, withYear = false) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleString("es-BO", {
    day: "2-digit",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
    hour: "2-digit",
    minute: "2-digit",
    timeZone: STORE_TIME_ZONE,
  });
}

/** Número para WhatsApp: solo dígitos y con código de país. */
export function buyerWhatsappNumber(phone: string) {
  let digits = phone.replace(/\D/g, "");

  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length > 0 && digits.length <= 8) {
    digits = DEFAULT_COUNTRY_CODE + digits;
  }

  return digits;
}

type MessageOrder = {
  code: string;
  buyerName: string;
  status: OrderStatus;
  shippingMethod: string;
  total: number;
  proofsCount: number;
};

/** Mensaje prellenado para el cliente, según el estado del pedido. */
export function buildBuyerMessage(
  order: MessageOrder,
  trackingUrl: string | null
) {
  const name = order.buyerName.trim().split(/\s+/)[0];
  const hello = name ? `Hola ${name}` : "Hola";
  const lines: string[] = [];
  let linkText = "Mira el estado de tu pedido aquí:";

  switch (order.status) {
    case "por_confirmar_pago":
      if (order.proofsCount > 0) {
        lines.push(
          `${hello}, recibimos tu comprobante del pedido ${order.code}. Lo estamos revisando y te confirmamos el pago en breve.`
        );
      } else {
        lines.push(
          `${hello}, te escribo por tu pedido ${order.code} (${formatPrice(order.total)}). Todavía no vemos tu comprobante de pago.`
        );
        linkText = "Cuando pagues, súbelo aquí:";
      }
      break;

    case "pagado":
      lines.push(
        `${hello}, ¡confirmamos el pago de tu pedido ${order.code}! Ya lo estamos preparando.`
      );
      break;

    case "enviado":
      lines.push(
        order.shippingMethod === "recojo"
          ? `${hello}, tu pedido ${order.code} ya está listo para que lo recojas en la tienda.`
          : `${hello}, tu pedido ${order.code} ya fue enviado. ¡Pronto lo tendrás contigo!`
      );
      break;

    case "entregado":
      lines.push(
        `${hello}, gracias por tu compra (pedido ${order.code}). ¡Esperamos que disfrutes tus prendas!`
      );
      break;

    case "cancelado":
      lines.push(
        `${hello}, tu pedido ${order.code} fue cancelado. Si tienes dudas o ya hiciste el pago, escríbenos por aquí.`
      );
      break;
  }

  if (trackingUrl && order.status !== "cancelado" && order.status !== "entregado") {
    lines.push("", `${linkText} ${trackingUrl}`);
  }

  return lines.join("\n");
}