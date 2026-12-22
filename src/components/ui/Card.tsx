import type { HTMLAttributes, ReactNode } from "react";

type CardProps = HTMLAttributes<HTMLDivElement> & {
  variant?: "default" | "glass" | "surface";
  children: ReactNode;
};

const variantMap = {
  default: "bg-panel border border-line",
  glass: "bk-glass",
  surface: "bg-raised border border-line",
};

export function Card({
  variant = "default",
  className = "",
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={`rounded-[20px] ${variantMap[variant]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
