import Link from "next/link";
import { buildHref, colorHex, normalize, type CatalogParams } from "@/lib/catalog";

type Props = {
  params: CatalogParams;
  categories: { id: string; name: string; slug: string; count: number }[];
  sizes: string[];
  colors: string[];
};

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-3 text-small font-semibold text-muted-foreground">
      {children}
    </h3>
  );
}

export default function CatalogFilters({
  params,
  categories,
  sizes,
  colors,
}: Props) {
  const selectedSize = params.talla ? normalize(params.talla) : "";
  const selectedColor = params.color ? normalize(params.color) : "";

  return (
    <div className="space-y-7">
      {/* Categoría */}
      {categories.length > 0 && (
        <section>
          <SectionTitle>Categoría</SectionTitle>

          <div className="space-y-2">
            {categories.map((category) => {
              const selected = params.categoria === category.slug;

              return (
                <Link
                  key={category.id}
                  href={buildHref(params, {
                    categoria: selected ? null : category.slug,
                  })}
                  scroll={false}
                  aria-current={selected ? "true" : undefined}
                  className={`flex h-12 items-center justify-between rounded-xl border px-4 text-base font-medium transition-colors ${
                    selected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-foreground hover:bg-muted"
                  }`}
                >
                  <span className="truncate">{category.name}</span>
                  <span
                    className={`ml-3 text-small ${
                      selected
                        ? "text-primary-foreground/80"
                        : "text-muted-foreground"
                    }`}
                  >
                    {category.count}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Talla */}
      {sizes.length > 0 && (
        <section>
          <SectionTitle>Talla</SectionTitle>

          <div className="flex flex-wrap gap-2">
            {sizes.map((size) => {
              const selected = normalize(size) === selectedSize;

              return (
                <Link
                  key={size}
                  href={buildHref(params, { talla: selected ? null : size })}
                  scroll={false}
                  aria-current={selected ? "true" : undefined}
                  className={`flex h-12 min-w-12 items-center justify-center rounded-xl border px-3 text-base font-medium transition-colors ${
                    selected
                      ? "border-primary text-primary ring-1 ring-primary"
                      : "border-border bg-background text-foreground hover:bg-muted"
                  }`}
                >
                  {size}
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Color */}
      {colors.length > 0 && (
        <section>
          <SectionTitle>Color</SectionTitle>

          <div className="flex flex-wrap gap-3">
            {colors.map((color) => {
              const selected = normalize(color) === selectedColor;
              const hex = colorHex(color);
              const href = buildHref(params, {
                color: selected ? null : color,
              });

              // Color reconocido: círculo.
              if (hex) {
                return (
                  <Link
                    key={color}
                    href={href}
                    scroll={false}
                    title={color}
                    aria-label={`Color ${color}`}
                    aria-current={selected ? "true" : undefined}
                    className={`flex h-11 w-11 items-center justify-center rounded-full border-2 transition-colors ${
                      selected
                        ? "border-primary"
                        : "border-transparent hover:border-border"
                    }`}
                  >
                    <span
                      className="block h-8 w-8 rounded-full border border-border"
                      style={{ backgroundColor: hex }}
                    />
                  </Link>
                );
              }

              // Color desconocido: botón con el nombre.
              return (
                <Link
                  key={color}
                  href={href}
                  scroll={false}
                  aria-current={selected ? "true" : undefined}
                  className={`flex h-11 items-center rounded-full border px-4 text-small font-medium transition-colors ${
                    selected
                      ? "border-primary text-primary ring-1 ring-primary"
                      : "border-border bg-background text-foreground hover:bg-muted"
                  }`}
                >
                  {color}
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}