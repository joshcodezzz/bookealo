"use client";

import type { FormEvent, Ref } from "react";

type SearchFieldProps = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onFocus?: () => void;
  ref?: Ref<HTMLInputElement>;
  placeholder?: string;
};

/** La caja de búsqueda: grande, una sola, con el botón adentro. */
export function SearchField({ value, onChange, onSubmit, onFocus, ref, placeholder = "¿Qué necesitas y cuándo?" }: SearchFieldProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };
  return (
    <form role="search" onSubmit={submit} className="relative">
      <input
        ref={ref}
        type="search"
        name="q"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onFocus={onFocus}
        placeholder={placeholder}
        aria-label="¿Qué necesitas y cuándo?"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        maxLength={160}
        className="search-field h-[64px] w-full rounded-[18px] bg-panel pl-6 pr-[70px] text-[18px] text-ink shadow-[0_18px_50px_-12px_rgb(5_10_40/0.5)] outline-none ring-1 ring-line placeholder:text-sub focus:ring-2 focus:ring-ink min-[900px]:h-[72px] min-[900px]:pl-7 min-[900px]:text-[20px]"
      />
      <button type="submit" aria-label="Buscar" className="bk-cta absolute right-2 top-2 h-12 w-12 !rounded-[12px] min-[900px]:h-14 min-[900px]:w-14">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4.5 4.5" />
        </svg>
      </button>
    </form>
  );
}
