import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_URL = "https://rabbit-contest.vercel.app";
const TITLE = "달토끼집 자랑 경진대회 🐰🏠";
const DESC = "각자의 개성이 담긴 달토끼집을 둘러보고 가장 창의적이고 재미있는 작품에 투표해주세요! 🏅최다 득표 작품에 원데이 워크샵 무료 초대!";

export const metadata = {
  title: TITLE,
  description: DESC,
  metadataBase: new URL(SITE_URL),
  openGraph: {
    title: TITLE,
    description: DESC,
    url: SITE_URL,
    siteName: "조립공간",
    locale: "ko_KR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESC,
  },
  other: {
    "naver-site-verification": "",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
