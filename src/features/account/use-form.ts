"use client";

import { type FormEvent, useState } from "react";
import type { z } from "zod";
import { RequestError } from "@/lib/fetcher";

/** Checks a form against a schema, sends it, and keeps the errors to show next to each field. */
export function useForm<T extends z.ZodType>(
  schema: T,
  submit: (values: z.infer<T>, form: HTMLFormElement) => Promise<void>,
) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const result = schema.safeParse(Object.fromEntries(new FormData(form)));
    setMessage("");
    if (!result.success) {
      const found: Record<string, string> = {};
      for (const issue of result.error.issues) found[String(issue.path[0])] ??= issue.message;
      setErrors(found);
      const first = Object.keys(found)[0];
      if (first) (form.elements.namedItem(first) as HTMLElement | null)?.focus();
      return;
    }
    setErrors({});
    setPending(true);
    try {
      await submit(result.data, form);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Something failed. Please try again.");
      if (error instanceof RequestError) setErrors(error.fields);
    } finally {
      setPending(false);
    }
  }

  return { onSubmit, pending, message, errors };
}
