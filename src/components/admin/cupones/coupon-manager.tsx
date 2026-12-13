"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Check, Copy, Pencil, Plus, Ticket, Trash2 } from "lucide-react";
import ActionFeedbackModal from "@/components/admin/action-feedback-modal";
import ConfirmDialog from "@/components/admin/confirm-dialog";
import ToggleSwitch from "@/components/admin/toggle-switch";
import CouponFormDialog from "@/components/admin/cupones/coupon-form-dialog";
import { deleteCoupon, setCouponActive } from "@/lib/admin-coupon-actions";
import {
  STATUS_LABEL,
  STATUS_STYLE,
  type CouponView,
} from "@/lib/admin-coupons";

function CopyButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // El navegador no permitió copiar.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copiar el código ${code}`}
      className="flex h-11 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-sm font-medium hover:bg-muted"
    >
      {copied ? <Check size={16} /> : <Copy size={16} />}
      {copied ? "Copiado" : "Copiar"}
    </button>
  );
}

function CouponCard({
  coupon,
  onEdit,
  onDelete,
  onError,
}: {
  coupon: CouponView;
  onEdit: () => void;
  onDelete: () => void;
  onError: (message: string) => void;
}) {
  const [active, setActive] = useOptimistic(coupon.active);
  const [, startTransition] = useTransition();

  function toggle(next: boolean) {
    startTransition(async () => {
      setActive(next);

      const result = await setCouponActive(coupon.id, next);
      if (!result.ok) onError(result.error);
    });
  }

  const style = STATUS_STYLE[coupon.status];
  const percent = coupon.maxUses
    ? Math.min(100, Math.round((coupon.usesCount / coupon.maxUses) * 100))
    : 0;

  return (
    <li className="flex flex-col rounded-2xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-all font-mono text-xl font-bold tracking-wide">
            {coupon.code}
          </p>

          <span
            className={`mt-2 inline-flex h-8 items-center gap-2 rounded-full px-3 text-sm font-semibold ${style.bg}`}
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${style.dot}`}
            />
            {STATUS_LABEL[coupon.status]}
          </span>
        </div>

        <CopyButton code={coupon.code} />
      </div>

      <p className="mt-4 text-2xl font-bold">{coupon.discountLabel}</p>

      <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
        {coupon.conditions.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>

      <div className="mt-4">
        <p className="text-sm font-semibold">{coupon.usageLabel}</p>

        {coupon.maxUses !== null && (
          <div
            aria-hidden="true"
            className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${percent}%` }}
            />
          </div>
        )}
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-4">
        <div className="flex items-center gap-3">
          <ToggleSwitch
            checked={active}
            onChange={toggle}
            label={`Cupón ${coupon.code} activo`}
          />
          <span className="text-sm font-semibold">
            {active ? "Activo" : "Desactivado"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onEdit}
            className="flex h-11 items-center gap-1.5 rounded-xl border border-border px-4 text-sm font-semibold hover:bg-muted"
          >
            <Pencil size={16} />
            Editar
          </button>

          {coupon.usesCount === 0 && (
            <button
              type="button"
              onClick={onDelete}
              aria-label={`Eliminar el cupón ${coupon.code}`}
              className="flex h-11 w-11 items-center justify-center rounded-xl text-destructive hover:bg-destructive/10"
            >
              <Trash2 size={18} />
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

export default function CouponManager({ coupons }: { coupons: CouponView[] }) {
  const [editing, setEditing] = useState<CouponView | "new" | null>(null);
  const [removing, setRemoving] = useState<CouponView | null>(null);
  const [feedback, setFeedback] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [deleting, startDelete] = useTransition();

  function confirmDelete() {
    if (!removing) return;

    const target = removing;

    startDelete(async () => {
      const result = await deleteCoupon(target.id);

      setRemoving(null);
      setFeedback(
        result.ok
          ? { success: true, message: `Cupón ${target.code} eliminado.` }
          : { success: false, message: result.error }
      );
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Cupones</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Crea códigos de descuento para tus clientes.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEditing("new")}
          className="flex h-12 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
        >
          <Plus size={18} />
          Nuevo cupón
        </button>
      </div>
      {coupons.length === 0 ? (
        <section className="rounded-xl border border-border bg-card px-5 py-12 text-center">
          <Ticket className="mx-auto mb-4 text-muted-foreground" size={36} />

          <h2 className="font-semibold text-foreground">
            Aún no tienes cupones
          </h2>

          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Crea uno para ofrecer descuentos en tus lives o a tus mejores
            clientes.
          </p>

          <button
            type="button"
            onClick={() => setEditing("new")}
            className="mt-5 inline-flex h-12 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            <Plus size={18} />
            Crear mi primer cupón
          </button>
        </section>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {coupons.map((coupon) => (
            <CouponCard
              key={coupon.id}
              coupon={coupon}
              onEdit={() => setEditing(coupon)}
              onDelete={() => setRemoving(coupon)}
              onError={(message) => setFeedback({ success: false, message })}
            />
          ))}
        </ul>
      )}

      {editing && (
        <CouponFormDialog
          key={editing === "new" ? "new" : editing.id}
          coupon={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(message) => {
            setEditing(null);
            setFeedback({ success: true, message });
          }}
        />
      )}

      <ConfirmDialog
        open={removing !== null}
        destructive
        busy={deleting}
        title="¿Eliminar este cupón?"
        message={`Se borrará el cupón ${removing?.code ?? ""}. Esta acción no se puede deshacer.`}
        confirmLabel="Sí, eliminar"
        cancelLabel="Volver"
        onCancel={() => setRemoving(null)}
        onConfirm={confirmDelete}
      />

      <ActionFeedbackModal
        message={feedback?.message ?? ""}
        success={feedback?.success ?? true}
        onClose={() => setFeedback(null)}
      />
    </div>
  );
}