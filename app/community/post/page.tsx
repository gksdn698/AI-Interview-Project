import type { Metadata } from "next";
import { Suspense } from "react";
import CommunityShell, { CenterMessage } from "@/app/community/community-shell";
import PostView from "@/app/community/post/post-view";

export const metadata: Metadata = {
  title: "커뮤니티 글 | take2",
};

export default function CommunityPostPage() {
  return (
    <CommunityShell>
      <Suspense fallback={<CenterMessage title="불러오는 중…" />}>
        <PostView />
      </Suspense>
    </CommunityShell>
  );
}
