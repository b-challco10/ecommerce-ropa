"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { UUID_RE } from "@/lib/cart";
import { TARGET_STATUSES } from "@/lib/admin-orders";

export type ChangeStatusResult = { ok: true } | { ok: false; error: string };

const GENERIC = "No pudimos cambiar el estado. Intenta de nuevo.";

/**
 * Cambia el estado de un pedido con la sesión del vendedor.
 * La función SQL update_order_status comprueba que sea el dueño, valida el
 * cambio, devuelve el stock al cancelar y guarda el historial.
 */
export async function changeOrderStatus(
  orderId: string,
  status: string,
  note: string | null,
): Promise<ChangeStatusResult> {
  if (
    typeof orderId !== "string" ||
    !UUID_RE.test(orderId) ||
    !(TARGET_STATUSES as readonly string[]).includes(status)
  ) {
    return { ok: false, error: "Los datos del cambio no son válidos." };
  }

  const cleanNote = typeof note === "string" ? note.trim().slice(0, 300) : "";

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();

  if (!auth.user) {
    return {
      ok: false,
      error: "Tu sesión expiró. Vuelve a iniciar sesión.",
    };
  }

  const { error } = await supabase.rpc("update_order_status", {
    p_order_id: orderId,
    p_new_status: status,
    p_note: cleanNote || null,
  });

  if (error) {
    // Los errores que escribimos con "raise exception" ya vienen en español.
    if (error.code === "P0001") return { ok: false, error: error.message };

    console.error("update_order_status", error.code, error.message);
    return { ok: false, error: GENERIC };
  }

  revalidatePath("/admin/pedidos");
  revalidatePath(`/admin/pedidos/${orderId}`);
  revalidatePath("/admin");

  return { ok: true };
}
