
"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";

type Props = {
  compact?: boolean;
  autoFocus?: boolean;
};

export default function CatalogSearch({
  compact = false,
  autoFocus = false,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const queryString = searchParams.toString();
  const currentSearch = searchParams.get("buscar") ?? "";

  const [search, setSearch] = useState(currentSearch);
  const [hasInteracted, setHasInteracted] = useState(false);
  const firstRender = useRef(true);

  useEffect(() => {
    setSearch(currentSearch);
    setHasInteracted(false);
  }, [currentSearch]);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }

    if (!hasInteracted) return;

    const timeout = setTimeout(() => {
      const params = new URLSearchParams(
        pathname === "/catalogo" ? queryString : ""
      );

      const value = search.trim();
params.delete("mostrar");
      if (value) {
        params.set("buscar", value);
      } else {
        params.delete("buscar");
      }

      const query = params.toString();
      const newUrl = query ? `/catalogo?${query}` : "/catalogo";

      if (pathname !== "/catalogo" || query !== queryString) {
        router.replace(newUrl, { scroll: false });
      }

      setHasInteracted(false);
    }, 300);

    return () => clearTimeout(timeout);
  }, [search, hasInteracted, pathname, queryString, router]);

  return (
    <div className={`flex h-12 w-full items-center gap-3 rounded-xl border border-border bg-muted px-4 ${compact ? "w-full" : ""}`}>
      <Search size={19} className="shrink-0 text-muted-foreground" />

      <input
        type="search"
        autoFocus={autoFocus}
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
          setHasInteracted(true);
        }}
        placeholder="Buscar prendas..."
        aria-label="Buscar productos"
        className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
      />
    </div>
  );
}
