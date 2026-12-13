
"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type ActionResult = {
  success: boolean;
  message: string;
};

const storeSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "El nombre de la tienda es obligatorio.")
    .max(100),

  whatsapp: z.string().trim().max(30).nullable(),
  tiktok: z.string().trim().max(300).nullable(),
  instagram: z.string().trim().max(300).nullable(),
  address: z.string().trim().max(300).nullable(),
  bank_name: z.string().trim().max(100).nullable(),
  account_holder: z.string().trim().max(150).nullable(),
  account_number: z.string().trim().max(80).nullable(),
});

const shippingSchema = z.object({
  city: z
    .string()
    .trim()
    .min(1, "Escribe el nombre de la ciudad.")
    .max(100),

  cost: z.coerce.number().min(0, "El costo no puede ser negativo."),
  store_pickup_available: z.boolean(),
  show_in_store: z.boolean(),
});

async function getOwnerClient() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Debes iniciar sesión para realizar esta acción.");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profileError || profile?.role !== "owner") {
    throw new Error("No tienes permiso para modificar la tienda.");
  }

  return supabase;
}

function validateImage(file: FormDataEntryValue | null, maxSize: number) {
  if (!(file instanceof File) || file.size === 0) {
    return null;
  }

  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

  if (!allowedTypes.includes(file.type)) {
    throw new Error("La imagen debe ser JPG, PNG o WebP.");
  }

  if (file.size > maxSize) {
    throw new Error(
      `La imagen no debe superar ${maxSize / 1024 / 1024} MB.`
    );
  }

  return file;
}

async function uploadStoreImage(
  supabase: Awaited<ReturnType<typeof createClient>>,
  bucket: "logo" | "qr",
  file: File
) {
  const extension =
    file.type === "image/jpeg"
      ? "jpg"
      : file.type === "image/png"
        ? "png"
        : "webp";

  const filePath = `tienda/${Date.now()}-${crypto.randomUUID()}.${extension}`;

  const { error } = await supabase.storage.from(bucket).upload(filePath, file, {
    contentType: file.type,
    cacheControl: "3600",
    upsert: false,
  });

  if (error) {
    throw new Error(`No se pudo subir la imagen: ${error.message}`);
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);

  return data.publicUrl;
}

export async function saveStoreSettings(
  formData: FormData
): Promise<ActionResult> {
  try {
    const supabase = await getOwnerClient();

    const { data: current, error: currentError } = await supabase
      .from("store_settings")
      .select("*")
      .eq("id", 1)
      .single();

    if (currentError || !current) {
      throw new Error("No se encontró la configuración de la tienda.");
    }

    const parsed = storeSchema.safeParse({
      name: formData.has("name")
        ? formData.get("name")
        : current.name,

      whatsapp: formData.has("whatsapp")
        ? formData.get("whatsapp")
        : current.whatsapp,

      tiktok: formData.has("tiktok")
        ? formData.get("tiktok")
        : current.tiktok,

      instagram: formData.has("instagram")
        ? formData.get("instagram")
        : current.instagram,

      address: formData.has("address")
        ? formData.get("address")
        : current.address,

      bank_name: formData.has("bank_name")
        ? formData.get("bank_name")
        : current.bank_name,

      account_holder: formData.has("account_holder")
        ? formData.get("account_holder")
        : current.account_holder,

      account_number: formData.has("account_number")
        ? formData.get("account_number")
        : current.account_number,
    });

    if (!parsed.success) {
      return {
        success: false,
        message:
          parsed.error.issues[0]?.message ||
          "Revisa los datos ingresados.",
      };
    }

    const logoFile = validateImage(
      formData.get("logo"),
      2 * 1024 * 1024
    );

    const qrFile = validateImage(
      formData.get("qr"),
      2 * 1024 * 1024
    );

    let logoUrl = current.logo_url;
    let qrImageUrl = current.qr_image_url;

    if (logoFile) {
      logoUrl = await uploadStoreImage(supabase, "logo", logoFile);
    }

    if (qrFile) {
      qrImageUrl = await uploadStoreImage(supabase, "qr", qrFile);
    }

    const { error: updateError } = await supabase
      .from("store_settings")
      .update({
        ...parsed.data,
        whatsapp: parsed.data.whatsapp || null,
        tiktok: parsed.data.tiktok || null,
        instagram: parsed.data.instagram || null,
        address: parsed.data.address || null,
        bank_name: parsed.data.bank_name || null,
        account_holder: parsed.data.account_holder || null,
        account_number: parsed.data.account_number || null,
        logo_url: logoUrl,
        qr_image_url: qrImageUrl,
      })
      .eq("id", 1);

    if (updateError) {
      throw new Error(updateError.message);
    }

    revalidatePath("/admin");
    revalidatePath("/admin/mi-tienda");
    revalidatePath("/", "layout");

    return {
      success: true,
      message: "La información se guardó correctamente.",
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "No se pudo guardar la tienda.",
    };
  }
}

export async function saveShippingZone(
  formData: FormData
): Promise<ActionResult> {
  try {
    const supabase = await getOwnerClient();

    const parsed = shippingSchema.safeParse({
      city: formData.get("city"),
      cost: formData.get("cost"),
      store_pickup_available:
        formData.get("store_pickup_available") === "on",
      show_in_store: formData.get("show_in_store") === "on",
    });

    if (!parsed.success) {
      return {
        success: false,
        message:
          parsed.error.issues[0]?.message ||
          "Revisa los datos del envío.",
      };
    }

    const id = String(formData.get("id") ?? "").trim();

    const cityData = {
      city: parsed.data.city,
      cost: parsed.data.cost,
      store_pickup_available: parsed.data.store_pickup_available,
      show_in_store: parsed.data.show_in_store,
    };

    let error;

    if (id) {
      const result = await supabase
        .from("shipping_zones")
        .update(cityData)
        .eq("id", id);

      error = result.error;
    } else {
      const result = await supabase
        .from("shipping_zones")
        .insert(cityData);

      error = result.error;
    }

    if (error) {
      if (error.code === "23505") {
        throw new Error("Ya existe una ciudad con ese nombre.");
      }

      throw new Error(error.message);
    }

    revalidatePath("/admin/mi-tienda");

    return {
      success: true,
      message: id
        ? "Ciudad actualizada correctamente."
        : "Ciudad agregada correctamente.",
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "No se pudo guardar la ciudad.",
    };
  }
}

export async function deleteShippingZone(
  id: string
): Promise<ActionResult> {
  try {
    const supabase = await getOwnerClient();

    if (!z.string().uuid().safeParse(id).success) {
      return {
        success: false,
        message: "La ciudad seleccionada no es válida.",
      };
    }

    const { error } = await supabase
      .from("shipping_zones")
      .delete()
      .eq("id", id);

    if (error) {
      throw new Error(error.message);
    }

    revalidatePath("/admin/mi-tienda");

    return {
      success: true,
      message: "Ciudad eliminada correctamente.",
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "No se pudo eliminar la ciudad.",
    };
  }
}
