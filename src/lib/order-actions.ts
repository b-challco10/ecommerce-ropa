"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp, rateAllowed } from "@/lib/rate-limit";
import {
  ORDER_CODE_RE,
  parseTrackedOrder,
  type TrackResult,
} from "@/lib/orders";

const GENERIC =
  "No pudimos consultar tu pedido. Intenta de nuevo en unos minutos.";

/** Consulta un pedido con su código y el teléfono con el que se hizo. */
export async function trackOrder(
  code: unknown,
  phone: unknown
): Promise<TrackResult> {
  const cleanCode = typeof code === "string" ? code.trim().toUpperCase() : "";
  const cleanPhone = typeof phone === "string" ? phone.trim() : "";
  const digits = cleanPhone.replace(/\D/g, "");

  if (
    !ORDER_CODE_RE.test(cleanCode) ||
    cleanPhone.length > 30 ||
    digits.length < 7 ||
    digits.length > 15
  ) {
    return {
      ok: false,
      reason: "invalid",
      error: "Revisa el código de tu pedido y tu teléfono.",
    };
  }

  const supabase = createAdminClient();
  const ip = await clientIp();

  const byIp = await rateAllowed(supabase, `track:ip:${ip}`, 40, 600);
  const byCode = await rateAllowed(supabase, `track:code:${cleanCode}`, 40, 3600);

  if (byIp === null || byCode === null) {
    return { ok: false, reason: "error", error: GENERIC };
  }

  if (!byIp || !byCode) {
    return {
      ok: false,
      reason: "rate_limited",
      error:
        "Hiciste demasiadas consultas seguidas. Espera unos minutos e intenta de nuevo.",
    };
  }

  const { data, error } = await supabase.rpc("track_order", {
    p_code: cleanCode,
    p_phone: cleanPhone,
  });

  if (error) {
    console.error("track_order", error.code, error.message);
    return { ok: false, reason: "error", error: GENERIC };
  }

  if (!data) {
    return {
      ok: false,
      reason: "not_found",
      error:
        "No encontramos un pedido con esos datos. Revisa el código y el teléfono con el que hiciste el pedido.",
    };
  }

  const order = parseTrackedOrder(data);

  if (!order) return { ok: false, reason: "error", error: GENERIC };

  return { ok: true, order };
}