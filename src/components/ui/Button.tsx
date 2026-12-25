import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "quiet" | "danger";
type Size = "lg" | "md" | "sm";

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-lg font-semibold whitespace-nowrap transition-[background-color,color,opacity] duration-150 disabled:pointer-events-none disabled:opacity-40 select-none";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-lamp text-night-950 hover:bg-[#ffd566] active:bg-lamp-dim",
  secondary: "bg-night-700 text-paper hover:bg-rule active:bg-night-800",
  ghost: "text-paper-dim hover:text-paper hover:bg-night-800",
  quiet: "text-paper-dim hover:text-paper hover:bg-night-700",
  danger: "bg-signal/15 text-signal hover:bg-signal/25",
};

const SIZES: Record<Size, string> = {
  lg: "h-14 px-7 text-[1.0625rem]",
  md: "h-11 px-5 text-[0.9375rem]",
  sm: "h-10 px-3.5 text-sm",
};

export function buttonClass(variant: Variant = "secondary", size: Size = "md", extra = "") {
  return `${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${extra}`;
}

export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return <button type="button" className={buttonClass(variant, size, className)} {...rest} />;
}

export function ButtonLink({
  href,
  variant = "secondary",
  size = "md",
  className = "",
  children,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)}>
      {children}
    </Link>
  );
}
