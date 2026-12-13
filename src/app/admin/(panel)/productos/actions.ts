
"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const productSchema = z.object({
  name: z.string().trim().min(2, "El nombre es obligatorio.").max(120),
  price: z.coerce.number().min(0),
  salePrice: z.union([z.coerce.number().min(0), z.null()]),
  description: z.string().max(5000).nullable(),
  tiktokVideoUrl: z.string().url().nullable().or(z.literal("")),
  categoryId: z.string().uuid().nullable(),
  variants: z.array(
    z.object({
      size: z.string().min(1),
      color: z.string().min(1),
      quantity: z.number().int().min(0),
    })
  ).min(1),
});

async function getOwnerClient() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Debes iniciar sesión.");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "owner") {
    throw new Error("No tienes permiso para realizar esta acción.");
  }

  return supabase;
}

export async function createProduct(formData: FormData) {
  try {
    const supabase = await getOwnerClient();

    const rawVariants = JSON.parse(
      String(formData.get("variants") || "[]")
    );

    const rawSalePrice = String(formData.get("salePrice") || "").trim();

    const parsed = productSchema.safeParse({
      name: formData.get("name"),
      price: formData.get("price"),
      salePrice: rawSalePrice ? rawSalePrice : null,
      description: String(formData.get("description") || "").trim() || null,
      tiktokVideoUrl: String(formData.get("tiktokVideoUrl") || "").trim(),
      categoryId: String(formData.get("categoryId") || "") || null,
      variants: rawVariants,
    });

    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Datos no válidos.",
      };
    }

    const data = parsed.data;

    if (data.salePrice !== null && data.salePrice >= data.price) {
      return {
        success: false,
        error: "El precio de oferta debe ser menor que el precio normal.",
      };
    }

    const videoUrl = data.tiktokVideoUrl || null;

    const { data: product, error: productError } = await supabase
      .from("products")
      .insert({
        name: data.name,
        price: data.price,
        sale_price: data.salePrice,
        description: data.description,
        tiktok_video_url: videoUrl,
        category_id: data.categoryId,
        show_in_store: false,
      })
      .select("id")
      .single();

    if (productError || !product) {
      throw new Error("No se pudo guardar el producto.");
    }

    const variantRows = data.variants.map((variant) => ({
      product_id: product.id,
      size: variant.size,
      color: variant.color,
      quantity_available: variant.quantity,
    }));

    const { error: variantError } = await supabase
      .from("product_variants")
      .insert(variantRows);

    if (variantError) {
      await supabase.from("products").delete().eq("id", product.id);
      throw new Error("No se pudieron guardar las tallas y colores.");
    }

    const files = formData.getAll("images").filter(
      (file): file is File => file instanceof File && file.size > 0
    );

    const imageRows: {
      product_id: string;
      image_url: string;
      position: number;
    }[] = [];

    for (let index = 0; index < files.length; index++) {
      const file = files[index];

      if (file.type !== "image/webp") {
        throw new Error("Las fotografías deben estar comprimidas en WebP.");
      }

      if (file.size > 5 * 1024 * 1024) {
        throw new Error("Una fotografía supera el límite de 5 MB.");
      }

      const path = `${product.id}/${crypto.randomUUID()}.webp`;

      const { error: uploadError } = await supabase.storage
        .from("productos")
        .upload(path, file, {
          contentType: "image/webp",
          upsert: false,
        });

      if (uploadError) {
        throw new Error("No se pudo subir una fotografía.");
      }

      const { data: publicUrl } = supabase.storage
        .from("productos")
        .getPublicUrl(path);

      imageRows.push({
        product_id: product.id,
        image_url: publicUrl.publicUrl,
        position: index,
      });
    }

    if (imageRows.length > 0) {
      const { error: imageError } = await supabase
        .from("product_images")
        .insert(imageRows);

      if (imageError) {
        throw new Error("No se pudieron guardar las fotografías.");
      }
    }

    revalidatePath("/admin/productos");

    return {
      success: true,
      message: "Producto guardado correctamente.",
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error
        ? error.message
        : "Ocurrió un error al guardar el producto.",
    };
  }
}

