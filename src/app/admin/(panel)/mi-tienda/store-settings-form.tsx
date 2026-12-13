"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Store,
  CreditCard,
  Truck,
  MapPin,
  Plus,
  Trash2,
  Save,
  Palette,
  Camera,
  MessageCircle,
  Music2,
  CheckCircle2,
  AlertCircle,
  X,
} from "lucide-react";

import {
  saveStoreSettings,
  saveShippingZone,
  deleteShippingZone,
} from "./actions";

type StoreSettings = {
  id: number;
  name: string;
  logo_url: string | null;
  whatsapp: string | null;
  tiktok: string | null;
  instagram: string | null;
  address: string | null;
  qr_image_url: string | null;
  bank_name: string | null;
  account_holder: string | null;
  account_number: string | null;
};

type ShippingZone = {
  id: string;
  city: string;
  cost: number;
  store_pickup_available: boolean;
  show_in_store: boolean;
};

type Props = {
  initialSettings: StoreSettings;
  initialShippingZones: ShippingZone[];
};

const inputClass =
  "mt-1 w-full rounded-lg border border-[#DFEAF3] bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#087FE5] focus:ring-2 focus:ring-[#087FE5]/15";

const labelClass = "text-sm font-medium text-slate-700";

const sectionClass =
  "space-y-5 rounded-xl border border-[#DFEAF3] bg-white p-5 shadow-sm sm:p-6";

