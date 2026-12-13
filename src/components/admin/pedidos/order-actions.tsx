"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import ActionFeedbackModal from "@/components/admin/action-feedback-modal";
import ConfirmDialog from "@/components/admin/confirm-dialog";
import { changeOrderStatus } from "@/lib/admin-order-actions";
import type { TargetStatus } from "@/lib/admin-orders";
import type { OrderStatus } from "@/lib/orders";

type Props = {
  orderId: string;
  status: OrderStatus;
  shippingMethod: string;
  hasProof: boolean;
};

type Step = { target: TargetStatus; label: string; success: string };

/** Siguiente paso del pedido (un solo toque). */
function nextStep(status: OrderStatus, method: string): Step | null {
  switch (status) {
    case "por_confirmar_pago":
      return {
        target: "pagado",
        label: "Confirmar pago",
        success: "Pago confirmado. El pedido ahora está Pagado.",
      };
    case "pagado":
      return method === "recojo"
        ? {
            target: "enviado",
            label: "Marcar listo para recoger",
            success: "El pedido quedó listo para recoger.",
          }
        : {
            target: "enviado",
            label: "Marcar como enviado",
            success: "El pedido fue marcado como enviado.",
          };
    case "enviado":
      return {
        target: "entregado",
        label: "Marcar como entregado",
        success: "El pedido fue marcado como entregado.",
      };
    default:
      return null;
  }
}

export default function OrderActions({
  orderId,
  status,
  shippingMethod,
  hasProof,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [busy, setBusy] = useState<TargetStatus | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [feedback, setFeedback] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  const step = nextStep(status, shippingMethod);
  const canCancel =
    status === "por_confirmar_pago" ||
    status === "pagado" ||
    status === "enviado";
  const isRejection = status === "por_confirmar_pago";

  function run(target: TargetStatus, success: string, note?: string) {
    setBusy(target);

    startTransition(async () => {
      const result = await changeOrderStatus(orderId, target, note ?? null);

      setFeedback(
        result.ok
          ? { success: true, message: success }
          : { success: false, message: result.error }
      );
      setBusy(null);
      // También si falló: así se ve el estado real del pedido.
      router.refresh();
    });
  }

  if (!step && !canCancel) {
    return (
      <p className="text-sm text-muted-foreground">
        Este pedido ya está cerrado: su estado no se puede cambiar.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {step && (
        <button
          type="button"
          onClick={() => run(step.target, step.success)}
          disabled={isPending}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
        >
          {busy === step.target && (
            <LoaderCircle size={18} className="animate-spin" />
          )}
          {step.label}
        </button>
      )}

      {canCancel && (
        <button
          type="button"
          onClick={() => setConfirmingCancel(true)}
          disabled={isPending}
          className="flex h-12 w-full items-center justify-center rounded-xl border border-destructive text-sm font-semibold text-destructive transition hover:bg-destructive/10 disabled:opacity-60"
        >
          {isRejection ? "Rechazar pago" : "Cancelar pedido"}
        </button>
      )}

      {status === "por_confirmar_pago" && (
        <div className="space-y-1.5 text-xs text-muted-foreground">
          {!hasProof && (
            <p>
              Todavía no subió comprobante. Puedes confirmar igual si ya
              verificaste el pago por otro medio.
            </p>
          )}
          <p>
            Si el comprobante no se entiende, pídele uno nuevo por WhatsApp en
            vez de rechazar el pago.
          </p>
        </div>
      )}

      <ConfirmDialog
        open={confirmingCancel}
        destructive
        busy={isPending}
        title={
          isRejection
            ? "¿Rechazar el pago y cancelar el pedido?"
            : "¿Cancelar este pedido?"
        }
        message={
          status === "enviado"
            ? "El pedido pasará a Cancelado y las unidades volverán al stock. Como ya fue enviado, revisa que el stock quede correcto. Esta acción no se puede deshacer."
            : "El pedido pasará a Cancelado y las unidades volverán al stock (el cupón también queda libre). Esta acción no se puede deshacer."
        }
        noteLabel="Motivo (opcional)"
        confirmLabel={isRejection ? "Sí, rechazar y cancelar" : "Sí, cancelar pedido"}
        cancelLabel="Volver"
        onCancel={() => setConfirmingCancel(false)}
        onConfirm={(note) => {
          setConfirmingCancel(false);
          run(
            "cancelado",
            isRejection
              ? "Pago rechazado y pedido cancelado. Las unidades volvieron al stock."
              : "Pedido cancelado. Las unidades volvieron al stock.",
            isRejection && !note.trim() ? "Pago rechazado." : note
          );
        }}
      />

      <ActionFeedbackModal
        message={feedback?.message ?? ""}
        success={feedback?.success ?? true}
        onClose={() => setFeedback(null)}
      />
    </div>
  );
}