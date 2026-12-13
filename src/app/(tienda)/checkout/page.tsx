import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import CheckoutForm from "@/components/tienda/checkout-form";
import { io } from "next/cache";
export const metadata: Metadata = {
  title: "Finalizar pedido",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage() {
  await io();
  const supabase = await createClient();

  const [{ data: zones }, { data: store }] = await Promise.all([
    supabase
      .from("shipping_zones")
      .select("city, cost, store_pickup_available")
      .eq("show_in_store", true)
      .order("city", { ascending: true }),

    supabase
      .from("store_settings")
      .select("address, whatsapp")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  const list = zones ?? [];

  return (
    <CheckoutForm
      cities={list.map((zone) => ({
        city: zone.city,
        cost: Number(zone.cost),
      }))}
      pickupAvailable={list.some((zone) => zone.store_pickup_available)}
      storeAddress={store?.address?.trim() || null}
      whatsapp={store?.whatsapp ?? null}
    />
  );
}