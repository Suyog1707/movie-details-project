import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PartyView } from "@/features/party/party-view";
import { getInvite } from "@/server/services/parties";

type Props = PageProps<"/party/[code]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const invite = await getInvite((await params).code);
  return { title: invite ? `Watch ${invite.title} together` : "Party not found", robots: { index: false } };
}

export default async function PartyPage({ params }: Props) {
  const invite = await getInvite((await params).code);
  if (invite) return <PartyView invite={invite} />;
  return (
    <div className="page-x py-12">
      <EmptyState title="This party has ended" action={<ButtonLink href="/party">See public parties</ButtonLink>}>
        Or the link is incomplete. Ask the host for a new one.
      </EmptyState>
    </div>
  );
}
