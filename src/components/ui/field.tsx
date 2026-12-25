import { type ComponentProps, type ReactNode, useId } from "react";

const control =
  "w-full rounded-lg border border-line bg-surface px-3.5 text-base text-ink transition-colors " +
  "placeholder:text-ink-mute hover:border-ink-mute aria-invalid:border-brand-soft";

type Shared = { label: string; hint?: string; error?: string };

function Wrapper({ id, label, hint, error, children }: Shared & { id: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {(error || hint) && (
        <p id={`${id}-note`} className={`text-sm ${error ? "text-brand-soft" : "text-ink-mute"}`}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

export function Field({ label, hint, error, ...props }: Shared & ComponentProps<"input">) {
  const id = useId();
  return (
    <Wrapper id={id} label={label} hint={hint} error={error}>
      <input
        id={id}
        className={`${control} min-h-11`}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-note` : undefined}
        {...props}
      />
    </Wrapper>
  );
}

export function TextArea({ label, hint, error, ...props }: Shared & ComponentProps<"textarea">) {
  const id = useId();
  return (
    <Wrapper id={id} label={label} hint={hint} error={error}>
      <textarea
        id={id}
        className={`${control} min-h-28 py-2.5`}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-note` : undefined}
        {...props}
      />
    </Wrapper>
  );
}

export function FormMessage({ tone = "error", children }: { tone?: "error" | "success"; children?: ReactNode }) {
  return (
    <div role={tone === "error" ? "alert" : "status"} aria-live="polite">
      {children && (
        <p
          className={`rounded-lg px-3.5 py-2.5 text-sm ${tone === "error" ? "bg-brand/15 text-brand-soft" : "bg-success/10 text-success"}`}
        >
          {children}
        </p>
      )}
    </div>
  );
}
