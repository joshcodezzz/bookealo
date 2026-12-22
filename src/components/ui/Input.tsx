import type { InputHTMLAttributes } from "react";

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  hint?: string;
  error?: string;
};

export function Input({
  label,
  hint,
  error,
  id,
  className = "",
  ...props
}: InputProps) {
  return (
    <div className="space-y-2">
      {label && (
        <label
          htmlFor={id}
          className="block text-[13px] font-medium text-ink/80"
        >
          {label}
        </label>
      )}
      <input
        id={id}
        className={`h-12 w-full rounded-[14px] border bg-raised px-4 text-[15px] text-ink placeholder-sub outline-none transition duration-300 focus:border-line2 focus:bg-raised2 disabled:opacity-45 ${
          error ? "border-bad/60" : "border-line"
        } ${className}`}
        {...props}
      />
      {error ? (
        <p className="text-xs font-medium text-bad">{error}</p>
      ) : hint ? (
        <p className="text-xs text-sub">{hint}</p>
      ) : null}
    </div>
  );
}
