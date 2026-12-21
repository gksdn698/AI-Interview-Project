import type { Metadata } from "next";
import { Suspense } from "react";
import CommunityShell, { CenterMessage } from "@/app/community/community-shell";
import PostEditor from "@/app/community/write/post-editor";

export const metadata: Metadata = {
  title: "글쓰기 | take2 커뮤니티",
};

export default function CommunityWritePage() {
  return (
    <CommunityShell>
      <Suspense fallback={<CenterMessage title="불러오는 중…" />}>
        <PostEditor />
      </Suspense>
    </CommunityShell>
  );
}
