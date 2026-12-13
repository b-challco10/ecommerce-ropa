"use client";

import {
  useEffect,
  useId,
  useOptimistic,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent,
} from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown } from "lucide-react";

type Option = { value: string; label: string; href: string };

type Props = {
  value: string;
  options: Option[];
  className?: string;
};

export default function CatalogSort({ value, options, className = "" }: Props) {
  const router = useRouter();
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  // El texto cambia al instante y se corrige solo si la navegación falla.
  const [current, setCurrent] = useOptimistic(value);
  const [, startTransition] = useTransition();

  const currentIndex = Math.max(
    0,
    options.findIndex((option) => option.value === current)
  );
  const currentOption = options[currentIndex];

  // Al abrir, el foco pasa a la lista para poder usar el teclado.
  useEffect(() => {
    if (open) listRef.current?.focus();
  }, [open]);

  // Cierra el menú al tocar fuera.
  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }

    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  if (!currentOption) return null;

  function openMenu() {
    setActive(currentIndex);
    setOpen(true);
  }

  function choose(option: Option) {
    setOpen(false);
    buttonRef.current?.focus();

    if (option.value === current) return;

    startTransition(() => {
      setCurrent(option.value);
      router.push(option.href, { scroll: false });
    });
  }

  function onButtonKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      openMenu();
    }
  }

  function onListKeyDown(event: KeyboardEvent<HTMLUListElement>) {
    const last = options.length - 1;

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setActive((index) => (index >= last ? 0 : index + 1));
        break;
      case "ArrowUp":
        event.preventDefault();
        setActive((index) => (index <= 0 ? last : index - 1));
        break;
      case "Home":
        event.preventDefault();
        setActive(0);
        break;
      case "End":
        event.preventDefault();
        setActive(last);
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        choose(options[active] ?? currentOption);
        break;
      case "Escape":
        event.preventDefault();
        setOpen(false);
        buttonRef.current?.focus();
        break;
      case "Tab":
        setOpen(false);
        break;
    }
  }

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onButtonKeyDown}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-label={`Ordenar productos. Opción actual: ${currentOption.label}`}
        className={`flex h-12 w-full items-center justify-between gap-3 rounded-xl border bg-muted pl-4 pr-3 text-left text-base font-medium text-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring ${
          open ? "border-primary ring-1 ring-primary" : "border-border"
        }`}
      >
        <span className="truncate">{currentOption.label}</span>

        <ChevronDown
          size={18}
          aria-hidden="true"
          className={`shrink-0 text-muted-foreground transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <ul
          ref={listRef}
          id={`${id}-list`}
          role="listbox"
          tabIndex={-1}
          aria-label="Ordenar productos"
          aria-activedescendant={`${id}-opt-${active}`}
          onKeyDown={onListKeyDown}
          className="absolute right-0 top-full z-30 mt-2 w-max min-w-full max-w-[calc(100vw-2rem)] origin-top-right animate-in rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-xl outline-none duration-100 fade-in zoom-in-95"
        >
          {options.map((option, index) => {
            const selected = option.value === current;

            return (
              <li
                key={option.value}
                id={`${id}-opt-${index}`}
                role="option"
                aria-selected={selected}
                onClick={() => choose(option)}
                onPointerMove={() => setActive(index)}
                className={`flex h-12 cursor-pointer items-center justify-between gap-6 rounded-lg px-3 text-base ${
                  selected ? "font-semibold text-primary" : "font-medium"
                } ${index === active ? "bg-muted" : ""}`}
              >
                <span>{option.label}</span>
                {selected && (
                  <Check size={18} aria-hidden="true" className="shrink-0" />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}