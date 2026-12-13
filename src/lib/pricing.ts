/**
 * Precio unitario que paga el cliente.
 * Debe mantenerse igual a la regla de la función SQL price_cart:
 * precio de la variante → oferta (solo si es menor) → precio normal.
 */
export function unitPrice(
  price: number | string,
  salePrice?: number | string | null,
  optionalPrice?: number | string | null
) {
  if (optionalPrice !== null && optionalPrice !== undefined) {
    return Number(optionalPrice);
  }

  const base = Number(price);
  const sale =
    salePrice === null || salePrice === undefined ? null : Number(salePrice);

  return sale !== null && sale < base ? sale : base;
}