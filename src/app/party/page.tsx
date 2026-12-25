import type { Metadata } from "next";
import { PartyList } from "@/features/party/party-list";

export const metadata: Metadata = {
  title: "Watch party",
  description: "Watch movies and shows together with friends, at the same time.",
};

export default function PartyListPage() {
  return <PartyList />;
}
