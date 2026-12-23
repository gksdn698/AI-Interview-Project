import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import FaqChatWidget from "@/app/faq-chat-widget";
import OfflineBanner from "@/app/offline-banner";
import SiteHeader from "@/app/site-header";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "take2 | AI 면접 연습",
  description: "take2에서 직무별 질문으로 면접을 연습해 보세요.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <OfflineBanner />
        <SiteHeader />
        {children}
        <FaqChatWidget />
      </body>
    </html>
  );
}
