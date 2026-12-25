import Link from "next/link";
import type { ComponentProps } from "react";

const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold " +
  "whitespace-nowrap transition duration-200 active:scale-[0.98] " +
  "disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50";

const variants = {
  primary: "bg-ink text-canvas hover:bg-ink-soft",
  brand: "bg-brand text-white hover:bg-brand-strong",
  secondary: "bg-white/12 text-ink backdrop-blur-md hover:bg-white/20",
  quiet: "text-ink-soft hover:bg-white/8 hover:text-ink",
  danger: "text-brand-soft hover:bg-brand/15",
};

type Variant = keyof typeof variants;
const classes = (variant: Variant, className = "") => `${base} ${variants[variant]} ${className}`;

export function Button({
  variant = "primary",
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant?: Variant }) {
  return <button type={type} className={classes(variant, className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={classes(variant, className)} {...props} />;
}

/** `label` is required because the button shows only an icon. */
export function IconButton({
  label,
  className = "",
  ...props
}: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-grid size-11 shrink-0 place-items-center rounded-full text-xl text-ink-soft transition duration-200 hover:bg-white/10 hover:text-ink active:scale-95 disabled:pointer-events-none disabled:opacity-40 ${className}`}
      {...props}
    />
  );
}
