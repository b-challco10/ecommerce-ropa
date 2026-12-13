/**
 * Precio unitario que paga el cliente.
 * Debe mantenerse igual a la regla de la función SQL price_cart:
 * precio de la variante (mayor a 0) → oferta (mayor a 0 y menor al precio) → precio normal.
 */
export function unitPrice(
  price: number | string,
  salePrice?: number | string | null,
  optionalPrice?: number | string | null
) {
  const optional =
    optionalPrice === null || optionalPrice === undefined
      ? null
      : Number(optionalPrice);

  if (optional !== null && optional > 0) return optional;

  const base = Number(price);
  const sale =
    salePrice === null || salePrice === undefined ? null : Number(salePrice);

  return sale !== null && sale > 0 && sale < base ? sale : base;
}