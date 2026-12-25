"use client";

import { type ComponentProps, useEffect, useState } from "react";
import { Button } from "./button";

const ASK_MS = 4000;

/** Needs a second press, for actions that cannot be undone. */
export function ConfirmButton({
  question,
  onConfirm,
  children,
  ...props
}: Omit<ComponentProps<typeof Button>, "onClick"> & { question: string; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (!asking) return;
    const timer = setTimeout(() => setAsking(false), ASK_MS);
    return () => clearTimeout(timer);
  }, [asking]);

  return (
    <Button
      {...props}
      aria-label={asking ? question : props["aria-label"]}
      onClick={() => {
        setAsking(!asking);
        if (asking) onConfirm();
      }}
    >
      {asking ? question : children}
    </Button>
  );
}
