import type { Metadata } from "next";
import { Suspense } from "react";
import BoardList from "@/app/community/board-list";
import CommunityShell, { CenterMessage } from "@/app/community/community-shell";

export const metadata: Metadata = {
  title: "커뮤니티 | take2",
};

export default function CommunityPage() {
  return (
    <CommunityShell>
      {/* 주소의 ?board= 값을 읽는 부분은 Suspense 안에서 브라우저가 그립니다. */}
      <Suspense fallback={<CenterMessage title="불러오는 중…" />}>
        <BoardList />
      </Suspense>
    </CommunityShell>
  );
}
