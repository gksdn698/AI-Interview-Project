import type { Metadata } from "next";
import CommunityShell from "@/app/community/community-shell";
import FaqBoard from "@/app/faq/faq-board";

export const metadata: Metadata = {
  title: "자주 묻는 질문 | take2",
};

export default function FaqPage() {
  return (
    <CommunityShell>
      <FaqBoard />
    </CommunityShell>
  );
}
