import type { Metadata } from "next";
import Link from "next/link";
import { PRIVACY_VERSION } from "@/lib/account";

export const metadata: Metadata = {
  title: "개인정보 처리방침 | take2",
};

// 내용을 바꾸면 lib/account.ts의 PRIVACY_VERSION을 올려 다시 동의를 받습니다.
export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-10 text-[15px] leading-7">
      <Link href="/" className="text-sm font-semibold text-orange-600">
        ← take2
      </Link>
      <h1 className="mt-4 text-2xl font-bold">개인정보 처리방침</h1>
      <p className="text-sm text-zinc-500">버전 {PRIVACY_VERSION}</p>

      <p className="mt-6">
        take2(AI 면접 리허설)는 로그인 없이도 모든 면접 연습 기능을 쓸 수 있습니다. 구글 로그인은 여러 기기에서 연습 기록을
        이어 보고 싶은 분을 위한 선택 기능이며, 아래 정보만 처리합니다.
      </p>

      <h2 className="mt-8 text-lg font-bold">1. 수집 항목, 목적, 보유 기간</h2>
      <table className="mt-3 w-full text-left text-sm">
        <thead className="text-zinc-500">
          <tr>
            <th className="py-2 pr-3 font-medium">구분</th>
            <th className="py-2 pr-3 font-medium">항목</th>
            <th className="py-2 pr-3 font-medium">목적</th>
            <th className="py-2 font-medium">보유 기간</th>
          </tr>
        </thead>
        <tbody className="align-top">
          <tr className="border-t border-zinc-200 dark:border-zinc-800">
            <td className="py-2 pr-3">필수</td>
            <td className="py-2 pr-3">이메일(구글 로그인), 닉네임, 동의 기록</td>
            <td className="py-2 pr-3">로그인, 화면 표시, 동의 증빙</td>
            <td className="py-2">회원 탈퇴 시 즉시 삭제</td>
          </tr>
          <tr className="border-t border-zinc-200 dark:border-zinc-800">
            <td className="py-2 pr-3">선택</td>
            <td className="py-2 pr-3">연습 분석 수치(직무·면접 유형, 말 속도, 말버릇 횟수, 답변 시간, 답변 관련성 등급)</td>
            <td className="py-2 pr-3">여러 기기에서 연습 기록 확인</td>
            <td className="py-2">저장 후 1년이 지나면 자동 삭제. 동의 철회나 탈퇴 시 즉시 삭제</td>
          </tr>
          <tr className="border-t border-zinc-200 dark:border-zinc-800">
            <td className="py-2 pr-3">별도 선택</td>
            <td className="py-2 pr-3">면접 질문·답변 텍스트, AI 요약과 문항별 피드백</td>
            <td className="py-2 pr-3">이전 답변과 개선점 확인</td>
            <td className="py-2">저장 후 1년이 지나면 자동 삭제. 동의 철회나 탈퇴 시 즉시 삭제</td>
          </tr>
          <tr className="border-t border-zinc-200 dark:border-zinc-800">
            <td className="py-2 pr-3">게시판 이용 시</td>
            <td className="py-2 pr-3">작성한 글(제목, 내용), 면접 후기 항목(회사명, 지원 직무, 면접 본 달, 면접 단계, 결과, 면접 경험, 난이도), 작성 시각, 닉네임</td>
            <td className="py-2 pr-3">커뮤니티 게시판(공지사항, 면접 후기)에 글 공개</td>
            <td className="py-2">글을 지우거나 회원 탈퇴 시 즉시 삭제</td>
          </tr>
        </tbody>
      </table>

      <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
        커뮤니티 게시판의 글과 작성자 닉네임은 로그인하지 않은 사람을 포함해 누구나 볼 수 있습니다. 글을 쓰지 않으면 이 정보는
        수집하지 않습니다. 면접 후기는 글쓴이가 특정되지 않도록 면접 날짜 대신 연·월만 받습니다. 관리자는 운영 규칙에 어긋나는 글을
        지울 수 있습니다.
      </p>

      <h2 className="mt-8 text-lg font-bold">2. 별도 동의 없이는 저장하지 않는 정보</h2>
      <ul className="mt-2 list-disc pl-5">
        <li>음성 녹음 파일</li>
        <li>답변 텍스트와 AI 피드백은 별도 선택 동의가 없으면 저장하지 않습니다.</li>
        <li>구글 계정의 이름, 프로필 사진</li>
        <li>실명, 전화번호, 생년월일 (만 14세 이상인지만 확인합니다)</li>
      </ul>

      <h2 className="mt-8 text-lg font-bold">3. 처리 위탁과 국외 이전</h2>
      <ul className="mt-2 list-disc pl-5">
        <li>Supabase: 로그인과 데이터베이스 운영. 서버 위치 대한민국(서울 리전).</li>
        <li>
          Google Gemini API: 답변 피드백 생성. 답변 텍스트는 피드백을 만드는 동안 국외 서버로 전송됩니다. take2는 질문·답변
          텍스트와 AI 피드백을 별도 저장 동의가 있는 경우에만 저장합니다. 로그인 여부와 관계없이 피드백 기능을 쓸 때 해당됩니다.
        </li>
      </ul>

      <h2 className="mt-8 text-lg font-bold">4. 이용자의 권리</h2>
      <ul className="mt-2 list-disc pl-5">
        <li>동의를 거부할 수 있습니다. 거부해도 면접 연습 기능은 모두 쓸 수 있습니다.</li>
        <li>분석 수치 저장 동의를 철회하면 저장된 분석 수치는 삭제됩니다. 답변 내용 저장 동의가 유지되면 질문·답변·AI 피드백은 계속 보관될 수 있습니다.</li>
        <li>답변 내용 저장 동의를 철회하면 질문·답변·AI 피드백이 즉시 삭제됩니다. 분석 수치 저장 동의가 유지되면 해당 수치는 계속 보관될 수 있습니다.</li>
        <li>회원 탈퇴 시 계정과 모든 기록을 즉시 삭제합니다.</li>
        <li>만 14세 미만은 가입할 수 없습니다.</li>
      </ul>

      <h2 className="mt-8 text-lg font-bold">5. 안전성 확보 조치</h2>
      <p className="mt-2">
        모든 데이터는 HTTPS로 전송되고, 데이터베이스의 행 수준 보안(RLS)으로 본인 기록만 읽고 쓸 수 있습니다. 비밀번호는
        저장하지 않습니다(구글 로그인).
      </p>

      <h2 className="mt-8 text-lg font-bold">6. 문의</h2>
      <p className="mt-2">
        개인정보 관련 문의는{" "}
        <a className="underline" href="https://github.com/gksdn698/AI-Interview-Project/issues">
          GitHub 저장소 이슈
        </a>
        로 남겨 주세요.
      </p>

      <p className="mt-10 text-xs text-zinc-500">
        이 문서는 교육용 프로젝트의 처리방침이며, 실제 서비스로 운영할 때는 법적 검토가 필요합니다.
      </p>
    </main>
  );
}
