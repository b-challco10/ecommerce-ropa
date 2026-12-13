"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Image from "next/image";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MessageSquareText,
  Play,
  Ruler,
  Share2,
  Shirt,
  ShoppingBag,
  TriangleAlert,
  X,
  ZoomIn,
} from "lucide-react";
import { colorHex, compareSizes, normalize } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";
import { whatsappUrl } from "@/lib/contact";
import { useCart } from "@/components/tienda/cart-provider";
import { unitPrice } from "@/lib/pricing";

type Imagen = { image_url: string; position: number | null };

type Variante = {
  id: string;
  size: string;
  color: string;
  quantity_available: number;
  optional_price: number | null;
};

export type Producto = {
  id: string;
  name: string;
  price: number;
  sale_price: number | null;
  description: string | null;
  tiktok_video_url: string | null;
  images: Imagen[];
  variants: Variante[];
  whatsapp: string | null;
};

const LOW_STOCK = 3;

/* ---------- Piezas pequeñas ---------- */

function BotonCarrito({
  etiqueta,
  deshabilitado,
  onClick,
}: {
  etiqueta: string;
  deshabilitado: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={deshabilitado}
      className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-primary text-button text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
    >
      <ShoppingBag size={20} />
      {etiqueta}
    </button>
  );
}

function BotonWhatsApp({ href }: { href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-whatsapp text-button text-whatsapp-foreground transition hover:opacity-90"
    >
      <MessageSquareText size={20} />
      Preguntar por WhatsApp
    </a>
  );
}

/** true en celulares y tablets (pantallas táctiles); false en computadora. */
function useEsTactil() {
  return useSyncExternalStore(
    (alCambiar) => {
      const consulta = window.matchMedia("(pointer: coarse)");
      consulta.addEventListener("change", alCambiar);
      return () => consulta.removeEventListener("change", alCambiar);
    },
    () => window.matchMedia("(pointer: coarse)").matches,
    () => false,
  );
}

/** Tarjeta de video de TikTok. En computadora se incrusta al tocarla; en celular abre TikTok. */
function BloqueTikTok({ url }: { url: string }) {
  const [abierto, setAbierto] = useState(false);
  const esTactil = useEsTactil();

  // Solo se aceptan enlaces http(s).
  if (!/^https?:\/\//i.test(url)) return null;

  const videoId = url.match(/\/video\/(\d+)/)?.[1];

  const contenido = (
    <>
      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-background text-foreground">
        <Play size={22} className="fill-current" />
      </span>

      <span className="min-w-0">
        <span className="block text-base font-semibold text-foreground">
          Míralo puesto en TikTok
        </span>
        <span className="block text-small text-muted-foreground">
          Mira cómo se ve en video.
        </span>
      </span>
    </>
  );

  // Celulares, o enlaces que no se pueden incrustar (vm.tiktok.com): solo enlace.
  if (!videoId || esTactil) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4 hover:bg-muted"
      >
        {contenido}
      </a>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      {abierto ? (
        <div>
          <div className="mx-auto aspect-[9/16] w-full max-w-[325px] overflow-hidden rounded-xl bg-black">
            <iframe
              src={`https://www.tiktok.com/player/v1/${videoId}`}
              title="Video de TikTok del producto"
              loading="lazy"
              allow="autoplay; fullscreen; encrypted-media; picture-in-picture; accelerometer; gyroscope"
              allowFullScreen
              className="h-full w-full border-0"
            />
          </div>

          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 block text-center text-small text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            Abrir en TikTok
          </a>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAbierto(true)}
          className="flex w-full items-center gap-4 text-left"
        >
          {contenido}
        </button>
      )}
    </div>
  );
}

/* ---------- Componente principal ---------- */

