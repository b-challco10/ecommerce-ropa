/** Formatea un precio en bolivianos: "Bs 590" o "Bs 590,50". */
export function formatPrice(value: number | string) {
  const amount = Number(value);
  const hasDecimals = !Number.isInteger(amount);

  return `Bs ${amount.toLocaleString("es-BO", {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}