"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PiLockSimpleFill } from "react-icons/pi";
import { EmptyState } from "@/components/ui/empty-state";
import { FormMessage } from "@/components/ui/field";
import { RequireLogin } from "@/features/account/require-login";
import { useUser } from "@/features/account/user-provider";
import { request } from "@/lib/fetcher";
import { episodeLabel } from "@/shared/episodes";
import type { PartyListItem } from "@/shared/party";
import { CreateRoom } from "./create-room";

const REFRESH_MS = 20_000;

export function PartyList() {
  const { user } = useUser();
  return (
    <div className="page-x py-8">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Watch party</h1>
          <p className="mt-3 max-w-[60ch] text-ink-soft">
            Watch movies and shows with friends, in sync. Create a room, or join one below.
          </p>
        </div>
        {user && <CreateRoom />}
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
        Rooms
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
        <EmptyState title="No rooms right now">
          Create one, or open the link a friend sent you.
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
                {party.locked && (
                  <span className="absolute top-2 right-2 grid size-8 place-items-center rounded-full bg-canvas/85">
                    <PiLockSimpleFill aria-label="Private" />
                  </span>
                )}
              </div>
              <p className="mt-3 font-semibold">{party.name}</p>
              <p className="mt-0.5 text-sm text-ink-mute">
                {[
                  party.name !== party.title && party.title,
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
