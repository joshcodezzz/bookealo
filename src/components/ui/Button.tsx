import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "glass";
type ButtonSize = "sm" | "md" | "lg";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  loading?: boolean;
  children: ReactNode;
};

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-onaccent hover:bg-accent2 active:scale-[0.97] disabled:opacity-35 disabled:hover:bg-accent",
  secondary:
    "border border-line bg-raised text-ink hover:bg-raised2 hover:border-line active:scale-[0.97] disabled:opacity-40",
  ghost:
    "bg-transparent text-sub hover:bg-ink/[0.06] hover:text-ink active:scale-[0.97] disabled:opacity-40",
  // Cristal líquido: pensado para ir encima de una foto o un fondo con color.
  glass: "bk-liquid text-white active:scale-[0.97] disabled:opacity-40",
  danger:
    "border border-bad/25 bg-bad/[0.14] text-bad hover:bg-bad/[0.22] active:scale-[0.97] disabled:opacity-40",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-11 px-4 text-[14px] rounded-full gap-1.5 sm:h-9 sm:text-[13px]",
  md: "h-11 px-6 text-[15px] rounded-full gap-2",
  lg: "h-12 px-7 text-[15px] rounded-full gap-2",
};

export function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  loading = false,
  disabled,
  className = "",
  children,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`bk-tx inline-flex cursor-pointer items-center justify-center font-medium disabled:cursor-not-allowed ${variantClasses[variant]} ${sizeClasses[size]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...props}
    >
      {loading && (
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}