export default function StoreSettingsForm({
  initialSettings,
  initialShippingZones,
}: Props) {
  const router = useRouter();

  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">(
    "success",
  );

  function showMessage(text: string, success: boolean) {
    setMessage(text);
    setMessageType(success ? "success" : "error");
  }
  function closeMessage() {
    setMessage("");
  }
  // Guardar datos generales o información de pago.
  function handleStoreSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    startTransition(async () => {
      const result = await saveStoreSettings(formData);

      showMessage(result.message, result.success);

      if (result.success) {
        router.refresh();
      }
    });
  }

  // Agregar o actualizar una ciudad de envío.
  function handleShippingSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = event.currentTarget;
    const formData = new FormData(form);

    startTransition(async () => {
      const result = await saveShippingZone(formData);

      showMessage(result.message, result.success);

      if (result.success) {
        form.reset();
        router.refresh();
      }
    });
  }

  // Eliminar una ciudad de envío.
  function handleDeleteZone(id: string) {
    const confirmed = window.confirm(
      "¿Estás seguro de eliminar esta ciudad de los envíos?",
    );

    if (!confirmed) return;

    startTransition(async () => {
      const result = await deleteShippingZone(id);

      showMessage(result.message, result.success);

      if (result.success) {
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-6">
      {message && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
          <div
            role={messageType === "success" ? "status" : "alert"}
            aria-live="polite"
            className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            {/* BOTÓN CERRAR */}
            <button
              type="button"
              onClick={closeMessage}
              aria-label="Cerrar notificación"
              className="absolute right-4 top-4 rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <X size={21} />
            </button>

            {/* ICONO */}
            <div className="flex flex-col items-center text-center">
              <div
                className={`mb-4 flex h-16 w-16 items-center justify-center rounded-full ${
                  messageType === "success"
                    ? "bg-emerald-100 text-emerald-600"
                    : "bg-red-100 text-red-600"
                }`}
              >
                {messageType === "success" ? (
                  <CheckCircle2 size={34} />
                ) : (
                  <AlertCircle size={34} />
                )}
              </div>

              {/* TÍTULO */}
              <h3 className="text-lg font-bold text-slate-800">
                {messageType === "success"
                  ? "¡Operación exitosa!"
                  : "No se pudo completar"}
              </h3>

              {/* MENSAJE */}
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {message}
              </p>

              {/* BOTÓN ACEPTAR */}
              <button
                type="button"
                onClick={closeMessage}
                className="mt-6 min-h-11 w-full rounded-lg bg-[#087FE5] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#066dcc]"
              >
                Aceptar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DATOS GENERALES DE LA TIENDA */}
      <form method="post" onSubmit={handleStoreSubmit} className={sectionClass}>
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#EAF5FF] text-[#087FE5]">
            <Store size={21} />
          </div>

          <div>
            <h2 className="font-semibold text-slate-800">Datos de la tienda</h2>
            <p className="text-sm text-slate-500">
              Información que identifica a tu negocio.
            </p>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="name" className={labelClass}>
              Nombre de la tienda *
            </label>
            <input
              id="name"
              name="name"
              required
              maxLength={100}
              defaultValue={initialSettings.name}
              className={inputClass}
              placeholder="Ej. Mi tienda de ropa"
            />
          </div>

          <div>
            <label htmlFor="logo" className={labelClass}>
              Logo de la tienda
            </label>
            <input
              id="logo"
              name="logo"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className={`${inputClass} file:mr-3 file:rounded-md file:border-0 file:bg-[#EAF5FF] file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-[#087FE5]`}
            />
            <p className="mt-1 text-xs text-slate-500">
              JPG, PNG o WebP. Máximo 2 MB.
            </p>

            {initialSettings.logo_url && (
              <div className="mt-3 flex items-center gap-3">
                <img
                  src={initialSettings.logo_url}
                  alt="Logo actual de la tienda"
                  className="h-16 w-16 rounded-lg border border-slate-200 bg-white object-contain p-1"
                />
                <span className="text-xs text-slate-500">
                  Logo actual. Si no seleccionas otro, se conservará.
                </span>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="whatsapp" className={labelClass}>
              <span className="inline-flex items-center gap-2">
                <MessageCircle size={16} />
                WhatsApp
              </span>
            </label>
            <input
              id="whatsapp"
              name="whatsapp"
              type="tel"
              maxLength={30}
              defaultValue={initialSettings.whatsapp || ""}
              className={inputClass}
              placeholder="Ej. 59170000000"
            />
          </div>

          <div>
            <label htmlFor="tiktok" className={labelClass}>
              <span className="inline-flex items-center gap-2">
                <Music2 size={16} />
                TikTok
              </span>
            </label>
            <input
              id="tiktok"
              name="tiktok"
              type="url"
              maxLength={300}
              defaultValue={initialSettings.tiktok || ""}
              className={inputClass}
              placeholder="https://www.tiktok.com/@tuusuario"
            />
          </div>

          <div>
            <label htmlFor="instagram" className={labelClass}>
              <span className="inline-flex items-center gap-2">
                <Camera size={16} />
                Instagram
              </span>
            </label>
            <input
              id="instagram"
              name="instagram"
              type="url"
              maxLength={300}
              defaultValue={initialSettings.instagram || ""}
              className={inputClass}
              placeholder="https://www.instagram.com/tuusuario"
            />
          </div>

          <div>
            <label htmlFor="address" className={labelClass}>
              <span className="inline-flex items-center gap-2">
                <MapPin size={16} />
                Dirección de la tienda
              </span>
            </label>
            <input
              id="address"
              name="address"
              maxLength={300}
              defaultValue={initialSettings.address || ""}
              className={inputClass}
              placeholder="Zona, calle, número..."
            />
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={pending}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#087FE5] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#066dcc] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Save size={17} />
            {pending ? "Guardando..." : "Guardar datos de la tienda"}
          </button>
        </div>
      </form>

      {/* DATOS DE PAGO */}
      <form method="post" onSubmit={handleStoreSubmit} className={sectionClass}>
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#EAF5FF] text-[#087FE5]">
            <CreditCard size={21} />
          </div>

          <div>
            <h2 className="font-semibold text-slate-800">
              Información de pago
            </h2>
            <p className="text-sm text-slate-500">
              Datos bancarios que verá el comprador al realizar su pedido.
            </p>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="qr" className={labelClass}>
              Imagen del QR bancario
            </label>
            <input
              id="qr"
              name="qr"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className={`${inputClass} file:mr-3 file:rounded-md file:border-0 file:bg-[#EAF5FF] file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-[#087FE5]`}
            />
            <p className="mt-1 text-xs text-slate-500">
              JPG, PNG o WebP. Máximo 2 MB.
            </p>

            {initialSettings.qr_image_url && (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <img
                  src={initialSettings.qr_image_url}
                  alt="QR bancario actual"
                  className="h-32 w-32 rounded-lg border border-slate-200 bg-white object-contain p-2"
                />
                <span className="text-xs text-slate-500">
                  QR actual. Si no seleccionas otro, se conservará.
                </span>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="bank_name" className={labelClass}>
              Banco
            </label>
            <input
              id="bank_name"
              name="bank_name"
              maxLength={100}
              defaultValue={initialSettings.bank_name || ""}
              className={inputClass}
              placeholder="Ej. Banco Unión"
            />
          </div>

          <div>
            <label htmlFor="account_holder" className={labelClass}>
              Titular de la cuenta
            </label>
            <input
              id="account_holder"
              name="account_holder"
              maxLength={150}
              defaultValue={initialSettings.account_holder || ""}
              className={inputClass}
              placeholder="Nombre completo"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="account_number" className={labelClass}>
              Número de cuenta
            </label>
            <input
              id="account_number"
              name="account_number"
              maxLength={80}
              defaultValue={initialSettings.account_number || ""}
              className={inputClass}
              placeholder="Número de cuenta bancaria"
            />
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={pending}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#087FE5] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#066dcc] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Save size={17} />
            {pending ? "Guardando..." : "Guardar datos de pago"}
          </button>
        </div>
      </form>

      {/* ENVÍOS */}
      <section className={sectionClass}>
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#EAF5FF] text-[#087FE5]">
            <Truck size={21} />
          </div>

          <div>
            <h2 className="font-semibold text-slate-800">
              Envíos y recojo en tienda
            </h2>
            <p className="text-sm text-slate-500">
              Configura las ciudades disponibles y sus costos.
            </p>
          </div>
        </div>

        {/* AGREGAR CIUDAD */}
        <form
          method="post"
          onSubmit={handleShippingSubmit}
          className="grid gap-4 rounded-lg border border-dashed border-[#B8D8F2] bg-[#F7FBFF] p-4 sm:grid-cols-[1fr_150px_auto]"
        >
          <div>
            <label htmlFor="new-city" className={labelClass}>
              Nueva ciudad
            </label>
            <input
              id="new-city"
              name="city"
              required
              maxLength={100}
              className={inputClass}
              placeholder="Ej. Sucre"
            />
          </div>

          <div>
            <label htmlFor="new-cost" className={labelClass}>
              Costo (Bs)
            </label>
            <input
              id="new-cost"
              name="cost"
              type="number"
              min="0"
              step="0.01"
              required
              defaultValue="0"
              className={inputClass}
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={pending}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#087FE5] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#066dcc] disabled:opacity-60"
            >
              <Plus size={17} />
              Agregar
            </button>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-600 sm:col-span-3">
            <input
              type="checkbox"
              name="store_pickup_available"
              className="h-4 w-4 accent-[#087FE5]"
            />
            Permitir recojo en tienda para esta ciudad
          </label>

          <input type="hidden" name="show_in_store" value="on" />
        </form>

        {/* LISTA DE CIUDADES */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-700">
            Ciudades configuradas ({initialShippingZones.length})
          </h3>

          {initialShippingZones.length === 0 ? (
            <p className="rounded-lg bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
              Todavía no has agregado ciudades de envío.
            </p>
          ) : (
            initialShippingZones.map((zone) => (
              <form
                method="post"
                key={zone.id}
                onSubmit={handleShippingSubmit}
                className="grid gap-3 rounded-lg border border-[#DFEAF3] p-4 sm:grid-cols-[1fr_130px_auto]"
              >
                <input type="hidden" name="id" value={zone.id} />

                <div>
                  <label className={labelClass}>Ciudad</label>
                  <input
                    name="city"
                    required
                    maxLength={100}
                    defaultValue={zone.city}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Costo (Bs)</label>
                  <input
                    name="cost"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    defaultValue={zone.cost}
                    className={inputClass}
                  />
                </div>

                <div className="flex items-end gap-2">
                  <button
                    type="submit"
                    disabled={pending}
                    title="Guardar ciudad"
                    aria-label={`Guardar ${zone.city}`}
                    className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-[#B8D8F2] text-[#087FE5] hover:bg-[#EAF5FF] disabled:opacity-60"
                  >
                    <Save size={18} />
                  </button>

                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => handleDeleteZone(zone.id)}
                    title="Eliminar ciudad"
                    aria-label={`Eliminar ${zone.city}`}
                    className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-60"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>

                <div className="flex flex-wrap gap-x-6 gap-y-2 sm:col-span-3">
                  <label className="flex items-center gap-2 text-sm text-slate-600">
                    <input
                      type="checkbox"
                      name="store_pickup_available"
                      defaultChecked={zone.store_pickup_available}
                      className="h-4 w-4 accent-[#087FE5]"
                    />
                    Permitir recojo en tienda
                  </label>

                  <label className="flex items-center gap-2 text-sm text-slate-600">
                    <input
                      type="checkbox"
                      name="show_in_store"
                      defaultChecked={zone.show_in_store}
                      className="h-4 w-4 accent-[#087FE5]"
                    />
                    Mostrar esta ciudad en la tienda
                  </label>
                </div>
              </form>
            ))
          )}
        </div>

        <div className="rounded-lg bg-[#F3F8FC] p-3 text-xs leading-relaxed text-slate-500">
          Las ciudades que no estén visibles no aparecerán como opciones de
          envío para los compradores. El recojo se habilita por ciudad según la
          configuración guardada.
        </div>
      </section>
    </div>
  );
}
