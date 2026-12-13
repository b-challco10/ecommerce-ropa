/* Utilidades del catálogo: parámetros de URL, colores, tallas y productos. */

export type CatalogParams = {
  categoria?: string;
  talla?: string;
  color?: string;
  buscar?: string;
  orden?: string;
  mostrar?: string;
};

export type CatalogVariant = {
  size: string;
  color: string;
  quantity_available: number;
};

export type CatalogProduct = {
  id: string;
  name: string;
  price: number;
  sale_price: number | null;
  category_id: string | null;
  created_at: string | null;
  product_images: { image_url: string; position: number | null }[] | null;
  product_variants: CatalogVariant[] | null;
};

export const SORT_OPTIONS = [
  { value: "recientes", label: "Más recientes" },
  { value: "precio-asc", label: "Precio: menor a mayor" },
  { value: "precio-desc", label: "Precio: mayor a menor" },
] as const;

/** Minúsculas y sin tildes, para comparar textos. */
export function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

type Changes = { [K in keyof CatalogParams]?: string | null };

/**
 * Arma un enlace del catálogo aplicando cambios a los parámetros actuales.
 * Un valor null o vacío quita el parámetro. Si cambia un filtro,
 * "mostrar" vuelve al inicio.
 */
export function buildHref(current: CatalogParams, changes: Changes) {
  const next: Record<string, string> = {};

  for (const [key, value] of Object.entries(current)) {
    if (value) next[key] = value;
  }

  for (const [key, value] of Object.entries(changes)) {
    if (value) next[key] = value;
    else delete next[key];
  }

  if (!("mostrar" in changes)) delete next.mostrar;

  const query = new URLSearchParams(next).toString();
  return query ? `/catalogo?${query}` : "/catalogo";
}

/* ---------- Colores ---------- */

// El orden importa: lo más específico va antes ("azul marino" antes de "azul").
const COLOR_KEYWORDS: [string, string][] = [
  ["negro", "#111111"],
  ["blanco", "#FFFFFF"],
  ["crema", "#F5EFE0"],
  ["beige", "#D9C7A7"],
  ["arena", "#D8C3A5"],
  ["plateado", "#C0C0C0"],
  ["dorado", "#D4AF37"],
  ["gris", "#9CA3AF"],
  ["plomo", "#9CA3AF"],
  ["vino", "#7F1D1D"],
  ["guinda", "#7F1D1D"],
  ["burdeos", "#7F1D1D"],
  ["rojo", "#DC2626"],
  ["fucsia", "#DB2777"],
  ["coral", "#F43F5E"],
  ["rosado", "#F472B6"],
  ["rosa", "#F472B6"],
  ["terracota", "#C2410C"],
  ["naranja", "#F97316"],
  ["mostaza", "#CA8A04"],
  ["amarillo", "#FACC15"],
  ["oliva", "#4D7C0F"],
  ["turquesa", "#14B8A6"],
  ["verde", "#16A34A"],
  ["marino", "#1E3A8A"],
  ["celeste", "#38BDF8"],
  ["jean", "#3B5B8C"],
  ["denim", "#3B5B8C"],
  ["azul", "#2563EB"],
  ["lila", "#C4B5FD"],
  ["violeta", "#7C3AED"],
  ["morado", "#7C3AED"],
  ["chocolate", "#5B3A29"],
  ["marron", "#78350F"],
  ["cafe", "#78350F"],
];

/** Devuelve un color para dibujar el círculo, o null si no se reconoce. */
export function colorHex(name: string) {
  const key = normalize(name);
  return COLOR_KEYWORDS.find(([word]) => key.includes(word))?.[1] ?? null;
}

/* ---------- Tallas ---------- */

const SIZE_ORDER = [
  "xxs", "xs", "s", "m", "l", "xl", "xxl", "2xl", "3xl", "4xl",
  "unica", "unico", "u",
];

function sizeRank(size: string): [number, number] {
  const key = normalize(size);
  const index = SIZE_ORDER.indexOf(key);
  if (index >= 0) return [0, index];

  const number = parseFloat(key.replace(",", "."));
  if (!Number.isNaN(number)) return [1, number];

  return [2, 0];
}

/** Ordena: XS, S, M, L, XL..., luego números (36, 37...), luego el resto. */
export function compareSizes(a: string, b: string) {
  const [groupA, valueA] = sizeRank(a);
  const [groupB, valueB] = sizeRank(b);

  if (groupA !== groupB) return groupA - groupB;
  if (valueA !== valueB) return valueA - valueB;
  return a.localeCompare(b, "es");
}

/* ---------- Productos ---------- */

/** Foto de portada (la de menor posición). */
export function getCover(images: CatalogProduct["product_images"]) {
  if (!images || images.length === 0) return null;

  return [...images].sort((a, b) => (a.position ?? 0) - (b.position ?? 0))[0]
    .image_url;
}

/** ¿Se creó en los últimos 14 días? */
export function isRecent(createdAt: string | null) {
  if (!createdAt) return false;

  const ageMs = Date.now() - new Date(createdAt).getTime();
  return ageMs < 14 * 24 * 60 * 60 * 1000;
}

/** Precio que paga el cliente (oferta si existe y es menor). */
export function effectivePrice(product: CatalogProduct) {
  const price = Number(product.price);
  const sale = product.sale_price === null ? null : Number(product.sale_price);

  return sale !== null && sale > 0 && sale < price ? sale : price;
}