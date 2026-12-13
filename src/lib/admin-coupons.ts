import { z } from "zod";
import { UUID_RE } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { STORE_TIME_ZONE } from "@/lib/admin-orders";

/** Bolivia está en UTC-4 todo el año (no cambia de hora en verano). */
const STORE_UTC_OFFSET = "-04:00";

const CODE_RE = /^[A-Z0-9_-]{3,20}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_AMOUNT = 1_000_000;
const MAX_USES = 100_000;

export const COUPON_TYPES = ["porcentaje", "monto_fijo"] as const;
export type CouponType = (typeof COUPON_TYPES)[number];

/* ---------- Datos del formulario (los mismos en el navegador y el servidor) ---------- */

export const couponInputSchema = z.object({
  id: z.string().regex(UUID_RE).nullable(),
  code: z.string().max(40),
  type: z.enum(COUPON_TYPES),
  value: z.string().max(20),
  minimumPurchase: z.string().max(20),
  maxUses: z.string().max(10),
  startsOn: z.string().max(10),
  expiresOn: z.string().max(10),
  active: z.boolean(),
});

export type CouponInput = z.infer<typeof couponInputSchema>;
export type CouponFormValues = Omit<CouponInput, "id">;

export const EMPTY_COUPON_FORM: CouponFormValues = {
  code: "",
  type: "porcentaje",
  value: "",
  minimumPurchase: "",
  maxUses: "",
  startsOn: "",
  expiresOn: "",
  active: true,
};

export type CouponField =
  | "code"
  | "value"
  | "minimumPurchase"
  | "maxUses"
  | "startsOn"
  | "expiresOn";

export type CouponErrors = Partial<Record<CouponField, string>>;

export type CouponData = {
  code: string;
  type: CouponType;
  value: number;
  minimumPurchase: number;
  maxUses: number | null;
  startsAt: string | null;
  expiresAt: string | null;
  active: boolean;
};

/* ---------- Números y fechas ---------- */

/** "20", "20.5" o "20,50" → número (máx. 2 decimales). Otra cosa → null. */
function parseAmount(text: string): number | null {
  const clean = text.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;

  const number = Number(clean);
  return Number.isFinite(number) ? number : null;
}

