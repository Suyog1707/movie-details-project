"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { FormMessage, TextArea } from "@/components/ui/field";
import { useForm } from "@/features/account/use-form";
import { useUser } from "@/features/account/user-provider";
import { request } from "@/lib/fetcher";
import { loginHref } from "@/lib/safe-next";
import { reviewSchema } from "@/shared/schemas";
import type { MediaType, Review } from "@/shared/types";

type Answer = { reviews: Review[] };
const dateFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" });

export function ReviewSection({ type, id }: { type: MediaType; id: number }) {
  const { user } = useUser();
  const pathname = usePathname();
  const path = `/api/reviews/${type}/${id}`;
  const [reviews, setReviews] = useState<Review[]>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    request<Answer>(path, { signal: controller.signal })
      .then((data) => setReviews(data.reviews))
      .catch((reason: Error) => !controller.signal.aborted && setError(reason.message));
    return () => controller.abort();
  }, [path]);

  const own = reviews?.find((review) => review.author.id === user?.id);

  async function remove() {
    setPending(true);
    setError("");
    try {
      setReviews((await request<Answer>(path, { method: "DELETE" })).reviews);
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="page-x">
      <h2 className="mb-5 text-xl font-semibold tracking-tight sm:text-2xl">Reviews</h2>
      <div className="grid max-w-3xl gap-8">
        <FormMessage>{error}</FormMessage>
        {user ? (
          reviews && <ReviewForm key={own?.id ?? "new"} path={path} own={own} onSaved={setReviews} />
        ) : (
          <p className="text-ink-soft">
            <Link href={loginHref(pathname)} className="font-semibold text-ink underline underline-offset-4">
              Log in
            </Link>{" "}
            to write a review.
          </p>
        )}
        {reviews?.length === 0 && <p className="text-ink-mute">No reviews yet.</p>}
        <ul className="grid gap-7">
          {reviews?.map((review) => (
            <li key={review.id} className="flex gap-4">
              <Avatar name={review.author.name} seed={review.author.id} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-baseline gap-x-3 text-sm">
                  <span className="font-semibold">{review.author.name}</span>
                  <time dateTime={review.createdAt} className="text-ink-mute">
                    {dateFormat.format(new Date(review.createdAt))}
                  </time>
                </p>
                <p className="mt-1.5 max-w-[65ch] wrap-anywhere whitespace-pre-line text-ink-soft">{review.content}</p>
                {review === own && (
                  <Button variant="danger" onClick={remove} disabled={pending} className="mt-1 -ml-5">
                    Delete my review
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function ReviewForm({ path, own, onSaved }: { path: string; own?: Review; onSaved: (reviews: Review[]) => void }) {
  const form = useForm(reviewSchema, async (values) => {
    onSaved((await request<Answer>(path, { method: "PUT", body: values })).reviews);
  });
  return (
    <form onSubmit={form.onSubmit} noValidate className="grid gap-3">
      <TextArea
        label={own ? "Edit your review" : "Write a review"}
        name="content"
        defaultValue={own?.content}
        maxLength={2000}
        error={form.errors.content}
      />
      {form.message && !form.errors.content && <FormMessage>{form.message}</FormMessage>}
      <Button type="submit" variant="secondary" disabled={form.pending} className="justify-self-start">
        {form.pending ? "Saving…" : own ? "Save changes" : "Post review"}
      </Button>
    </form>
  );
}
