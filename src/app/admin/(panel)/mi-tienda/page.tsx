
import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import StoreSettingsForm from "./store-settings-form";

async function StoreSettingsContent() {
  // Esta página carga información privada de la tienda.
  // Esperamos una petición real antes de consultar Supabase.
  await connection();

  const supabase = await createClient();

  const { data: settings, error: settingsError } = await supabase
    .from("store_settings")
    .select("*")
    .eq("id", 1)
    .single();

  if (settingsError) {
    throw new Error(
      `No se pudo cargar la configuración de la tienda: ${settingsError.message}`
    );
  }

  const { data: shippingZones, error: shippingError } = await supabase
    .from("shipping_zones")
    .select("*")
    .order("city", { ascending: true });

  if (shippingError) {
    throw new Error(
      `No se pudieron cargar las zonas de envío: ${shippingError.message}`
    );
  }

  return (
    <StoreSettingsForm
      initialSettings={settings}
      initialShippingZones={shippingZones ?? []}
    />
  );
}

function StoreSettingsLoading() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
      <div className="h-64 animate-pulse rounded-xl bg-slate-200" />
      <div className="h-48 animate-pulse rounded-xl bg-slate-200" />
    </div>
  );
}

export default function MyStorePage() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Mi tienda</h1>
        <p className="mt-1 text-sm text-slate-500">
          Administra la información, los pagos y los envíos de tu tienda.
        </p>
      </div>

      <Suspense fallback={<StoreSettingsLoading />}>
        <StoreSettingsContent />
      </Suspense>
    </div>
  );
}
