import Link from "next/link";
import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition active:scale-[0.97] disabled:opacity-50";

const variants: Record<Variant, string> = {
  primary:
    "bg-gradient-to-b from-[#6f8bff] to-accent text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_10px_24px_-10px_rgb(74_108_240/0.8)] hover:brightness-105",
  secondary:
    "border border-white/70 bg-white/55 text-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.9)] backdrop-blur-xl hover:bg-white/80",
};

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  href?: string;
};

export default function Button({
  variant = "primary",
  href,
  className = "",
  children,
  ...rest
}: Props) {
  const classes = `${base} ${variants[variant]} ${className}`;

  if (href) {
    return (
      <Link href={href} className={classes}>
        {children}
      </Link>
    );
  }

  return (
    <button className={classes} {...rest}>
      {children}
    </button>
  );
}