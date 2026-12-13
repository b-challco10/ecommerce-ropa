"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";
import { LoaderCircle, TriangleAlert, X } from "lucide-react";
import ToggleSwitch from "@/components/admin/toggle-switch";
import { saveCoupon } from "@/lib/admin-coupon-actions";
import {
  EMPTY_COUPON_FORM,
  validateCoupon,
  type CouponErrors,
  type CouponField,
  type CouponFormValues,
  type CouponInput,
  type CouponView,
} from "@/lib/admin-coupons";

type Props = {
  /** null = cupón nuevo. */
  coupon: CouponView | null;
  onClose: () => void;
  onSaved: (message: string) => void;
};

const FIELD_ORDER: CouponField[] = [
  "code",
  "value",
  "minimumPurchase",
  "maxUses",
  "startsOn",
  "expiresOn",
];

const FIELD_ID: Record<CouponField, string> = {
  code: "cp-code",
  value: "cp-value",
  minimumPurchase: "cp-min",
  maxUses: "cp-max",
  startsOn: "cp-starts",
  expiresOn: "cp-expires",
};

const inputClass = (invalid: boolean) =>
  `h-12 w-full rounded-xl border bg-background px-4 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60 ${
    invalid ? "border-destructive" : "border-border"
  }`;

function Field({
  id,
  label,
  error,
  hint,
  action,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
        {action}
      </div>

      {children}

      {error ? (
        <p id={`${id}-error`} className="mt-2 text-sm text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-2 text-sm text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

export default function CouponFormDialog({ coupon, onClose, onSaved }: Props) {
  const titleId = useId();
  const formId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const busyRef = useRef(false);

  const [values, setValues] = useState<CouponFormValues>(
    coupon?.form ?? EMPTY_COUPON_FORM
  );
  const [errors, setErrors] = useState<CouponErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();

  const codeLocked = Boolean(coupon && coupon.usesCount > 0);
  const isPercent = values.type === "porcentaje";

  useEffect(() => {
    closeRef.current = onClose;
    busyRef.current = busy;
  });

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    // Cupón nuevo: el cursor entra al código. Al editar, no se abre el teclado.
    if (coupon) panelRef.current?.focus();
    else document.getElementById(FIELD_ID.code)?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !busyRef.current) {
        event.preventDefault();
        closeRef.current();
      }
    }

    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus?.();
    };
  }, [coupon]);

  function set<K extends keyof CouponFormValues>(
    key: K,
    value: CouponFormValues[K]
  ) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function showErrors(next: CouponErrors) {
    setErrors(next);
    setFormError(null);

    const first = FIELD_ORDER.find((key) => next[key]);
    if (first) document.getElementById(FIELD_ID[first])?.focus();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;

    const payload: CouponInput = { id: coupon?.id ?? null, ...values };
    const check = validateCoupon(payload, {
      usesCount: coupon?.usesCount ?? 0,
    });

    if (!check.ok) {
      showErrors(check.errors);
      return;
    }

    setErrors({});
    setFormError(null);

    startTransition(async () => {
      try {
        const result = await saveCoupon(payload);

        if (result.ok) {
          onSaved(result.message);
          return;
        }

        if (result.fieldErrors && Object.keys(result.fieldErrors).length > 0) {
          showErrors(result.fieldErrors);
        } else {
          setFormError(result.error);
        }
      } catch {
        setFormError(
          "No pudimos guardar el cupón. Revisa tu conexión e intenta de nuevo."
        );
      }
    });
  }

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/50 sm:items-center sm:p-4">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="flex max-h-[94dvh] w-full flex-col rounded-t-2xl bg-card text-card-foreground shadow-2xl outline-none sm:max-w-lg sm:rounded-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <h2 id={titleId} className="text-lg font-bold">
            {coupon ? "Editar cupón" : "Nuevo cupón"}
          </h2>

          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Cerrar"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted disabled:opacity-50"
          >
            <X size={22} />
          </button>
        </div>

        <form
          id={formId}
          onSubmit={submit}
          noValidate
          className="flex-1 space-y-5 overflow-y-auto px-5 py-5"
        >
          <Field
            id={FIELD_ID.code}
            label="Código"
            error={errors.code}
          >
            <input
              id={FIELD_ID.code}
              type="text"
              value={values.code}
              onChange={(event) =>
                set(
                  "code",
                  event.target.value
                    .toUpperCase()
                    .replace(/[^A-Z0-9_-]/g, "")
                    .slice(0, 20)
                )
              }
              disabled={codeLocked}
              maxLength={20}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="VERANO10"
              aria-invalid={Boolean(errors.code)}
              aria-describedby={errors.code ? `${FIELD_ID.code}-error` : undefined}
              className={`${inputClass(Boolean(errors.code))} font-mono tracking-wide`}
            />
          </Field>

          <fieldset>
            <legend className="mb-2 text-sm font-semibold">
              Tipo de descuento
            </legend>

            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  ["porcentaje", "Porcentaje", "Ej: 10% menos"],
                  ["monto_fijo", "Monto fijo", "Ej: Bs 20 menos"],
                ] as const
              ).map(([type, title, example]) => (
                <label key={type} className="block cursor-pointer">
                  <input
                    type="radio"
                    name="coupon-type"
                    value={type}
                    checked={values.type === type}
                    onChange={() => {
                      set("type", type);
                      setErrors((current) => ({ ...current, value: undefined }));
                    }}
                    className="peer sr-only"
                  />

                  <span className="block rounded-xl border border-border bg-background p-3 text-center peer-checked:border-primary peer-checked:ring-1 peer-checked:ring-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                    <span className="block text-base font-semibold">
                      {title}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {example}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <Field
            id={FIELD_ID.value}
            label={isPercent ? "Porcentaje de descuento" : "Monto de descuento"}
            error={errors.value}
          >
            <div className="relative">
              <input
                id={FIELD_ID.value}
                type="text"
                inputMode={isPercent ? "numeric" : "decimal"}
                value={values.value}
                onChange={(event) =>
                  set(
                    "value",
                    isPercent
                      ? event.target.value.replace(/\D/g, "").slice(0, 3)
                      : event.target.value.replace(/[^\d.,]/g, "").slice(0, 10)
                  )
                }
                autoComplete="off"
                placeholder={isPercent ? "10" : "20"}
                aria-invalid={Boolean(errors.value)}
                aria-describedby={
                  errors.value ? `${FIELD_ID.value}-error` : undefined
                }
                className={`${inputClass(Boolean(errors.value))} pr-14`}
              />

              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-base font-semibold text-muted-foreground"
              >
                {isPercent ? "%" : "Bs"}
              </span>
            </div>
          </Field>

          <Field
            id={FIELD_ID.minimumPurchase}
            label="Compra mínima (opcional)"
            error={errors.minimumPurchase}
          >
            <div className="relative">
              <input
                id={FIELD_ID.minimumPurchase}
                type="text"
                inputMode="decimal"
                value={values.minimumPurchase}
                onChange={(event) =>
                  set(
                    "minimumPurchase",
                    event.target.value.replace(/[^\d.,]/g, "").slice(0, 10)
                  )
                }
                autoComplete="off"
                placeholder="Sin mínimo"
                aria-invalid={Boolean(errors.minimumPurchase)}
                aria-describedby={
                  errors.minimumPurchase
                    ? `${FIELD_ID.minimumPurchase}-error`
                    : undefined
                }
                className={`${inputClass(Boolean(errors.minimumPurchase))} pr-14`}
              />

              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-base font-semibold text-muted-foreground"
              >
                Bs
              </span>
            </div>
          </Field>

          <Field
            id={FIELD_ID.maxUses}
            label="Límite de usos (opcional)"
            error={errors.maxUses}
            hint={
              coupon && coupon.usesCount > 0
                ? `Ya se usó ${coupon.usesCount} ${coupon.usesCount === 1 ? "vez" : "veces"}. Déjalo vacío para usos ilimitados.`
                : "Cuántas veces se puede usar en total. Vacío = sin límite."
            }
          >
            <input
              id={FIELD_ID.maxUses}
              type="text"
              inputMode="numeric"
              value={values.maxUses}
              onChange={(event) =>
                set("maxUses", event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              autoComplete="off"
              placeholder="Sin límite"
              aria-invalid={Boolean(errors.maxUses)}
              aria-describedby={
                errors.maxUses ? `${FIELD_ID.maxUses}-error` : undefined
              }
              className={inputClass(Boolean(errors.maxUses))}
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              id={FIELD_ID.startsOn}
              label="Empieza el (opcional)"
              error={errors.startsOn}
              action={
                values.startsOn ? (
                  <button
                    type="button"
                    onClick={() => set("startsOn", "")}
                    className="text-sm font-medium text-primary hover:underline"
                  >
                    Quitar
                  </button>
                ) : null
              }
            >
              <input
                id={FIELD_ID.startsOn}
                type="date"
                value={values.startsOn}
                onChange={(event) => set("startsOn", event.target.value)}
                aria-invalid={Boolean(errors.startsOn)}
                aria-describedby={
                  errors.startsOn ? `${FIELD_ID.startsOn}-error` : undefined
                }
                className={inputClass(Boolean(errors.startsOn))}
              />
            </Field>

            <Field
              id={FIELD_ID.expiresOn}
              label="Vence el (opcional)"
              error={errors.expiresOn}
              action={
                values.expiresOn ? (
                  <button
                    type="button"
                    onClick={() => set("expiresOn", "")}
                    className="text-sm font-medium text-primary hover:underline"
                  >
                    Quitar
                  </button>
                ) : null
              }
            >
              <input
                id={FIELD_ID.expiresOn}
                type="date"
                value={values.expiresOn}
                onChange={(event) => set("expiresOn", event.target.value)}
                aria-invalid={Boolean(errors.expiresOn)}
                aria-describedby={
                  errors.expiresOn ? `${FIELD_ID.expiresOn}-error` : undefined
                }
                className={inputClass(Boolean(errors.expiresOn))}
              />
            </Field>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-background p-4">
            <div className="min-w-0">
              <p className="text-base font-semibold">Cupón activo</p>
            </div>

            <ToggleSwitch
              checked={values.active}
              onChange={(next) => set("active", next)}
              label="Cupón activo"
            />
          </div>

          {formError && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-destructive p-3 text-sm font-medium text-destructive"
            >
              <TriangleAlert size={18} className="mt-0.5 shrink-0" />
              {formError}
            </p>
          )}
        </form>

        <div
          className="flex gap-3 border-t border-border px-5 pt-4"
          style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
        >
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="flex h-12 flex-1 items-center justify-center rounded-xl border border-border text-sm font-semibold hover:bg-muted disabled:opacity-50"
          >
            Cancelar
          </button>

          <button
            type="submit"
            form={formId}
            disabled={busy}
            className="flex h-12 flex-[2] items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
          >
            {busy && <LoaderCircle size={18} className="animate-spin" />}
            {coupon ? "Guardar cambios" : "Crear cupón"}
          </button>
        </div>
      </div>
    </div>
  );
}