export default function DetalleProducto({ producto }: { producto: Producto }) {
  const [indice, setIndice] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [guia, setGuia] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const touchInicio = useRef<number | null>(null);
  const { add } = useCart();

  /* ----- Fotos ----- */

  const imagenes = useMemo(
    () =>
      [...producto.images].sort(
        (a, b) => (a.position ?? 0) - (b.position ?? 0),
      ),
    [producto.images],
  );
  const total = imagenes.length;
  const hayVarias = total > 1;

  /* ----- Colores y tallas (agrupados sin importar mayúsculas ni tildes) ----- */

  const colores = useMemo(() => {
    const mapa = new Map<
      string,
      { key: string; name: string; hasStock: boolean }
    >();

    for (const v of producto.variants) {
      const key = normalize(v.color);
      if (!key) continue;

      const conStock = v.quantity_available > 0;
      const actual = mapa.get(key);

      if (!actual) {
        mapa.set(key, { key, name: v.color.trim(), hasStock: conStock });
      } else if (conStock) {
        actual.hasStock = true;
      }
    }

    return [...mapa.values()];
  }, [producto.variants]);

  const tallas = useMemo(() => {
    const mapa = new Map<string, { key: string; name: string }>();

    for (const v of producto.variants) {
      const key = normalize(v.size);
      if (key && !mapa.has(key)) mapa.set(key, { key, name: v.size.trim() });
    }

    return [...mapa.values()].sort((a, b) => compareSizes(a.name, b.name));
  }, [producto.variants]);

  const [colorKey, setColorKey] = useState(
    () => (colores.find((c) => c.hasStock) ?? colores[0])?.key ?? "",
  );
  const [tallaKey, setTallaKey] = useState(() =>
    tallas.length === 1 ? tallas[0].key : "",
  );

  /** Unidades disponibles de una combinación de color y talla. */
  function stockDe(color: string, talla: string) {
    return producto.variants
      .filter(
        (v) => normalize(v.color) === color && normalize(v.size) === talla,
      )
      .reduce((suma, v) => suma + Math.max(0, v.quantity_available), 0);
  }

  function elegirColor(key: string) {
    setColorKey(key);
    // Si la talla elegida no existe en este color, se limpia.
    if (tallaKey && stockDe(key, tallaKey) <= 0) setTallaKey("");
  }

  const colorSel = colores.find((c) => c.key === colorKey);
  const tallaSel = tallas.find((t) => t.key === tallaKey);
  const stock = tallaKey ? stockDe(colorKey, tallaKey) : 0;

  // Variante que se va a comprar: entre las que coinciden con el color y la
  // talla elegidos, la que tiene más unidades.
  const varianteElegida = tallaKey
    ? producto.variants
        .filter(
          (v) =>
            normalize(v.color) === colorKey &&
            normalize(v.size) === tallaKey &&
            v.quantity_available > 0,
        )
        .sort((a, b) => b.quantity_available - a.quantity_available)[0]
    : undefined;

  const agotado = !producto.variants.some((v) => v.quantity_available > 0);
  const pocasUnidades = stock > 0 && stock <= LOW_STOCK;
  const puedeAgregar = Boolean(varianteElegida);

  /* ----- Precio (igual que en el pedido: variante → oferta → normal) ----- */

  const precio = unitPrice(
    producto.price,
    producto.sale_price,
    varianteElegida?.optional_price,
  );
  const enOferta = precio < producto.price;
  const ahorro = producto.price - precio;

  const etiquetaBoton = agotado
    ? "Agotado"
    : !tallaKey
      ? "Elige tu talla"
      : `Agregar al carrito — ${formatPrice(precio)}`;

  /* ----- WhatsApp ----- */

  const partesMensaje = [
    `Hola, me interesa: ${producto.name}.`,
    `Precio: ${formatPrice(precio)}.`,
  ];
  if (colorSel) partesMensaje.push(`Color: ${colorSel.name}.`);
  if (tallaSel) partesMensaje.push(`Talla: ${tallaSel.name}.`);
  partesMensaje.push("¿Está disponible?");

  const waHref = producto.whatsapp
    ? whatsappUrl(producto.whatsapp, partesMensaje.join(" "))
    : null;

  /* ----- Acciones ----- */

  function agregarAlCarrito() {
    if (!varianteElegida) return;

    add(varianteElegida.id, 1, varianteElegida.quantity_available);
  }

  async function compartir() {
    try {
      if (navigator.share) {
        await navigator.share({
          title: producto.name,
          url: window.location.href,
        });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        setCopiado(true);
        setTimeout(() => setCopiado(false), 2000);
      }
    } catch {
      // El usuario canceló o el navegador no lo permitió.
    }
  }

  function mover(direccion: number) {
    if (total < 2) return;
    setIndice((actual) => (actual + direccion + total) % total);
  }

  function onTouchStart(event: React.TouchEvent) {
    touchInicio.current = event.touches[0].clientX;
  }

  function onTouchEnd(event: React.TouchEvent) {
    if (touchInicio.current === null) return;

    const diferencia = event.changedTouches[0].clientX - touchInicio.current;
    touchInicio.current = null;

    if (Math.abs(diferencia) > 40) mover(diferencia < 0 ? 1 : -1);
  }

  // Teclado y scroll mientras hay una ventana abierta (foto ampliada o guía).
  useEffect(() => {
    if (!zoom && !guia) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setZoom(false);
        setGuia(false);
      }
      if (zoom && total > 1 && event.key === "ArrowRight") {
        setIndice((i) => (i + 1) % total);
      }
      if (zoom && total > 1 && event.key === "ArrowLeft") {
        setIndice((i) => (i - 1 + total) % total);
      }
    }

    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = overflowAnterior;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [zoom, guia, total]);

  /* ---------- Pantalla ---------- */

  return (
    <>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-12">
        {/* ===== Galería ===== */}
        <div
          className={`min-w-0 lg:sticky lg:top-28 ${
            hayVarias
              ? "lg:grid lg:grid-cols-[88px_minmax(0,1fr)] lg:gap-4"
              : ""
          }`}
        >
          {/* Miniaturas (computadora) */}
          {hayVarias && (
            <div className="hidden flex-col gap-3 lg:flex">
              {imagenes.map((imagen, i) => (
                <button
                  key={`${imagen.image_url}-${i}`}
                  type="button"
                  onClick={() => setIndice(i)}
                  aria-label={`Ver foto ${i + 1}`}
                  aria-current={i === indice ? "true" : undefined}
                  className={`relative aspect-[3/4] overflow-hidden rounded-xl border-2 bg-card transition ${
                    i === indice
                      ? "border-primary"
                      : "border-transparent hover:border-border"
                  }`}
                >
                  <Image
                    src={imagen.image_url}
                    alt=""
                    fill
                    unoptimized
                    sizes="88px"
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          <div className="min-w-0">
            {/* Foto principal */}
            <div
              className="relative aspect-[3/4] touch-pan-y overflow-hidden rounded-2xl bg-card"
              onTouchStart={onTouchStart}
              onTouchEnd={onTouchEnd}
            >
              {total > 0 ? (
                <>
                  <Image
                    src={imagenes[indice].image_url}
                    alt={`${producto.name}, foto ${indice + 1}`}
                    fill
                    priority
                    unoptimized
                    sizes="(min-width: 1024px) 45vw, 100vw"
                    onClick={() => setZoom(true)}
                    className={`cursor-zoom-in object-cover ${
                      agotado ? "opacity-70" : ""
                    }`}
                  />

                  <button
                    type="button"
                    onClick={() => setZoom(true)}
                    aria-label="Ampliar foto"
                    className="absolute bottom-4 right-4 flex h-11 w-11 items-center justify-center rounded-full bg-background text-foreground shadow-md"
                  >
                    <ZoomIn size={20} />
                  </button>
                </>
              ) : (
                <div className="flex h-full items-center justify-center text-muted-foreground">
                  <Shirt size={56} strokeWidth={1.25} />
                </div>
              )}

              {agotado ? (
                <span className="absolute left-4 top-4 rounded-full bg-destructive px-3 py-1 text-small font-semibold text-destructive-foreground">
                  Agotado
                </span>
              ) : enOferta ? (
                <span className="absolute left-4 top-4 rounded-full bg-primary-tint px-3 py-1 text-small font-semibold text-primary">
                  Oferta
                </span>
              ) : null}
            </div>

            {/* Puntos (celular) */}
            {hayVarias && (
              <div className="mt-4 flex items-center justify-center gap-1 lg:hidden">
                {imagenes.map((imagen, i) => (
                  <button
                    key={`${imagen.image_url}-dot-${i}`}
                    type="button"
                    onClick={() => setIndice(i)}
                    aria-label={`Ver foto ${i + 1}`}
                    aria-current={i === indice ? "true" : undefined}
                    className="flex h-6 items-center px-0.5"
                  >
                    <span
                      className={`block h-2 rounded-full transition-all ${
                        i === indice
                          ? "w-6 bg-primary"
                          : "w-2 bg-muted-foreground/30"
                      }`}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ===== Información ===== */}
        <div className="flex min-w-0 flex-col gap-6">
          {/* Nombre y precio */}
          <div>
            <div className="flex items-start justify-between gap-4">
              <h1 className="text-title">{producto.name}</h1>

              <button
                type="button"
                onClick={compartir}
                aria-label={copiado ? "Enlace copiado" : "Compartir producto"}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {copiado ? <Check size={19} /> : <Share2 size={19} />}
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              <span
                className={`text-3xl font-bold ${
                  enOferta ? "text-primary" : "text-foreground"
                }`}
              >
                {formatPrice(precio)}
              </span>

              {enOferta && (
                <>
                  <span className="text-body text-muted-foreground line-through">
                    {formatPrice(producto.price)}
                  </span>
                  <span className="rounded-full bg-primary-tint px-3 py-1 text-small font-semibold text-primary">
                    Ahorras {formatPrice(ahorro)}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Color */}
          {colores.length > 0 && (
            <div>
              <p className="mb-3 text-body text-muted-foreground">
                Color:{" "}
                <span className="font-semibold text-foreground">
                  {colorSel?.name}
                </span>
              </p>

              <div className="flex flex-wrap gap-3">
                {colores.map((color) => {
                  const hex = colorHex(color.name);
                  const seleccionado = color.key === colorKey;

                  if (hex) {
                    return (
                      <button
                        key={color.key}
                        type="button"
                        onClick={() => elegirColor(color.key)}
                        disabled={!color.hasStock}
                        title={
                          color.hasStock
                            ? color.name
                            : `${color.name} (agotado)`
                        }
                        aria-label={`Color ${color.name}`}
                        aria-pressed={seleccionado}
                        className={`flex h-12 w-12 items-center justify-center rounded-full border-2 transition disabled:cursor-not-allowed disabled:opacity-35 ${
                          seleccionado
                            ? "border-primary"
                            : "border-transparent hover:border-border"
                        }`}
                      >
                        <span
                          className="block h-9 w-9 rounded-full border border-border"
                          style={{ backgroundColor: hex }}
                        />
                      </button>
                    );
                  }

                  return (
                    <button
                      key={color.key}
                      type="button"
                      onClick={() => elegirColor(color.key)}
                      disabled={!color.hasStock}
                      aria-pressed={seleccionado}
                      className={`h-12 rounded-full border px-5 text-base font-medium transition disabled:cursor-not-allowed disabled:opacity-35 ${
                        seleccionado
                          ? "border-primary text-primary ring-1 ring-primary"
                          : "border-border text-foreground hover:bg-muted"
                      }`}
                    >
                      {color.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Talla */}
          {tallas.length > 0 && (
            <div>
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="text-body text-muted-foreground">
                  Talla:{" "}
                  <span className="font-semibold text-foreground">
                    {tallaSel?.name ?? "elige una"}
                  </span>
                </p>

                {waHref && (
                  <button
                    type="button"
                    onClick={() => setGuia(true)}
                    className="flex items-center gap-1.5 text-small text-muted-foreground underline underline-offset-4 hover:text-foreground"
                  >
                    <Ruler size={16} />
                    Guía de tallas
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {tallas.map((talla) => {
                  const sinStock = stockDe(colorKey, talla.key) <= 0;
                  const seleccionada = talla.key === tallaKey;

                  return (
                    <button
                      key={talla.key}
                      type="button"
                      onClick={() => setTallaKey(talla.key)}
                      disabled={sinStock}
                      aria-pressed={seleccionada}
                      className={`h-12 min-w-14 rounded-xl border px-4 text-base font-medium transition disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:line-through ${
                        seleccionada
                          ? "border-primary text-primary ring-1 ring-primary"
                          : "border-border bg-background text-foreground hover:bg-muted"
                      }`}
                    >
                      {talla.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Pocas unidades */}
          {pocasUnidades && (
            <div
              role="status"
              className="flex items-center gap-3 rounded-xl bg-warning px-4 py-3 text-small font-semibold text-warning-foreground"
            >
              <TriangleAlert size={20} className="shrink-0" />
              Quedan pocas unidades (solo {stock}{" "}
              {stock === 1 ? "disponible" : "disponibles"})
            </div>
          )}

          {/* Botones (computadora) y WhatsApp */}
          <div className="flex flex-col gap-3">
            <div className="hidden lg:block">
              <BotonCarrito
                etiqueta={etiquetaBoton}
                deshabilitado={agotado || !puedeAgregar}
                onClick={agregarAlCarrito}
              />
            </div>

            {waHref && <BotonWhatsApp href={waHref} />}
          </div>

          {/* Video de TikTok */}
          {producto.tiktok_video_url && (
            <BloqueTikTok url={producto.tiktok_video_url} />
          )}

          {/* Descripción */}
          {producto.description && (
            <details
              open
              className="group rounded-2xl border border-border bg-card px-5 py-4"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between text-base font-semibold [&::-webkit-details-marker]:hidden">
                Descripción y materiales
                <ChevronDown
                  size={20}
                  className="transition-transform group-open:rotate-180"
                />
              </summary>

              <p className="mt-3 whitespace-pre-line text-body text-muted-foreground">
                {producto.description}
              </p>
            </details>
          )}
        </div>
      </div>

      {/* ===== Barra fija inferior (celular) ===== */}
      <div
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 px-4 pt-3 backdrop-blur lg:hidden"
        style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      >
        <BotonCarrito
          etiqueta={etiquetaBoton}
          deshabilitado={agotado || !puedeAgregar}
          onClick={agregarAlCarrito}
        />
      </div>

      {/* ===== Foto ampliada ===== */}
      {zoom && total > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Foto ampliada"
          onClick={() => setZoom(false)}
          className="fixed inset-0 z-[70] bg-black/90"
        >
          <button
            type="button"
            onClick={() => setZoom(false)}
            aria-label="Cerrar"
            className="absolute right-4 top-4 z-10 flex h-12 w-12 items-center justify-center rounded-full bg-background text-foreground"
          >
            <X size={22} />
          </button>

          <div className="relative h-full w-full p-4 sm:p-10">
            <Image
              src={imagenes[indice].image_url}
              alt={`${producto.name}, foto ${indice + 1}`}
              fill
              unoptimized
              sizes="100vw"
              className="object-contain"
            />
          </div>

          {hayVarias && (
            <>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  mover(-1);
                }}
                aria-label="Foto anterior"
                className="absolute left-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-background text-foreground"
              >
                <ChevronLeft size={24} />
              </button>

              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  mover(1);
                }}
                aria-label="Foto siguiente"
                className="absolute right-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-background text-foreground"
              >
                <ChevronRight size={24} />
              </button>
            </>
          )}
        </div>
      )}

      {/* ===== Guía de tallas ===== */}
      {guia && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Guía de tallas"
          onClick={() => setGuia(false)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-background p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Guía de tallas</h2>

              <button
                type="button"
                onClick={() => setGuia(false)}
                aria-label="Cerrar"
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-foreground"
              >
                <X size={20} />
              </button>
            </div>

            <p className="mt-4 text-body text-muted-foreground">
              Si tienes dudas sobre qué talla elegir, escríbenos por WhatsApp
              con tu altura y peso, y te orientamos antes de que hagas tu
              pedido.
            </p>

            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 flex h-12 items-center justify-center gap-2 rounded-xl bg-whatsapp text-button text-whatsapp-foreground"
              >
                <MessageSquareText size={20} />
                Consultar mi talla
              </a>
            )}
          </div>
        </div>
      )}
    </>
  );
}