export async function updateProductVisibility(
  productId: string,
  visible: boolean
) {
  try {
    const supabase = await getOwnerClient();

    const { error } = await supabase
      .from("products")
      .update({ show_in_store: visible })
      .eq("id", productId);

    if (error) throw new Error("No se pudo actualizar la visibilidad.");

    revalidatePath("/admin/productos");

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}

export async function updateVariantQuantity(
  variantId: string,
  quantity: number
) {
  try {
    const supabase = await getOwnerClient();

    if (!Number.isInteger(quantity) || quantity < 0) {
      throw new Error("La cantidad no es válida.");
    }

    const { error } = await supabase
      .from("product_variants")
      .update({ quantity_available: quantity })
      .eq("id", variantId);

    if (error) throw new Error("No se pudo actualizar la cantidad.");

    revalidatePath("/admin/productos");

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}

export async function createCategory(name: string) {
  try {
    const supabase = await getOwnerClient();

    const cleanName = name.trim();

    if (cleanName.length < 2 || cleanName.length > 60) {
      throw new Error("La categoría debe tener entre 2 y 60 caracteres.");
    }

    const slug = cleanName
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const { data, error } = await supabase
      .from("categories")
      .insert({ name: cleanName, slug })
      .select("id, name")
      .single();

    if (error) {
      if (error.code === "23505") {
        throw new Error("Ya existe una categoría con ese nombre.");
      }

      throw new Error("No se pudo crear la categoría.");
    }

    revalidatePath("/admin/productos");

    return { success: true, category: data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}


export async function deleteProduct(productId: string) {
  try {
    const supabase = await getOwnerClient();

    const { data: images, error: readError } = await supabase
      .from("product_images")
      .select("image_url")
      .eq("product_id", productId);

    if (readError) {
      throw new Error("No se pudieron consultar las fotografías.");
    }

    const imageUrls = [...new Set((images || []).map((image) => image.image_url))];

    // Al eliminar el producto, los pedidos conservan sus datos históricos.
    const { error: deleteError } = await supabase
      .from("products")
      .delete()
      .eq("id", productId);

    if (deleteError) {
      throw new Error(
        "No se pudo eliminar el producto. Comprueba si está asociado a pedidos."
      );
    }

    // Eliminar del Storage únicamente imágenes que ya no usa otro producto.
    for (const imageUrl of imageUrls) {
      const { data: references, error: referenceError } = await supabase
        .from("product_images")
        .select("id")
        .eq("image_url", imageUrl)
        .limit(1);

      if (referenceError || references?.length) continue;

      const marker = "/storage/v1/object/public/productos/";
      const index = imageUrl.indexOf(marker);

      if (index < 0) continue;

      const path = imageUrl.slice(index + marker.length);

      await supabase.storage.from("productos").remove([path]);
    }

    revalidatePath("/admin/productos");

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}


export async function duplicateProduct(productId: string) {
  try {
    const supabase = await getOwnerClient();

    const { data: original, error } = await supabase
      .from("products")
      .select("*")
      .eq("id", productId)
      .single();

    if (error || !original) {
      throw new Error("No se encontró el producto.");
    }

    const { data: copy, error: copyError } = await supabase
      .from("products")
      .insert({
        name: `${original.name} (copia)`,
        description: original.description,
        price: original.price,
        sale_price: original.sale_price,
        category_id: original.category_id,
        tiktok_video_url: original.tiktok_video_url,
        show_in_store: false,
      })
      .select("id")
      .single();

    if (copyError || !copy) {
      throw new Error("No se pudo duplicar el producto.");
    }

    const { data: variants } = await supabase
      .from("product_variants")
      .select("size, color, quantity_available, optional_price")
      .eq("product_id", productId);

    if (variants?.length) {
      const { error: variantsError } = await supabase
        .from("product_variants")
        .insert(
          variants.map((variant) => ({
            ...variant,
            product_id: copy.id,
          }))
        );

      if (variantsError) {
        throw new Error("No se pudieron copiar las variantes.");
      }
    }

    const { data: images } = await supabase
      .from("product_images")
      .select("image_url, position")
      .eq("product_id", productId)
      .order("position");

    if (images?.length) {
      const { error: imagesError } = await supabase
        .from("product_images")
        .insert(
          images.map((image) => ({
            product_id: copy.id,
            image_url: image.image_url,
            position: image.position,
          }))
        );

      if (imagesError) {
        throw new Error("No se pudieron copiar las fotografías.");
      }
    }

    revalidatePath("/admin/productos");

    return {
      success: true,
      message: "Producto duplicado. La copia quedó oculta.",
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}

export async function updateProduct(
  productId: string,
  formData: FormData
) {
  try {
    const supabase = await getOwnerClient();

    const rawVariants = JSON.parse(
      String(formData.get("variants") || "[]")
    );

    const rawSalePrice = String(formData.get("salePrice") || "").trim();

    const parsed = productSchema.safeParse({
      name: formData.get("name"),
      price: formData.get("price"),
      salePrice: rawSalePrice ? rawSalePrice : null,
      description: String(formData.get("description") || "").trim() || null,
      tiktokVideoUrl: String(formData.get("tiktokVideoUrl") || "").trim(),
      categoryId: String(formData.get("categoryId") || "") || null,
      variants: rawVariants,
    });

    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Datos no válidos.",
      };
    }

    const data = parsed.data;

    if (data.salePrice !== null && data.salePrice >= data.price) {
      return {
        success: false,
        error: "El precio de oferta debe ser menor que el precio normal.",
      };
    }

    const { error: productError } = await supabase
      .from("products")
      .update({
        name: data.name,
        price: data.price,
        sale_price: data.salePrice,
        description: data.description,
        tiktok_video_url: data.tiktokVideoUrl || null,
        category_id: data.categoryId,
      })
      .eq("id", productId);

    if (productError) {
      throw new Error("No se pudo actualizar el producto.");
    }

    const { data: currentVariants, error: readError } = await supabase
      .from("product_variants")
      .select("id, size, color")
      .eq("product_id", productId);

    if (readError) {
      throw new Error("No se pudieron consultar las variantes.");
    }

    const existing = currentVariants || [];
    const usedIds = new Set<string>();

    for (const variant of data.variants) {
      const match = existing.find(
        (item) =>
          item.size === variant.size &&
          item.color === variant.color &&
          !usedIds.has(item.id)
      );

      if (match) {
        usedIds.add(match.id);

        const { error } = await supabase
          .from("product_variants")
          .update({ quantity_available: variant.quantity })
          .eq("id", match.id);

        if (error) throw new Error("No se pudo actualizar una variante.");
      } else {
        const { error } = await supabase
          .from("product_variants")
          .insert({
            product_id: productId,
            size: variant.size,
            color: variant.color,
            quantity_available: variant.quantity,
          });

        if (error) {
          throw new Error("No se pudo agregar una variante.");
        }
      }
    }

    const removeIds = existing
      .filter((item) => !usedIds.has(item.id))
      .map((item) => item.id);

    if (removeIds.length) {
      const { error } = await supabase
        .from("product_variants")
        .delete()
        .in("id", removeIds);

      if (error) {
        throw new Error("No se pudieron quitar las variantes anteriores.");
      }
    }

    revalidatePath("/admin/productos");
    revalidatePath(`/admin/productos/${productId}/editar`);

    return { success: true, message: "Producto actualizado correctamente." };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}

