"use server";

import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatPrice } from "@/lib/format";
import {
  placeOrderSchema,
  quoteSchema,
  type PlaceOrderResult,
  type Quote,
  type QuoteResult,
} from "@/lib/checkout";

type Admin = ReturnType<typeof createAdminClient>;

const GENERIC =
  "No pudimos procesar tu pedido. Intenta de nuevo en unos minutos.";
const TOO_MANY =
  "Hiciste demasiados intentos seguidos. Espera unos minutos e intenta de nuevo.";

/** IP del visitante. En Cloudflare cambia por el encabezado cf-connecting-ip. */
async function clientIp() {
  const list = await headers();
  const forwarded = list.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || list.get("x-real-ip") || "unknown";

  return ip.slice(0, 64);
}

/** true = permitido, false = superó el límite, null = no se pudo comprobar. */
async function allowed(
  supabase: Admin,
  key: string,
  max: number,
  windowSeconds: number
) {
  const { data, error } = await supabase.rpc("check_rate_limit", {
    p_key: key,
    p_max: max,
    p_window_seconds: windowSeconds,
  });

  if (error) {
    console.error("check_rate_limit", error.message);
    return null;
  }

  return data === true;
}

/**
 * Los errores que escribimos con "raise exception" (código P0001) ya vienen en
 * español y son seguros de mostrar. Cualquier otro error se oculta.
 */
function friendlyError(error: { code?: string; message: string }) {
  if (error.code === "P0001") return error.message;

  console.error("RPC", error.code, error.message);
  return GENERIC;
}

function toQuote(data: unknown): Quote | null {
  if (!data || typeof data !== "object") return null;

  const row = data as Record<string, unknown>;
  const subtotal = Number(row.subtotal);
  const discount = Number(row.discount);
  const shippingCost = Number(row.shipping_cost);
  const total = Number(row.total);

  if ([subtotal, discount, shippingCost, total].some(Number.isNaN)) {
    return null;
  }

  return {
    subtotal,
    discount,
    shippingCost,
    total,
    couponCode: typeof row.coupon_code === "string" ? row.coupon_code : null,
  };
}

/** Calcula el total (envío y cupón incluidos) sin crear nada. */
export async function quoteCheckout(input: unknown): Promise<QuoteResult> {
  const parsed = quoteSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: "Revisa los datos de tu pedido." };
  }

  const { items, method, city, coupon } = parsed.data;
  const supabase = createAdminClient();
  const ip = await clientIp();

  const byIp = await allowed(supabase, `quote:${ip}`, 60, 60);
  if (byIp === null) return { ok: false, error: GENERIC };
  if (!byIp) {
    return { ok: false, error: "Demasiadas consultas seguidas. Espera un momento." };
  }

  // Los intentos con cupón tienen un límite más estricto (evita adivinar códigos).
  if (coupon) {
    const byCoupon = await allowed(supabase, `coupon:${ip}`, 30, 600);
    if (byCoupon === null) return { ok: false, error: GENERIC };
    if (!byCoupon) return { ok: false, error: TOO_MANY };
  }

  const { data, error } = await supabase.rpc("quote_order", {
    p_items: items.map((item) => ({
      variant_id: item.variantId,
      quantity: item.quantity,
    })),
    p_shipping_method: method,
    p_shipping_city: city || null,
    p_coupon_code: coupon || null,
  });

  if (error) return { ok: false, error: friendlyError(error) };

  const quote = toQuote(data);
  if (!quote) return { ok: false, error: GENERIC };

  return { ok: true, quote };
}

/** Crea el pedido. Solo se ejecuta en el servidor. */
export async function placeOrder(input: unknown): Promise<PlaceOrderResult> {
  const parsed = placeOrderSchema.safeParse(input);

  if (!parsed.success) {
    const issue = parsed.error.issues[0];

    return {
      ok: false,
      error:
        issue?.path[0] === "buyer"
          ? issue.message
          : "Revisa los datos de tu pedido e intenta de nuevo.",
    };
  }

  const { buyer, items, coupon, expectedTotal } = parsed.data;
  const supabase = createAdminClient();
  const ip = await clientIp();
  const phoneTail = buyer.phone.replace(/\D/g, "").slice(-8);

  // Límite de intentos: por IP y por teléfono.
  const byIp = await allowed(supabase, `order:ip:${ip}`, 10, 600);
  const byPhone = await allowed(supabase, `order:phone:${phoneTail}`, 5, 3600);

  if (byIp === null || byPhone === null) return { ok: false, error: GENERIC };
  if (!byIp || !byPhone) return { ok: false, error: TOO_MANY };

  const orderItems = items.map((item) => ({
    variant_id: item.variantId,
    quantity: item.quantity,
  }));
  const city = buyer.method === "envio" ? buyer.city || null : null;

  // El cliente debe pagar exactamente el total que vio.
  const check = await supabase.rpc("quote_order", {
    p_items: orderItems,
    p_shipping_method: buyer.method,
    p_shipping_city: city,
    p_coupon_code: coupon || null,
  });

  if (check.error) return { ok: false, error: friendlyError(check.error) };

  const current = toQuote(check.data);
  if (!current) return { ok: false, error: GENERIC };

  if (Math.abs(current.total - expectedTotal) > 0.009) {
    return {
      ok: false,
      priceChanged: true,
      error: `El total cambió a ${formatPrice(current.total)}. Revisa tu pedido y confirma de nuevo.`,
    };
  }

  const { data, error } = await supabase.rpc("create_order", {
    p_buyer_name: buyer.name,
    p_buyer_phone: buyer.phone,
    p_buyer_email: null,
    p_shipping_method: buyer.method,
    p_shipping_city: city,
    p_shipping_address:
      buyer.method === "envio" ? buyer.address || null : null,
    p_items: orderItems,
    p_coupon_code: coupon || null,
  });

  if (error) return { ok: false, error: friendlyError(error) };

  const order = data as {
    order_id?: string;
    order_code?: string;
    total?: number | string;
  } | null;

  if (!order?.order_id || !order.order_code) {
    return { ok: false, error: GENERIC };
  }

  return {
    ok: true,
    orderId: order.order_id,
    orderCode: order.order_code,
    total: Number(order.total ?? current.total),
  };
}