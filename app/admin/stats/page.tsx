import type { Metadata } from "next";
import AdminStats from "@/app/admin/stats/admin-stats";
import CommunityShell from "@/app/community/community-shell";

export const metadata: Metadata = {
  title: "서비스 통계 | take2",
  robots: { index: false, follow: false },
};

export default function AdminStatsPage() {
  return (
    <CommunityShell>
      <AdminStats />
    </CommunityShell>
  );
}
