const MAX_SIDE = 1600;
const MAX_BYTES = 3 * 1024 * 1024;

/**
 * Prepara la foto del comprobante: la reduce y la convierte a JPG.
 * Si no se puede reducir, se envía tal cual siempre que sea JPG, PNG o WebP
 * y pese menos de 3 MB.
 */
export async function prepareProofImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Sube una imagen (captura o foto de tu comprobante).");
  }

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas");

    // Fondo blanco: los PNG con transparencia no quedan negros al pasar a JPG.
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.82)
    );

    if (blob && (blob.size < file.size || file.size > MAX_BYTES)) {
      return new File([blob], "comprobante.jpg", { type: "image/jpeg" });
    }
  } catch {
    // Se intenta enviar el original.
  }

  if (/^image\/(jpeg|png|webp)$/i.test(file.type) && file.size <= MAX_BYTES) {
    return file;
  }

  throw new Error(
    "No pudimos leer esa imagen. Prueba con una captura en JPG o PNG."
  );
}