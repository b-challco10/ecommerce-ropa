import "server-only";
import { headers } from "next/headers";
import type { createAdminClient } from "@/lib/supabase/admin";

type Admin = ReturnType<typeof createAdminClient>;

/** IP del visitante. En Cloudflare cambia por el encabezado cf-connecting-ip. */
export async function clientIp() {
  const list = await headers();
  const forwarded = list.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || list.get("x-real-ip") || "unknown";

  return ip.slice(0, 64);
}

/** true = permitido, false = superó el límite, null = no se pudo comprobar. */
export async function rateAllowed(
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