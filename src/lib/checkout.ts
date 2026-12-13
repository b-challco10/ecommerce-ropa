import { z } from "zod";
import { MAX_LINES, MAX_QTY, UUID_RE } from "@/lib/cart";

/** Clave con la que se pasa el pedido recién creado a la pantalla de pago. */
export const LAST_ORDER_KEY = "ecommerce-last-order";

export type DeliveryMethod = "envio" | "recojo";

export type Quote = {
  subtotal: number;
  discount: number;
  shippingCost: number;
  total: number;
  couponCode: string | null;
};

export type QuoteResult =
  | { ok: true; quote: Quote }
  | { ok: false; error: string };

export type PlaceOrderResult =
  | { ok: true; orderId: string; orderCode: string; total: number }
  | { ok: false; error: string; priceChanged?: boolean };

export const cartItemsSchema = z
  .array(
    z.object({
      variantId: z.string().regex(UUID_RE),
      quantity: z.number().int().min(1).max(MAX_QTY),
    })
  )
  .min(1)
  .max(MAX_LINES);

export const buyerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Escribe tu nombre completo.")
      .max(100, "El nombre es demasiado largo."),
    phone: z
      .string()
      .trim()
      .refine((value) => {
        const digits = value.replace(/\D/g, "");
        return digits.length >= 7 && digits.length <= 15;
      }, "Escribe un número de teléfono válido."),
    method: z.enum(["envio", "recojo"]),
    city: z.string().trim().max(100).optional(),
    address: z
      .string()
      .trim()
      .max(300, "La dirección es demasiado larga.")
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.method !== "envio") return;

    if (!data.city) {
      ctx.addIssue({
        code: "custom",
        path: ["city"],
        message: "Elige tu ciudad.",
      });
    }

    if (!data.address || data.address.length < 5) {
      ctx.addIssue({
        code: "custom",
        path: ["address"],
        message: "Indica tu dirección de entrega.",
      });
    }
  });

export type Buyer = z.infer<typeof buyerSchema>;

export const quoteSchema = z.object({
  items: cartItemsSchema,
  method: z.enum(["envio", "recojo"]).nullable(),
  city: z.string().trim().max(100).nullable(),
  coupon: z.string().trim().max(40).nullable(),
});

export const placeOrderSchema = z.object({
  buyer: buyerSchema,
  items: cartItemsSchema,
  coupon: z.string().trim().max(40).nullable(),
  expectedTotal: z.number().min(0).max(10_000_000),
});