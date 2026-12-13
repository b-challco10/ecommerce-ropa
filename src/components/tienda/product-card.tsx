import Image from "next/image";
import Link from "next/link";
import { Shirt } from "lucide-react";
import { formatPrice } from "@/lib/format";

type Props = {
  id: string;
  name: string;
  price: number;
  salePrice?: number | null;
  imageUrl?: string | null;
  isNew?: boolean;
  soldOut?: boolean;
  /** La primera imagen visible de la página puede cargarse con prioridad. */
  priority?: boolean;
};

export default function ProductCard({
  id,
  name,
  price,
  salePrice,
  imageUrl,
  isNew = false,
  soldOut = false,
  priority = false,
}: Props) {
const hasOffer =
  salePrice !== null &&
  salePrice !== undefined &&
  salePrice > 0 &&
  salePrice < price;

  return (
    <Link href={`/producto/${id}`} className="group block">
      {/* Foto */}
      <div className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-card">
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={name}
            fill
            unoptimized
            priority={priority}
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className={`object-cover transition duration-300 group-hover:scale-105 ${
              soldOut ? "opacity-60" : ""
            }`}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <Shirt size={40} strokeWidth={1.5} />
          </div>
        )}

        {/* Etiqueta: solo una a la vez, por prioridad */}
        {soldOut ? (
          <span className="absolute left-3 top-3 rounded-full bg-destructive px-3 py-1 text-sm font-semibold text-destructive-foreground">
            Agotado
          </span>
        ) : hasOffer ? (
          <span className="absolute left-3 top-3 rounded-full bg-primary-tint px-3 py-1 text-sm font-semibold text-primary">
            Oferta
          </span>
        ) : isNew ? (
          <span className="absolute left-3 top-3 rounded-full bg-primary-tint px-3 py-1 text-sm font-semibold text-primary">
            Nuevo
          </span>
        ) : null}
      </div>

      {/* Datos */}
      <div className="mt-3">
        <h3
          className={`line-clamp-2 text-base font-semibold leading-snug ${
            soldOut ? "text-muted-foreground" : "text-foreground"
          }`}
        >
          {name}
        </h3>

        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
          {hasOffer ? (
            <>
              <span className="text-lg font-bold text-primary">
                {formatPrice(salePrice)}
              </span>
              <span className="text-sm text-muted-foreground line-through">
                {formatPrice(price)}
              </span>
            </>
          ) : (
            <span
              className={`text-lg font-bold ${
                soldOut ? "text-muted-foreground" : "text-foreground"
              }`}
            >
              {formatPrice(price)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}