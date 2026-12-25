"use client";

import { type FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, FormMessage, TextArea } from "@/components/ui/field";
import { RequireLogin } from "@/features/account/require-login";
import { request } from "@/lib/fetcher";
import { formatLimits, type SeasonLimit } from "@/shared/availability";
import { typeLabel } from "@/shared/media";
import type { MediaType } from "@/shared/types";

type AdminTitle = { type: MediaType; id: number; title: string; year: string; limits: SeasonLimit[] };
type AddResult = { added: number; failed: string[]; titles: AdminTitle[] };

export function AdminTitles() {
  return (
    <RequireLogin reason="Only admins can manage titles.">
      {(user) =>
        user.isAdmin ? (
          <Manager />
        ) : (
          <div className="page-x py-12">
            <EmptyState title="Admins only">
              Your account can&apos;t manage titles. Admins are set with ADMIN_USERNAMES in the site settings.
            </EmptyState>
          </div>
        )
      }
    </RequireLogin>
  );
}

function Manager() {
  const [titles, setTitles] = useState<AdminTitle[]>();
  const [text, setText] = useState("");
  const [filter, setFilter] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<AddResult>();

  useEffect(() => {
    request<{ titles: AdminTitle[] }>("/api/admin/titles")
      .then((data) => setTitles(data.titles))
      .catch((reason: Error) => setError(reason.message));
  }, []);

  async function run(work: () => Promise<void>) {
    setPending(true);
    setError("");
    try {
      await work();
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setPending(false);
    }
  }

  function add(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      const data = await request<AddResult>("/api/admin/titles", { method: "POST", body: { text } });
      setTitles(data.titles);
      setResult(data);
      if (data.failed.length === 0) setText("");
    });
  }

  const remove = ({ type, id }: AdminTitle) =>
    run(async () => {
      const data = await request<{ titles: AdminTitle[] }>("/api/admin/titles", { method: "DELETE", body: { type, id } });
      setTitles(data.titles);
      setResult(undefined);
    });

  const query = filter.trim().toLowerCase();
  const shown = titles?.filter((item) => item.title.toLowerCase().includes(query) || String(item.id) === query);

  return (
    <div className="page-x grid grid-cols-[minmax(0,1fr)] gap-10 py-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-16">
      <div>
        <h1 className="text-4xl font-bold tracking-tight">Manage titles</h1>
        <p className="mt-3 text-ink-soft">
          List the titles your video server has. The Play button appears only on these. Add only titles you own or have
          the rights to stream.
        </p>
        <form onSubmit={add} className="mt-8 grid gap-4">
          <TextArea
            label="Add titles, one per line"
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={6}
            className="min-h-40 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 font-mono text-sm placeholder:text-ink-mute"
            placeholder={"movie 1001\ntv 2001\ntv 2002 1, 2:4"}
            hint="Use TMDB IDs. “tv 2002 1, 2:4” means season 1, and season 2 up to episode 4."
          />
          <Button type="submit" variant="brand" disabled={pending || !text.trim()} className="justify-self-start">
            {pending ? "Working…" : "Add titles"}
          </Button>
        </form>
        <div className="mt-5 grid gap-3">
          <FormMessage>{error}</FormMessage>
          {result && result.added > 0 && (
            <FormMessage tone="success">
              {result.added} {result.added === 1 ? "title" : "titles"} added.
            </FormMessage>
          )}
          {result && result.failed.length > 0 && (
            <div role="alert" className="rounded-lg bg-brand/15 px-4 py-3 text-sm text-brand-soft">
              <p className="font-semibold">Not added:</p>
              <ul className="mt-1 list-disc pl-5">
                {result.failed.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-xl font-semibold">{titles ? `${titles.length} on your server` : "On your server"}</h2>
          <Field label="Find a title" type="search" value={filter} onChange={(event) => setFilter(event.target.value)} />
        </div>
        {titles?.length === 0 && <EmptyState title="No titles yet">Add your first one with the form.</EmptyState>}
        <ul className="divide-y divide-line">
          {shown?.map((item) => (
            <li key={`${item.type}-${item.id}`} className="flex items-center gap-4 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">
                  {item.title} <span className="font-normal text-ink-mute">{item.year}</span>
                </p>
                <p className="text-sm text-ink-mute">
                  {typeLabel(item.type)} <span className="tabular-nums">{item.id}</span>
                  {item.type === "tv" && ` · ${formatLimits(item.limits)}`}
                </p>
              </div>
              <Button variant="danger" disabled={pending} onClick={() => remove(item)} aria-label={`Remove ${item.title}`}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
