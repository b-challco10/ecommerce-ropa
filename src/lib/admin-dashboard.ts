import { STORE_TIME_ZONE } from "@/lib/admin-orders";

/** Una talla o color con esta cantidad o menos se considera "por agotarse". */
export const LOW_STOCK_THRESHOLD = 3;

export type LowStockItem = {
  productId: string;
  name: string;
  size: string;
  color: string;
  quantity: number;
  imageUrl: string | null;
};

export type BestSeller = {
  productId: string | null;
  name: string;
  units: number;
  imageUrl: string | null;
};

export type DashboardStats = {
  now: string;
  today: { sales: number; orders: number };
  month: { sales: number; orders: number };
  pending: { count: number; withProof: number; oldestAt: string | null };
  lowStock: {
    threshold: number;
    count: number;
    soldOutProducts: number;
    items: LowStockItem[];
  };
  bestSellers: BestSeller[];
};

/* ---------- Lectura segura de la respuesta de la base de datos ---------- */

function num(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function str(value: unknown) {
  return typeof value === "string" ? value : "";
}

function strOrNull(value: unknown) {
  return typeof value === "string" && value ? value : null;
}

function obj(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function parseDashboard(data: unknown): DashboardStats | null {
  if (!data || typeof data !== "object") return null;

  const row = data as Record<string, unknown>;
  const now = str(row.now);

  if (!now) return null;

  const today = obj(row.today);
  const month = obj(row.month);
  const pending = obj(row.pending);
  const low = obj(row.low_stock);

  return {
    now,
    today: { sales: num(today.sales), orders: num(today.orders) },
    month: { sales: num(month.sales), orders: num(month.orders) },
    pending: {
      count: num(pending.count),
      withProof: num(pending.with_proof),
      oldestAt: strOrNull(pending.oldest_at),
    },
    lowStock: {
      threshold: num(low.threshold) || LOW_STOCK_THRESHOLD,
      count: num(low.count),
      soldOutProducts: num(low.sold_out_products),
      items: list(low.items).map((entry) => {
        const item = obj(entry);

        return {
          productId: str(item.product_id),
          name: str(item.name),
          size: str(item.size),
          color: str(item.color),
          quantity: num(item.quantity),
          imageUrl: strOrNull(item.image_url),
        };
      }),
    },
    bestSellers: list(row.best_sellers).map((entry) => {
      const item = obj(entry);

      return {
        productId: strOrNull(item.product_id),
        name: str(item.name),
        units: num(item.units),
        imageUrl: strOrNull(item.image_url),
      };
    }),
  };
}

/* ---------- Textos ---------- */

export function plural(count: number, one: string, many: string) {
  return count === 1 ? one : many;
}

/** "hace 3 horas", "hace 2 días"… entre dos fechas ISO. */
export function ageLabel(fromIso: string | null, nowIso: string) {
  if (!fromIso) return null;

  const diff = new Date(nowIso).getTime() - new Date(fromIso).getTime();
  if (!Number.isFinite(diff) || diff < 0) return null;

  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return "hace menos de una hora";

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} ${plural(hours, "hora", "horas")}`;

  const days = Math.floor(hours / 24);
  return `hace ${days} ${plural(days, "día", "días")}`;
}

export function greetingFor(nowIso: string) {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: STORE_TIME_ZONE,
    }).format(new Date(nowIso))
  );

  if (hour < 12) return "Buenos días";
  if (hour < 19) return "Buenas tardes";
  return "Buenas noches";
}