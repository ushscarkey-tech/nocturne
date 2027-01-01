"use client";

import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { sfx } from "@/audio/sfx";
import { haptic } from "@/lib/haptics";

/**
 * primary: a piece of ticket stock.
 * secondary: lacquer with a hairline. ghost / quiet: lettering alone.
 * danger: the same hairline in the colour of a stop signal.
 */
type Variant = "primary" | "secondary" | "ghost" | "quiet" | "danger";
type Size = "lg" | "md" | "sm";

const BASE =
  "relative inline-flex items-center justify-center gap-2.5 whitespace-nowrap select-none transition-[opacity,background-color,border-color,color,transform] duration-200 active:scale-[0.985] active:opacity-85 disabled:pointer-events-none disabled:opacity-35";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-card text-ink font-medium rounded-[3px] hover:bg-[#f8f3e8] [.on-paper_&]:bg-ink [.on-paper_&]:text-[#f0eadd]",
  secondary: "border border-rule text-paper rounded-[3px] hover:border-lamp",
  ghost: "text-paper-dim hover:text-lamp",
  quiet: "text-paper-dim hover:text-lamp",
  danger: "border border-signal/55 text-signal rounded-[3px] hover:border-signal",
};

const SIZES: Record<Size, string> = {
  lg: "h-14 px-9 text-[1.0625rem]",
  md: "h-12 px-6 text-base",
  sm: "h-11 px-4 text-[0.9375rem]",
};

export function buttonClass(variant: Variant = "secondary", size: Size = "md", extra = "") {
  return `${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${extra}`;
}

/** What each kind of button sounds and feels like. */
export function pressFeel(variant: Variant) {
  haptic("press");
  sfx.play(variant === "primary" ? "clunk" : variant === "ghost" || variant === "quiet" ? "key" : "click", { volume: 0.5 });
}

export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  onClick,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return (
    <button
      type="button"
      className={buttonClass(variant, size, className)}
      onClick={(e) => {
        pressFeel(variant);
        onClick?.(e);
      }}
      {...rest}
    />
  );
}

export function ButtonLink({
  href,
  variant = "secondary",
  size = "md",
  className = "",
  children,
  onClick,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
  onClick?: () => void;
}) {
  return (
    <Link
      href={href}
      className={buttonClass(variant, size, className)}
      onClick={() => {
        pressFeel(variant);
        onClick?.();
      }}
    >
      {children}
    </Link>
  );
}
