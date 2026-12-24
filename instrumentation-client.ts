// 앱이 화면에 뜨기 전에 한 번 실행됩니다 (Next.js instrumentation-client 규칙).
// - 첫 접속과 화면 이동마다 page_view 로그
// - 잡히지 않은 오류와 Promise 거부를 client_error / unhandled_rejection 로그로 남깁니다.
// 오류 메시지 원문은 보내지 않고, 오류 종류 이름(TypeError 등)만 보냅니다.

import { errorCodeOf, sendLog } from "@/lib/logger";

let lastPage: string | null = null;

function logPageView(pathname: string) {
  if (pathname === lastPage) return;
  lastPage = pathname;
  sendLog({ event: "page_view", page: pathname });
}

try {
  logPageView(window.location.pathname);

  window.addEventListener("error", (event) => {
    // 브라우저 확장 프로그램이나 다른 사이트 스크립트의 오류는 우리 코드가 아니므로 버립니다.
    if (event.filename && !event.filename.startsWith(window.location.origin)) return;
    if (typeof event.message === "string" && event.message.startsWith("ResizeObserver loop")) return;
    sendLog({ event: "client_error", level: "error", errorCode: errorCodeOf(event.error) });
  });

  window.addEventListener("unhandledrejection", (event) => {
    sendLog({ event: "unhandled_rejection", level: "error", errorCode: errorCodeOf(event.reason) });
  });
} catch {
  // 로그 설정이 실패해도 앱은 그대로 뜹니다.
}

export function onRouterTransitionStart(url: string) {
  try {
    // 이동이 시작되는 순간이라 주소가 아직 바뀌기 전이므로, 이동할 주소의 경로를 직접 넘깁니다.
    logPageView(new URL(url, window.location.origin).pathname);
  } catch {
    // 무시
  }
}
