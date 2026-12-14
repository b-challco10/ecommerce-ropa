"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { Bookmark, Check, Copy, MessageSquareText } from "lucide-react";

type Props = {
  open: boolean;
  buyerName: string;
  code: string;
  shippingMethod: "envio" | "recojo";
  whatsappHref: string | null;
  onClose: () => void;
};

/* ---------- Nombre para el saludo ---------- */

/** Primer nombre con buena presentación: "maria" o "MARIA" → "Maria". */
export function friendlyName(fullName: string) {
  const first = fullName.trim().split(/\s+/)[0] ?? "";
  if (!first) return "";

  const clean = first.slice(0, 20);
  const lower = clean.toLocaleLowerCase("es");
  const upper = clean.toLocaleUpperCase("es");

  // Si ya viene bien escrito ("María", "McKenzie"), se respeta.
  if (clean !== lower && clean !== upper) return clean;

  return lower.charAt(0).toLocaleUpperCase("es") + lower.slice(1);
}

/* ---------- Confeti (posiciones fijas, sin Math.random) ---------- */

const COLORS = [
  "var(--primary)",
  "var(--success)",
  "var(--warning)",
  "var(--info)",
];

function makePieces(count: number) {
  let seed = 20260214;

  // Generador determinista: las piezas siempre caen igual.
  const next = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  return Array.from({ length: count }, (_, id) => {
    const round = next() > 0.55;
    const size = 6 + Math.round(next() * 5);

    return {
      id,
      left: Math.round(next() * 100),
      delay: Math.round(next() * 800) / 1000,
      duration: 2.4 + Math.round(next() * 15) / 10,
      drift: Math.round((next() - 0.5) * 140),
      spin: Math.round((next() > 0.5 ? 1 : -1) * (360 + next() * 720)),
      width: size,
      height: round ? size : Math.round(size * 1.7),
      round,
      color: COLORS[Math.floor(next() * COLORS.length)],
    };
  });
}

const PIECES = makePieces(30);

/* ---------- Piezas ---------- */

/** Recuadro destacado con el código del pedido y cómo usarlo después. */
function CodeCard({ code }: { code: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setStatus("copied");
      setTimeout(() => setStatus("idle"), 2500);
    } catch {
      setStatus("failed");
    }
  }

  return (
    <div className="rounded-2xl border-2 border-primary bg-primary-tint p-4 text-left">
      <p className="flex items-center gap-2 text-base font-bold text-primary">
        <Bookmark size={18} aria-hidden="true" />
        Guarda tu código de pedido
      </p>

      {/* Un toque selecciona el código completo */}
      <p className="mt-3 select-all break-all rounded-xl bg-background px-4 py-3 text-center font-mono text-2xl font-bold tracking-wider">
        {code}
      </p>

      <button
        type="button"
        onClick={copy}
        className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-button text-primary-foreground transition hover:opacity-90"
      >
        {status === "copied" ? <Check size={18} /> : <Copy size={18} />}
        {status === "copied" ? "¡Código copiado!" : "Copiar código"}
      </button>

      <span role="status" className="sr-only">
        {status === "copied" ? "Código copiado" : ""}
      </span>

      {status === "failed" && (
        <p className="mt-2 text-small font-medium text-destructive">
          No pudimos copiarlo. Toma una captura de pantalla o anótalo.
        </p>
      )}

      <p className="mt-3 text-small">
        Lo necesitarás, junto con tu número de teléfono, para ver el estado de
        tu pedido más tarde. Entra a <strong>«Seguir pedido»</strong> en el
        menú de la tienda.
      </p>
    </div>
  );
}

function Steps({ method }: { method: "envio" | "recojo" }) {
  const steps = [
    "Revisamos tu comprobante",
    "Confirmamos tu pago",
    method === "recojo"
      ? "Lo dejamos listo para que lo recojas"
      : "Preparamos y enviamos tu pedido",
  ];

  return (
    <div className="rounded-xl bg-card p-4 text-left">
      <p className="text-small font-semibold text-muted-foreground">
        Qué sigue
      </p>

      <ol className="mt-3 space-y-3">
        {steps.map((step, index) => (
          <li key={step} className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-tint text-small font-bold text-primary"
            >
              {index + 1}
            </span>
            <span className="text-base font-medium">{step}</span>
          </li>
        ))}
      </ol>

      <p className="mt-3 text-small text-muted-foreground">
        Verás cada avance en el estado de tu pedido.
      </p>
    </div>
  );
}

/* ---------- Ventana festiva ---------- */

export default function PurchaseCelebration(props: Props) {
  // Se monta solo al abrir: así la animación empieza de cero cada vez.
  if (!props.open) return null;

  return <Body {...props} />;
}

function Body({
  buyerName,
  code,
  shippingMethod,
  whatsappHref,
  onClose,
}: Props) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);

  const name = friendlyName(buyerName);

  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";
    panelRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }

      if (event.key !== "Tab") return;

      // El foco se queda dentro de la ventana.
      const nodes = panelRef.current?.querySelectorAll<HTMLElement>(
        "a[href], button:not([disabled])"
      );

      if (!nodes || nodes.length === 0) return;

      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || active === panelRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus?.();
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-[80] flex animate-in items-center justify-center bg-black/60 p-4 duration-200 fade-in"
      onClick={() => onClose()}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-md animate-in overflow-y-auto rounded-2xl bg-background p-6 text-center shadow-2xl outline-none duration-200 fade-in zoom-in-95"
      >
        <span className="celebrate-pop mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-success/15 text-success">
          <svg
            viewBox="0 0 24 24"
            width="44"
            height="44"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path
              className="celebrate-check"
              pathLength={1}
              d="M5 12.5l4.5 4.5L19 7.5"
            />
          </svg>
        </span>

        <h2 id={titleId} className="mt-5 break-words text-2xl font-bold">
          ¡Gracias por tu compra{name ? `, ${name}` : ""}!
        </h2>

        <p className="mt-2 text-base">
          Recibimos tu comprobante y estamos verificando tu pago. Tu compra
          queda confirmada cuando el vendedor lo apruebe.
        </p>

        <div className="mt-5">
          <CodeCard code={code} />
        </div>

        <div className="mt-4">
          <Steps method={shippingMethod} />
        </div>

        <div className="mt-6 space-y-3">
          {whatsappHref && (
            <>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-whatsapp text-button text-whatsapp-foreground transition hover:opacity-90"
              >
                <MessageSquareText size={20} />
                Avisar por WhatsApp
              </a>

              <p className="text-small text-muted-foreground">
                Si quieres, avísale al vendedor para que revise tu pago cuanto
                antes.
              </p>
            </>
          )}

          <button
            type="button"
            onClick={() => onClose()}
            className={`flex h-14 w-full items-center justify-center rounded-xl text-button transition hover:opacity-90 ${
              whatsappHref
                ? "border border-border bg-background hover:bg-muted"
                : "bg-primary text-primary-foreground"
            }`}
          >
            Ver mi pedido
          </button>
        </div>
      </div>

      {/* Confeti: decorativo, no recibe toques */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {PIECES.map((piece) => (
          <span
            key={piece.id}
            className="confetti-piece"
            style={
              {
                left: `${piece.left}%`,
                width: piece.width,
                height: piece.height,
                background: piece.color,
                borderRadius: piece.round ? "9999px" : "2px",
                animationDelay: `${piece.delay}s`,
                animationDuration: `${piece.duration}s`,
                "--drift": `${piece.drift}px`,
                "--spin": `${piece.spin}deg`,
              } as CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
}