import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp, rateAllowed } from "@/lib/rate-limit";
import { ORDER_CODE_RE, parseTrackedOrder } from "@/lib/orders";

const MAX_BYTES = 3 * 1024 * 1024;

function fail(error: string, status: number) {
  return NextResponse.json({ ok: false, error }, { status });
}

/** Tipo real de la imagen según los primeros bytes del archivo. */
function detectImage(bytes: Uint8Array) {
  if (bytes.length < 12) return null;

  // JPEG
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }

  // PNG
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mime: "image/webp", ext: "webp" };
  }

  return null;
}

export async function POST(request: Request) {
  const declared = Number(request.headers.get("content-length") ?? 0);

  if (declared > MAX_BYTES + 200 * 1024) {
    return fail("El archivo es muy pesado. Sube una captura más pequeña.", 413);
  }

  const supabase = createAdminClient();
  const ip = await clientIp();

  const byIp = await rateAllowed(supabase, `proof:ip:${ip}`, 10, 600);

  if (byIp === null) {
    return fail("No pudimos procesar tu comprobante. Intenta de nuevo.", 500);
  }

  if (!byIp) {
    return fail("Hiciste demasiados intentos. Espera unos minutos.", 429);
  }

  let form: FormData;

  try {
    form = await request.formData();
  } catch {
    return fail("No pudimos leer el archivo. Intenta de nuevo.", 400);
  }

  const code = String(form.get("code") ?? "").trim().toUpperCase();
  const phone = String(form.get("phone") ?? "").trim();
  const file = form.get("file");
  const digits = phone.replace(/\D/g, "");

  if (
    !ORDER_CODE_RE.test(code) ||
    phone.length > 30 ||
    digits.length < 7 ||
    digits.length > 15 ||
    !(file instanceof File)
  ) {
    return fail("Revisa los datos e intenta de nuevo.", 400);
  }

  if (file.size === 0 || file.size > MAX_BYTES) {
    return fail("La imagen es muy pesada. Sube una captura más pequeña.", 413);
  }

  const byCode = await rateAllowed(supabase, `proof:code:${code}`, 10, 3600);

  if (byCode === null) {
    return fail("No pudimos procesar tu comprobante. Intenta de nuevo.", 500);
  }

  if (!byCode) {
    return fail("Este pedido recibió demasiados intentos. Espera un rato.", 429);
  }

  // El pedido debe existir y el teléfono debe coincidir.
  const lookup = await supabase.rpc("track_order", {
    p_code: code,
    p_phone: phone,
  });

  if (lookup.error) {
    console.error("track_order", lookup.error.message);
    return fail("No pudimos procesar tu comprobante. Intenta de nuevo.", 500);
  }

  const order = parseTrackedOrder(lookup.data);

  if (!order) {
    return fail("No encontramos tu pedido con esos datos.", 404);
  }

  if (order.status !== "por_confirmar_pago") {
    return fail("Este pedido ya no necesita comprobante de pago.", 409);
  }

  if (order.proofsCount >= 5) {
    return fail("Este pedido ya tiene el máximo de comprobantes.", 409);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const image = detectImage(bytes);

  if (!image) {
    return fail("El archivo debe ser una imagen JPG, PNG o WebP.", 415);
  }

  const path = `${order.orderId}/${Date.now()}-${crypto
    .randomUUID()
    .slice(0, 8)}.${image.ext}`;

  const upload = await supabase.storage
    .from("comprobantes")
    .upload(path, bytes, { contentType: image.mime, upsert: false });

  if (upload.error) {
    console.error("upload comprobante", upload.error.message);
    return fail("No pudimos guardar tu comprobante. Intenta de nuevo.", 500);
  }

  const register = await supabase.rpc("register_payment_proof", {
    p_order_id: order.orderId,
    p_file_path: path,
  });

  if (register.error) {
    // Si no se pudo registrar, se borra el archivo para no dejar basura.
    await supabase.storage.from("comprobantes").remove([path]);

    if (register.error.code === "P0001") {
      return fail(register.error.message, 409);
    }

    console.error("register_payment_proof", register.error.message);
    return fail("No pudimos registrar tu comprobante. Intenta de nuevo.", 500);
  }

  return NextResponse.json({ ok: true });
}