import type { Metadata } from "next";
import Link from "next/link";
import { PRIVACY_VERSION } from "@/lib/account";

export const metadata: Metadata = {
  title: "개인정보 처리방침 | take2",
};

// 내용을 바꾸면 lib/account.ts의 PRIVACY_VERSION을 올립니다. 새로 동의하는 회원의 동의 기록에 이 버전이 남습니다.
// 기존 회원에게 다시 동의를 받지는 않으므로, 수집 항목이 늘어나는 변경은 공지사항으로 알리고 필요하면 별도 동의를 받습니다.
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
            <td className="py-2 pr-3">여러 기기에서 연습 기록 확인, AI 코치에서 지난 연습과 비교</td>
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

      <h2 className="mt-8 text-lg font-bold">3. 처리 위탁</h2>
      <p className="mt-2">take2는 서비스 운영을 위해 아래 업체에 개인정보 처리를 맡깁니다.</p>
      <table className="mt-3 w-full border-collapse text-left text-sm">
        <thead className="border-b border-zinc-300 dark:border-zinc-700">
          <tr>
            <th className="py-2 pr-3">수탁자</th>
            <th className="py-2 pr-3">맡기는 일</th>
            <th className="py-2">처리 위치</th>
          </tr>
        </thead>
        <tbody className="align-top">
          <tr className="border-b border-zinc-200 dark:border-zinc-800">
            <td className="py-2 pr-3">Supabase, Inc.</td>
            <td className="py-2 pr-3">로그인, 데이터베이스 운영</td>
            <td className="py-2">대한민국(서울 리전)</td>
          </tr>
          <tr className="border-b border-zinc-200 dark:border-zinc-800">
            <td className="py-2 pr-3">Vercel Inc.</td>
            <td className="py-2 pr-3">웹사이트 호스팅, AI 피드백·꼬리질문·AI 코치 요청 전달(답변 텍스트가 거쳐 가며 저장하지 않음)</td>
            <td className="py-2">미국</td>
          </tr>
        </tbody>
      </table>

      <h2 className="mt-8 text-lg font-bold">4. 국외 이전</h2>
      <p className="mt-2">
        AI 피드백, AI 꼬리질문, AI 코치를 쓰면 아래와 같이 개인정보가 국외로 이전됩니다. 로그인 여부와 관계없이 해당됩니다.
      </p>
      <dl className="mt-3 grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2 text-sm">
        <dt className="font-semibold">이전받는 자</dt>
        <dd>Google LLC (Gemini API), 연락처: 개인정보 문의 https://support.google.com/policies</dd>
        <dt className="font-semibold">이전 국가</dt>
        <dd>미국 등 Google 데이터센터가 있는 국가</dd>
        <dt className="font-semibold">이전 시기·방법</dt>
        <dd>결과 화면에서 AI 피드백을 요청하거나 &quot;AI 코치 실행&quot;을 누를 때, 면접 중 &quot;AI 꼬리질문 받기&quot;를 누를 때마다 HTTPS로 전송</dd>
        <dt className="font-semibold">이전 항목</dt>
        <dd>면접 질문과 답변 텍스트 (음성, 이메일, 닉네임은 보내지 않음). 꼬리질문은 방금 답한 질문 하나와 그 답변만 보냄. AI 코치는 질문·답변 텍스트와 함께, 다음 작업을 고르기 위해 완료한 작업, 답변별 적합도·글자 수·말버릇 횟수, 지난 기록 비교 가능 여부를 보내며 저장된 지난 연습 수치는 보내지 않음</dd>
        <dt className="font-semibold">이전 목적</dt>
        <dd>답변 피드백 생성, 답변에 이어지는 꼬리질문 생성, 다시 연습할 답변과 질문 제안</dd>
        <dt className="font-semibold">보유 기간</dt>
        <dd>
          Google의 Gemini API 이용약관에 따름. take2는 무료 등급을 쓰므로 입력과 출력이 Google의 제품 개선에 사용되고 사람이
          검토할 수 있습니다.
        </dd>
        <dt className="font-semibold">거부 방법</dt>
        <dd>
          AI 피드백을 요청하지 않고 AI 꼬리질문과 AI 코치 버튼을 누르지 않으면 이전되지 않습니다. 거부해도 면접 연습과 기본 말버릇 리포트는 그대로 쓸 수 있습니다. FAQ 챗봇은 미리 적어 둔 답을 보여 주기만 해서 아무것도 전송하지 않습니다. 실명이나
          연락처 같은 개인정보는 답변에 넣지 마세요.
        </dd>
      </dl>

      <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
        음성으로 답변하면 소리를 글자로 바꾸는 일은 브라우저의 음성 인식 기능이 합니다. take2는 음성을 받거나 저장하지 않지만, Chrome
        같은 브라우저는 음성 인식을 위해 소리를 브라우저 회사(Google 등)의 서버로 보낼 수 있습니다. 원하지 않으면 타이핑으로
        답변해 주세요.
      </p>

      <h2 className="mt-8 text-lg font-bold">5. 이용자의 권리</h2>
      <ul className="mt-2 list-disc pl-5">
        <li>동의를 거부할 수 있습니다. 거부해도 면접 연습 기능은 모두 쓸 수 있습니다.</li>
        <li>분석 수치 저장 동의를 철회하면 저장된 분석 수치는 삭제됩니다. 답변 내용 저장 동의가 유지되면 질문·답변·AI 피드백은 계속 보관될 수 있습니다.</li>
        <li>답변 내용 저장 동의를 철회하면 질문·답변·AI 피드백이 즉시 삭제됩니다. 분석 수치 저장 동의가 유지되면 해당 수치는 계속 보관될 수 있습니다.</li>
        <li>마이페이지 맨 아래 [회원 탈퇴]에서 언제든 탈퇴할 수 있습니다. 탈퇴하면 계정과 모든 기록, 작성한 글을 즉시 삭제합니다.</li>
        <li>열람, 정정, 삭제, 처리 정지를 요청하려면 아래 개인정보 보호책임자에게 이메일을 보내 주세요.</li>
        <li>만 14세 미만은 가입할 수 없습니다.</li>
      </ul>

      <h2 className="mt-8 text-lg font-bold">6. 파기 절차와 방법</h2>
      <ul className="mt-2 list-disc pl-5">
        <li>보유 기간이 지난 연습 기록은 매일 새벽 4시(한국 시각) 자동 작업으로 지웁니다.</li>
        <li>동의 철회, 글 삭제, 회원 탈퇴 시에는 그 즉시 데이터베이스에서 지웁니다. 지운 기록은 되살릴 수 없습니다.</li>
        <li>종이 문서로는 개인정보를 보관하지 않습니다.</li>
        <li>take2는 별도 백업을 만들지 않습니다. 지운 데이터는 백업으로도 남지 않습니다.</li>
      </ul>

      <h2 className="mt-8 text-lg font-bold">7. 자동 수집 장치(쿠키 등)</h2>
      <ul className="mt-2 list-disc pl-5">
        <li>로그인한 경우 로그인 상태를 유지하려고 브라우저 쿠키에 로그인 토큰을 저장합니다. 로그아웃하면 지워집니다.</li>
        <li>압박면접 질문은 면접 화면으로 넘기는 동안 브라우저 탭 저장소(sessionStorage)에 잠시 두며, 탭을 닫으면 지워집니다.</li>
        <li>광고나 방문 분석용 쿠키는 쓰지 않습니다.</li>
        <li>
          카카오톡 공유 버튼을 누르거나 버튼에 마우스를 올리면 카카오 서버에 접속해 공유 기능을 불러옵니다. 이때 IP 주소와 브라우저
          정보가 카카오에 전달될 수 있습니다. 공유 내용은 서비스 소개나 커뮤니티 글 제목과 링크뿐이며, 면접 답변과 리포트는 보내지
          않습니다. 버튼을 쓰지 않으면 접속하지 않습니다.
        </li>
        <li>브라우저 설정에서 쿠키를 거부할 수 있습니다. 거부하면 로그인은 쓸 수 없지만 면접 연습은 그대로 쓸 수 있습니다.</li>
      </ul>

      <h2 className="mt-8 text-lg font-bold">8. 안전성 확보 조치</h2>
      <ul className="mt-2 list-disc pl-5">
        <li>모든 데이터는 HTTPS로 전송됩니다.</li>
        <li>데이터베이스의 행 수준 보안(RLS)으로 본인 기록만 읽고 쓸 수 있습니다.</li>
        <li>비밀번호는 저장하지 않습니다(구글 로그인).</li>
        <li>관리자 권한은 필요한 최소 인원에게만 주며, 관리자 지정·해제 이력과 관리자의 글 수정·삭제 기록을 1년 동안 보관합니다.</li>
      </ul>

      <h2 className="mt-8 text-lg font-bold">9. 개인정보 보호책임자</h2>
      <dl className="mt-3 grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2 text-sm">
        <dt className="font-semibold">책임자</dt>
        <dd>take2 운영자</dd>
        <dt className="font-semibold">이메일</dt>
        <dd>
          <a className="underline" href="mailto:gksdn6985@gmail.com">
            gksdn6985@gmail.com
          </a>
        </dd>
      </dl>
      <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
        개인정보 침해에 대한 신고나 상담은 개인정보침해신고센터(privacy.kisa.or.kr, 국번 없이 118)나 개인정보분쟁조정위원회
        (www.kopico.go.kr, 1833-6972)에도 할 수 있습니다.
      </p>

      <p className="mt-10 text-xs text-zinc-500">
        이 문서는 교육용 프로젝트의 처리방침이며, 실제 서비스로 운영할 때는 법적 검토가 필요합니다.
      </p>
    </main>
  );
}
