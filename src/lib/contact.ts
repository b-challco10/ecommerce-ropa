/** Arma un enlace de WhatsApp. Acepta un enlace completo o solo el número. */
export function whatsappUrl(value: string, message?: string) {
  const base = /^https?:\/\//i.test(value)
    ? value
    : `https://wa.me/${value.replace(/\D/g, "")}`;

  if (!message) return base;

  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}text=${encodeURIComponent(message)}`;
}