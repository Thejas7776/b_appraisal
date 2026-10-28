
import type { ReactNode, ButtonHTMLAttributes } from "react";

type ActionButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  variant?: "primary" | "secondary" | "danger";
  fullWidthOnMobile?: boolean;
};

const variantStyles = {
  primary:
    "bg-blue-950 text-white shadow-sm hover:bg-blue-900 active:bg-blue-950",
  secondary:
    "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
  danger:
    "bg-red-600 text-white hover:bg-red-700 active:bg-red-800",
};

export default function ActionButton({
  children,
  variant = "primary",
  fullWidthOnMobile = false,
  className = "",
  type = "button",
  ...props
}: ActionButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={`inline-flex min-h-11 items-center justify-center rounded-xl px-5 py-3 text-sm font-semibold transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
        fullWidthOnMobile ? "w-full sm:w-auto" : "w-full sm:w-auto"
      } ${variantStyles[variant]} ${className}`}
    >
      {children}
    </button>
  );
}
