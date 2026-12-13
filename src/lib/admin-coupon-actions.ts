"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { UUID_RE } from "@/lib/cart";
import {
  couponInputSchema,
  validateCoupon,
  type CouponErrors,
} from "@/lib/admin-coupons";

export type CouponActionResult =
  | { ok: true; message: string }
  | { ok: false; error: string; fieldErrors?: CouponErrors };

const GENERIC = "No pudimos guardar el cupón. Intenta de nuevo.";
const SESSION = "Tu sesión expiró. Vuelve a iniciar sesión.";
const NOT_FOUND = "Este cupón ya no existe. Actualiza la página.";

/**
 * Crea o edita un cupón con la sesión del vendedor. Las políticas de la base de
 * datos (owner_manage_coupons) impiden que cualquier otra persona lo haga.
 */
export async function saveCoupon(input: unknown): Promise<CouponActionResult> {
  const parsed = couponInputSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      error: "Revisa los datos del cupón e intenta de nuevo.",
    };
  }

  const body = parsed.data;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();

  if (!auth.user) return { ok: false, error: SESSION };

  let existing: {
    id: string;
    code: string;
    uses_count: number;
    expires_at: string | null;
  } | null = null;

  if (body.id) {
    const { data, error } = await supabase
      .from("coupons")
      .select("id, code, uses_count, expires_at")
      .eq("id", body.id)
      .maybeSingle();

    if (error) {
      console.error("coupon lookup", error.code, error.message);
      return { ok: false, error: GENERIC };
    }

    if (!data) return { ok: false, error: NOT_FOUND };

    existing = data;
  }

  // Validación definitiva (la del navegador es solo para avisar rápido).
  const check = validateCoupon(body, { usesCount: existing?.uses_count ?? 0 });

  if (!check.ok) {
    return {
      ok: false,
      error: "Revisa los campos marcados.",
      fieldErrors: check.errors,
    };
  }

  const coupon = check.data;
  const fieldErrors: CouponErrors = {};

  // Un cupón que ya se usó conserva su código.
  if (
    existing &&
    existing.uses_count > 0 &&
    existing.code.toUpperCase() !== coupon.code
  ) {
    fieldErrors.code =
      "Este cupón ya se usó en pedidos, no se puede cambiar su código. Créalo de nuevo con otro código si lo necesitas.";
  }

  // No se permite poner un vencimiento que ya pasó (salvo que no se haya tocado).
  if (coupon.expiresAt) {
    const expiresMs = new Date(coupon.expiresAt).getTime();
    const changed =
      !existing?.expires_at ||
      new Date(existing.expires_at).getTime() !== expiresMs;

    if (changed && expiresMs < Date.now()) {
      fieldErrors.expiresOn =
        "Esa fecha ya pasó. Elige una fecha de hoy en adelante.";
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      error: "Revisa los campos marcados.",
      fieldErrors,
    };
  }

  const row = {
    code: coupon.code,
    discount_type: coupon.type,
    discount_value: coupon.value,
    minimum_purchase: coupon.minimumPurchase,
    max_uses: coupon.maxUses,
    starts_at: coupon.startsAt,
    expires_at: coupon.expiresAt,
    show_in_store: coupon.active,
  };

  const result = existing
    ? await supabase.from("coupons").update(row).eq("id", existing.id).select("id")
    : await supabase.from("coupons").insert(row).select("id");

  if (result.error) {
    if (result.error.code === "23505") {
      return {
        ok: false,
        error: "Ya existe un cupón con ese código.",
        fieldErrors: { code: "Ya existe un cupón con ese código. Elige otro." },
      };
    }

    if (result.error.code === "42501") {
      return { ok: false, error: "No tienes permiso para guardar cupones." };
    }

    console.error("save coupon", result.error.code, result.error.message);
    return { ok: false, error: GENERIC };
  }

  if (!result.data || result.data.length === 0) {
    return { ok: false, error: GENERIC };
  }

  revalidatePath("/admin/cupones");

  const done = existing
    ? `Cupón ${coupon.code} actualizado.`
    : `Cupón ${coupon.code} creado.`;

  return {
    ok: true,
    message: coupon.active
      ? done
      : `${done} Está desactivado: actívalo cuando quieras que tus clientes lo usen.`,
  };
}

/** Activa o desactiva un cupón (el interruptor de la lista). */
export async function setCouponActive(
  id: unknown,
  active: unknown
): Promise<CouponActionResult> {
  if (typeof id !== "string" || !UUID_RE.test(id) || typeof active !== "boolean") {
    return { ok: false, error: "Los datos del cambio no son válidos." };
  }

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();

  if (!auth.user) return { ok: false, error: SESSION };

  const { data, error } = await supabase
    .from("coupons")
    .update({ show_in_store: active })
    .eq("id", id)
    .select("id");

  if (error) {
    console.error("coupon toggle", error.code, error.message);
    return {
      ok: false,
      error: "No pudimos cambiar el cupón. Intenta de nuevo.",
    };
  }

  if (!data || data.length === 0) return { ok: false, error: NOT_FOUND };

  revalidatePath("/admin/cupones");

  return {
    ok: true,
    message: active ? "Cupón activado." : "Cupón desactivado.",
  };
}

/** Elimina un cupón que nunca se usó. */
export async function deleteCoupon(id: unknown): Promise<CouponActionResult> {
  if (typeof id !== "string" || !UUID_RE.test(id)) {
    return { ok: false, error: "Los datos del cambio no son válidos." };
  }

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();

  if (!auth.user) return { ok: false, error: SESSION };

  const inUse =
    "Este cupón ya se usó en pedidos, por eso no se puede eliminar. Desactívalo para que nadie más lo use.";

  const { data: existing, error: lookupError } = await supabase
    .from("coupons")
    .select("id, code, uses_count")
    .eq("id", id)
    .maybeSingle();

  if (lookupError) {
    console.error("coupon lookup", lookupError.code, lookupError.message);
    return {
      ok: false,
      error: "No pudimos eliminar el cupón. Intenta de nuevo.",
    };
  }

  if (!existing) return { ok: false, error: NOT_FOUND };
  if (existing.uses_count > 0) return { ok: false, error: inUse };

  const { data, error } = await supabase
    .from("coupons")
    .delete()
    .eq("id", id)
    .select("id");

  if (error) {
    // 23503: el cupón aparece en pedidos anteriores (por ejemplo, ya cancelados).
    if (error.code === "23503") return { ok: false, error: inUse };

    console.error("coupon delete", error.code, error.message);
    return {
      ok: false,
      error: "No pudimos eliminar el cupón. Intenta de nuevo.",
    };
  }

  if (!data || data.length === 0) return { ok: false, error: NOT_FOUND };

  revalidatePath("/admin/cupones");

  return { ok: true, message: `Cupón ${existing.code} eliminado.` };
}