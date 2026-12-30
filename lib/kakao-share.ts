// 카카오톡 공유하기: 공유할 문구 만들기와 카카오 SDK 불러오기.
// 공유하는 것은 서비스 소개나 커뮤니티 글 제목, 그리고 링크뿐입니다. 면접 답변이나 리포트는 공유하지 않습니다.
// SDK는 공유 버튼을 쓸 때만 불러오므로, 버튼을 쓰지 않으면 카카오 서버에 접속하지 않습니다.
// 앱 키 설정 방법은 README의 "카카오톡 공유 켜기" 참고.

const SDK_URL = "https://t1.kakaocdn.net/kakao_js_sdk/2.8.5/kakao.min.js";
/** 카카오 공식 문서의 무결성 값. SDK_URL의 버전을 바꾸면 함께 바꿉니다. */
const SDK_INTEGRITY = "sha384-v6JKY3z4FUkWq21oZDHZe74YvuPk/WUrVLrDHTBojHXClOSa3iXy7sCXPY1jkFbj";

/** 카카오 텍스트 템플릿이 보여 주는 최대 글자 수. */
export const SHARE_TEXT_MAX = 200;

export type ShareContent = { text: string; path: string; buttonTitle: string };

export const SITE_SHARE: ShareContent = {
  text: "take2에서 직무별 질문으로 면접을 연습해 보세요. 로그인 없이 바로 시작할 수 있어요.",
  path: "/",
  buttonTitle: "면접 연습하기",
};

export function postShare(post: { id: string; title: string }): ShareContent {
  return {
    text: `[take2 커뮤니티] ${post.title.trim()}`,
    path: `/community/post?id=${encodeURIComponent(post.id)}`,
    buttonTitle: "글 보기",
  };
}

/** 카카오 텍스트 템플릿 형식으로 바꿉니다. */
export function toKakaoMessage(content: ShareContent, origin: string) {
  const chars = Array.from(content.text);
  const text = chars.length > SHARE_TEXT_MAX ? `${chars.slice(0, SHARE_TEXT_MAX - 1).join("")}…` : content.text;
  const url = new URL(content.path, origin).href;
  return {
    objectType: "text" as const,
    text,
    link: { mobileWebUrl: url, webUrl: url },
    buttonTitle: content.buttonTitle,
  };
}

type KakaoSdk = {
  init: (key: string) => void;
  isInitialized: () => boolean;
  Share: { sendDefault: (message: ReturnType<typeof toKakaoMessage>) => void };
};

declare global {
  interface Window {
    Kakao?: KakaoSdk;
  }
}

/** JavaScript 키는 브라우저에 공개되는 값입니다. 없으면 공유 버튼을 숨깁니다. */
const appKey = process.env.NEXT_PUBLIC_KAKAO_JS_KEY;
export const kakaoShareEnabled = Boolean(appKey);

let loading: Promise<void> | null = null;

/** 카카오 SDK를 한 번만 불러옵니다. 실패하면 다음에 다시 시도할 수 있습니다. */
export function loadKakao(): Promise<void> {
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SDK_URL;
    script.integrity = SDK_INTEGRITY;
    script.crossOrigin = "anonymous";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error("카카오톡 공유를 불러오지 못했어요."));
    };
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

/** 카카오톡 공유 창을 엽니다. 팝업이 막히지 않도록, SDK가 이미 있으면 기다리지 않고 바로 엽니다. */
export async function shareToKakao(content: ShareContent): Promise<void> {
  if (!appKey) throw new Error("카카오톡 공유가 설정되지 않았어요.");
  if (!window.Kakao) await loadKakao();
  const kakao = window.Kakao;
  if (!kakao) throw new Error("카카오톡 공유를 불러오지 못했어요.");
  if (!kakao.isInitialized()) kakao.init(appKey);
  kakao.Share.sendDefault(toKakaoMessage(content, window.location.origin));
}
