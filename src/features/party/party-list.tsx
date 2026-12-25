"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FormMessage } from "@/components/ui/field";
import { RequireLogin } from "@/features/account/require-login";
import { request } from "@/lib/fetcher";
import { episodeLabel } from "@/shared/episodes";
import type { PartyListItem } from "@/shared/party";

const REFRESH_MS = 20_000;

export function PartyList() {
  return (
    <div className="page-x py-8">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Watch party</h1>
          <p className="mt-3 max-w-[60ch] text-ink-soft">
            Watch the same film at the same time. Open a title, press Watch party, and send your friends the link.
          </p>
        </div>
        <ButtonLink href="/library" variant="brand">
          Choose something to watch
        </ButtonLink>
      </div>
      <RequireLogin reason="Parties are for people with an account.">{() => <Parties />}</RequireLogin>
    </div>
  );
}

function Parties() {
  const [parties, setParties] = useState<PartyListItem[]>();
  const [error, setError] = useState("");

  useEffect(() => {
    const load = () => {
      if (document.visibilityState === "hidden") return;
      request<{ parties: PartyListItem[] }>("/api/parties").then(
        (data) => {
          setParties(data.parties);
          setError("");
        },
        (reason: Error) => setError(reason.message),
      );
    };
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  return (
    <section aria-labelledby="public-parties">
      <h2 id="public-parties" className="mb-5 text-xl font-semibold tracking-tight sm:text-2xl">
        Public parties
      </h2>
      <FormMessage>{error}</FormMessage>
      {!parties && !error && (
        <div aria-busy="true" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div key={item} className="aspect-video animate-pulse rounded-card bg-surface" />
          ))}
        </div>
      )}
      {parties?.length === 0 && (
        <EmptyState title="No public parties right now">
          Private parties don&apos;t show up here. If a friend invited you, open the link they sent.
        </EmptyState>
      )}
      <ul className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
        {parties?.map((party) => (
          <li key={party.code}>
            <Link href={`/party/${party.code}`} prefetch={false} className="group block rounded-card">
              <div className="relative aspect-video overflow-hidden rounded-card bg-raised">
                {party.backdrop && (
                  <Image
                    src={party.backdrop}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                    className="object-cover transition duration-300 group-hover:scale-[1.03]"
                  />
                )}
              </div>
              <p className="mt-3 font-semibold">{party.title}</p>
              <p className="mt-0.5 text-sm text-ink-mute">
                {[
                  episodeLabel(party.season, party.episode),
                  `Hosted by ${party.hostName}`,
                  party.memberCount === 1 ? "1 person" : `${party.memberCount} people`,
                ].filter(Boolean).join(" · ")}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
