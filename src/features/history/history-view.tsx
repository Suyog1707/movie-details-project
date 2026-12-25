"use client";

import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FormMessage } from "@/components/ui/field";
import { RequireLogin } from "@/features/account/require-login";
import { ProgressCard } from "./progress-card";
import { useHistory } from "./use-history";

export function HistoryView() {
  const { entries, error, remove } = useHistory();
  const [failure, setFailure] = useState("");
  return (
    <RequireLogin reason="Your history is only visible to you.">
      {() => (
        <div className="page-x py-8">
          <h1 className="mb-8 text-4xl font-bold tracking-tight sm:text-5xl">History</h1>
          <FormMessage>{error || failure}</FormMessage>
          {entries?.length === 0 && (
            <EmptyState title="You haven't watched anything yet" action={<ButtonLink href="/library">See what&apos;s ready to play</ButtonLink>}>
              Titles you start appear here with the point where you stopped.
            </EmptyState>
          )}
          <ul className="grid gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {!entries &&
              !error &&
              Array.from({ length: 4 }, (_, index) => <li key={index} className="aspect-video animate-pulse rounded-card bg-raised" />)}
            {entries?.map((entry) => (
              <li key={`${entry.card.type}-${entry.card.id}`}>
                <ProgressCard entry={entry} />
                <Button
                  variant="danger"
                  className="mt-1 -ml-5"
                  aria-label={`Remove ${entry.card.title} from history`}
                  onClick={() => {
                    setFailure("");
                    remove(entry.card).catch((reason: Error) => setFailure(reason.message));
                  }}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </RequireLogin>
  );
}
