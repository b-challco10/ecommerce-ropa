import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import OrderView from "@/components/tienda/order-view";
import { ORDER_CODE_RE } from "@/lib/orders";
import { io } from "next/cache";
export const metadata: Metadata = {
  title: "Tu pedido",
  robots: { index: false, follow: false },
};

export default async function PedidoPage({
  params,
}: {
  params: Promise<{ codigo: string }>;
}) {
  const { codigo } = await params;
  const code = decodeURIComponent(codigo).trim().toUpperCase();

  if (!ORDER_CODE_RE.test(code)) notFound();
await io();
  const supabase = await createClient();

  const { data: store } = await supabase
    .from("store_settings")
    .select("name, whatsapp")
    .eq("id", 1)
    .maybeSingle();

  return (
    <OrderView
      code={code}
      storeName={store?.name || "la tienda"}
      whatsapp={store?.whatsapp ?? null}
    />
  );
}