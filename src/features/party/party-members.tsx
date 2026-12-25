import { PiCrownSimpleFill } from "react-icons/pi";
import { Avatar } from "@/components/ui/avatar";
import { ConfirmButton } from "@/components/ui/confirm-button";
import type { PartyMember } from "@/shared/party";

export function PartyMembers({
  members,
  hostId,
  userId,
  onRemove,
  onHandover,
}: {
  members: PartyMember[];
  hostId: string;
  userId: string;
  onRemove: (id: string) => void;
  onHandover: (id: string) => void;
}) {
  const isHost = hostId === userId;
  const ordered = [...members].sort((a, b) => Number(b.id === hostId) - Number(a.id === hostId));
  return (
    <section aria-labelledby="party-members">
      <h2 id="party-members" className="font-semibold">
        Watching <span className="font-normal text-ink-mute tabular-nums">{members.length}</span>
      </h2>
      <ul className="mt-3 grid max-h-72 gap-1 overflow-y-auto">
        {ordered.map((member) => (
          <li key={member.id} className="flex flex-wrap items-center gap-x-3 rounded-lg py-1.5">
            <Avatar name={member.name} seed={member.id} className="size-8 text-xs" />
            <span className="min-w-0 flex-1 truncate text-sm">
              {member.name}
              {member.id === userId && <span className="text-ink-mute"> (you)</span>}
            </span>
            {member.id === hostId && (
              <span className="flex items-center gap-1.5 text-xs font-medium text-rating">
                <PiCrownSimpleFill aria-hidden /> Host
              </span>
            )}
            {isHost && member.id !== userId && (
              <span className="flex">
                <ConfirmButton
                  variant="quiet"
                  className="px-3 text-xs"
                  aria-label={`Make ${member.name} the host`}
                  question="Hand over?"
                  onConfirm={() => onHandover(member.id)}
                >
                  Make host
                </ConfirmButton>
                <ConfirmButton
                  variant="danger"
                  className="px-3 text-xs"
                  aria-label={`Remove ${member.name}`}
                  question="Remove?"
                  onConfirm={() => onRemove(member.id)}
                >
                  Remove
                </ConfirmButton>
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