function isRealDate(text: string) {
  if (!DATE_RE.test(text)) return false;

  const [year, month, day] = text.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function startOfDayIso(day: string) {
  return new Date(`${day}T00:00:00.000${STORE_UTC_OFFSET}`).toISOString();
}

function endOfDayIso(day: string) {
  return new Date(`${day}T23:59:59.999${STORE_UTC_OFFSET}`).toISOString();
}

/** Fecha guardada → "2026-12-31" (día en horario de la tienda) para el campo del formulario. */
function isoToDateInput(iso: string | null) {
  if (!iso) return "";

  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("en-CA", {
    timeZone: STORE_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function formatDay(iso: string) {
  return new Date(iso).toLocaleDateString("es-BO", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: STORE_TIME_ZONE,
  });
}

/**
 * Hora actual. Se llama solo en el servidor, después de `await io()`,
 * para que no entre en la versión prerenderizada de la página.
 */
export function currentTime() {
  return Date.now();
}

/* ---------- Validación (se usa en el navegador y, de forma definitiva, en el servidor) ---------- */

export function validateCoupon(
  input: CouponInput,
  context: { usesCount?: number } = {}
): { ok: true; data: CouponData } | { ok: false; errors: CouponErrors } {
  const errors: CouponErrors = {};

  const code = input.code.trim().toUpperCase();

  if (!CODE_RE.test(code)) {
    errors.code =
      "El código debe tener de 3 a 20 letras o números, sin espacios ni tildes.";
  }

  let value = 0;

  if (input.type === "porcentaje") {
    const text = input.value.trim();
    const percent = /^\d{1,3}$/.test(text) ? Number(text) : NaN;

    if (percent >= 1 && percent <= 100) {
      value = percent;
    } else {
      errors.value = "Escribe un porcentaje entre 1 y 100.";
    }
  } else {
    const amount = parseAmount(input.value);

    if (amount !== null && amount > 0 && amount <= MAX_AMOUNT) {
      value = amount;
    } else {
      errors.value = "Escribe un monto mayor a 0. Ejemplo: 20 o 20.50";
    }
  }

  let minimumPurchase = 0;
  const minText = input.minimumPurchase.trim();

  if (minText !== "") {
    const amount = parseAmount(minText);

    if (amount !== null && amount >= 0 && amount <= MAX_AMOUNT) {
      minimumPurchase = amount;
    } else {
      errors.minimumPurchase = "Escribe un monto válido. Ejemplo: 100";
    }
  }

  let maxUses: number | null = null;
  const maxText = input.maxUses.trim();

  if (maxText !== "") {
    const uses = /^\d{1,6}$/.test(maxText) ? Number(maxText) : NaN;

    if (!(uses >= 1 && uses <= MAX_USES)) {
      errors.maxUses =
        "Escribe un número entero mayor a 0, o déjalo vacío para usos ilimitados.";
    } else if (context.usesCount !== undefined && uses < context.usesCount) {
      errors.maxUses = `Este cupón ya se usó ${context.usesCount} ${
        context.usesCount === 1 ? "vez" : "veces"
      }. El límite no puede ser menor.`;
    } else {
      maxUses = uses;
    }
  }

  const startsOn = input.startsOn.trim();
  const expiresOn = input.expiresOn.trim();

  if (startsOn !== "" && !isRealDate(startsOn)) {
    errors.startsOn = "La fecha no es válida.";
  }

  if (expiresOn !== "" && !isRealDate(expiresOn)) {
    errors.expiresOn = "La fecha no es válida.";
  }

  if (
    !errors.startsOn &&
    !errors.expiresOn &&
    startsOn !== "" &&
    expiresOn !== "" &&
    expiresOn < startsOn
  ) {
    errors.expiresOn =
      "El vencimiento debe ser igual o posterior a la fecha de inicio.";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    data: {
      code,
      type: input.type,
      value,
      minimumPurchase,
      maxUses,
      startsAt: startsOn ? startOfDayIso(startsOn) : null,
      expiresAt: expiresOn ? endOfDayIso(expiresOn) : null,
      active: input.active,
    },
  };
}

/* ---------- Cómo se muestra cada cupón ---------- */

export type CouponStatus =
  | "active"
  | "disabled"
  | "expired"
  | "scheduled"
  | "exhausted";

export const STATUS_LABEL: Record<CouponStatus, string> = {
  active: "Activo",
  disabled: "Desactivado",
  expired: "Vencido",
  scheduled: "Aún no empieza",
  exhausted: "Usos agotados",
};

export const STATUS_STYLE: Record<CouponStatus, { dot: string; bg: string }> = {
  active: { dot: "bg-success", bg: "bg-success/15" },
  disabled: { dot: "bg-muted-foreground", bg: "bg-muted" },
  expired: { dot: "bg-destructive", bg: "bg-destructive/15" },
  scheduled: { dot: "bg-info", bg: "bg-info/15" },
  exhausted: { dot: "bg-warning", bg: "bg-warning/20" },
};

const STATUS_RANK: Record<CouponStatus, number> = {
  active: 0,
  scheduled: 1,
  exhausted: 2,
  expired: 3,
  disabled: 4,
};

export type CouponRow = {
  id: string;
  code: string;
  discount_type: CouponType;
  discount_value: number | string;
  minimum_purchase: number | string;
  max_uses: number | null;
  uses_count: number;
  starts_at: string | null;
  expires_at: string | null;
  show_in_store: boolean;
  created_at: string;
};

export type CouponView = {
  id: string;
  code: string;
  active: boolean;
  status: CouponStatus;
  discountLabel: string;
  conditions: string[];
  usesCount: number;
  maxUses: number | null;
  usageLabel: string;
  form: CouponFormValues;
};

/** Mismas reglas que las funciones SQL del checkout. */
function statusOf(row: CouponRow, nowMs: number): CouponStatus {
  if (!row.show_in_store) return "disabled";

  if (row.expires_at && new Date(row.expires_at).getTime() <= nowMs) {
    return "expired";
  }

  if (row.max_uses !== null && row.uses_count >= row.max_uses) {
    return "exhausted";
  }

  if (row.starts_at && new Date(row.starts_at).getTime() > nowMs) {
    return "scheduled";
  }

  return "active";
}

function toCouponView(row: CouponRow, nowMs: number): CouponView {
  const value = Number(row.discount_value);
  const minimum = Number(row.minimum_purchase);
  const uses = Number(row.uses_count);

  const conditions = [
    minimum > 0
      ? `Compra mínima: ${formatPrice(minimum)}`
      : "Sin compra mínima",
  ];

  if (row.starts_at && row.expires_at) {
    conditions.push(
      `Del ${formatDay(row.starts_at)} al ${formatDay(row.expires_at)}`
    );
  } else if (row.starts_at) {
    conditions.push(`Desde el ${formatDay(row.starts_at)}`);
  } else if (row.expires_at) {
    conditions.push(`Hasta el ${formatDay(row.expires_at)}`);
  } else {
    conditions.push("Sin fecha de vencimiento");
  }

  const usageLabel =
    row.max_uses !== null
      ? `${uses} de ${row.max_uses} ${row.max_uses === 1 ? "uso" : "usos"}`
      : uses === 0
        ? "Sin usos todavía"
        : `${uses} ${uses === 1 ? "uso" : "usos"}`;

  return {
    id: row.id,
    code: row.code,
    active: row.show_in_store,
    status: statusOf(row, nowMs),
    discountLabel:
      row.discount_type === "porcentaje"
        ? `${value}% de descuento`
        : `${formatPrice(value)} de descuento`,
    conditions,
    usesCount: uses,
    maxUses: row.max_uses,
    usageLabel,
    form: {
      code: row.code,
      type: row.discount_type,
      value: String(value),
      minimumPurchase: minimum > 0 ? String(minimum) : "",
      maxUses: row.max_uses === null ? "" : String(row.max_uses),
      startsOn: isoToDateInput(row.starts_at),
      expiresOn: isoToDateInput(row.expires_at),
      active: row.show_in_store,
    },
  };
}

/** Los que se pueden usar van primero; dentro de cada grupo, los más nuevos arriba. */
export function buildCouponViews(rows: CouponRow[], nowMs: number) {
  return rows
    .map((row) => toCouponView(row, nowMs))
    .sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status]);
}