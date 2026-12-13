"use client";

import { useState, type CSSProperties } from "react";
import { Pause, Play } from "lucide-react";

export type LedSeparator =
  | "destello"
  | "rombo"
  | "camiseta"
  | "flecha"
  | "cuadrado"
  | "corazon"
  | "ninguno";

type Props = {
  /** Mensajes que se desplazan. Si no se indican, se usan los de ejemplo. */
  messages?: string[];
  /** Símbolo que separa un mensaje de otro. */
  separator?: LedSeparator;
};

/** Mensajes de ejemplo. Más adelante pueden venir de "Mi tienda". */
const DEFAULT_MESSAGES = ["Envíos a todo el país", "Paga fácil con QR"];

const MAX_MESSAGES = 5;
const MAX_LENGTH = 100;
/** Cantidad mínima de caracteres por vuelta, para que no queden huecos. */
const MIN_LOOP_CHARS = 70;
/** Lo que ocupa cada separador (símbolo y espacios), medido en caracteres. */
const SEPARATOR_CHARS = 3.5;
/** Segundos por carácter: más alto = más lento. */
const SECONDS_PER_CHAR = 0.46;

/**
 * Dibujos de píxeles. Cada unidad es un LED del panel.
 * La altura es par (4, 6 u 8) para que el dibujo quede alineado con la
 * rejilla de puntos; con alturas impares se vería borroso.
 */
const ICONS = {
  destello: {
    w: 8,
    h: 8,
    d: "M3 0h2v2H3zM2 2h4v1H2zM0 3h8v2H0zM2 5h4v1H2zM3 6h2v2H3z",
  },
  rombo: {
    w: 6,
    h: 6,
    d: "M2 0h2v1H2zM1 1h4v1H1zM0 2h6v2H0zM1 4h4v1H1zM2 5h2v1H2z",
  },
  camiseta: {
    w: 8,
    h: 6,
    d: "M0 0h2v1H0zM6 0h2v1H6zM0 1h8v2H0zM1 3h6v3H1z",
  },
  flecha: {
    w: 4,
    h: 6,
    d: "M0 0h2v1H0zM1 1h2v1H1zM2 2h2v2H2zM1 4h2v1H1zM0 5h2v1H0z",
  },
  cuadrado: {
    w: 4,
    h: 4,
    d: "M0 0h4v4H0z",
  },
  corazon: {
    w: 7,
    h: 6,
    d: "M1 0h2v1H1zM4 0h2v1H4zM0 1h7v2H0zM1 3h5v1H1zM2 4h3v1H2zM3 5h1v1H3z",
  },
} as const;

function buildLoop(messages: string[]) {
  const clean = messages
    .map((message) => message.replace(/\s+/g, " ").trim().slice(0, MAX_LENGTH))
    .filter(Boolean)
    .slice(0, MAX_MESSAGES);

  if (clean.length === 0) return null;

  // Se repiten los mensajes hasta llenar una vuelta completa.
  const items: string[] = [];
  let weight = 0;

  while (weight < MIN_LOOP_CHARS) {
    for (const message of clean) {
      items.push(message);
      weight += message.length + SEPARATOR_CHARS;
    }
  }

  return { clean, items, seconds: Math.round(weight * SECONDS_PER_CHAR) };
}

function Separator({ kind }: { kind: keyof typeof ICONS }) {
  const icon = ICONS[kind];

  return (
    <svg
      className="led-icon"
      viewBox={`0 0 ${icon.w} ${icon.h}`}
      style={{
        width: `calc(var(--px) * ${icon.w})`,
        height: `calc(var(--px) * ${icon.h})`,
      }}
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      <path d={icon.d} />
    </svg>
  );
}

export default function AnnouncementBar({
  messages = DEFAULT_MESSAGES,
  separator = "destello",
}: Props) {
  const [paused, setPaused] = useState(false);
  const loop = buildLoop(messages);

  if (!loop) return null;

  const { clean, items, seconds } = loop;

  const group = items.map((message, index) => (
    <span key={index} className="led-item">
      {message}
      {separator !== "ninguno" && <Separator kind={separator} />}
    </span>
  ));

  return (
    <div
      className="led-banner"
      role="region"
      aria-label="Avisos de la tienda"
      data-paused={paused}
      style={{ "--led-duration": `${seconds}s` } as CSSProperties}
    >
      {/* Texto normal para lectores de pantalla */}
      <p className="sr-only">{clean.join(". ")}</p>

      {/* Versión animada */}
      <div className="led-screen" aria-hidden="true">
        <div className="led-track">
          {[0, 1, 2, 3].map((copy) => (
            <div key={copy} className="led-group">
              {group}
            </div>
          ))}
        </div>
      </div>

      {/* Versión fija para quien pide menos movimiento */}
      <p className="led-static" aria-hidden="true">
        {clean[0]}
      </p>

      <button
        type="button"
        className="led-pause"
        onClick={() => setPaused((value) => !value)}
        aria-label={
          paused
            ? "Reanudar los mensajes en movimiento"
            : "Pausar los mensajes en movimiento"
        }
      >
        {paused ? (
          <Play size={14} fill="currentColor" />
        ) : (
          <Pause size={14} fill="currentColor" />
        )}
      </button>
    </div>
  );
}