import type { Metadata } from "next";
import { Dancing_Script, Geist, Geist_Mono, Oswald } from "next/font/google";
import { Suspense } from "react";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import Sidebar from "@/components/Sidebar";
import { TetGlobalDecor } from "@/components/TetGlobalDecor";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const tetDisplay = Oswald({
  variable: "--font-tet-display",
  subsets: ["latin", "vietnamese"],
  weight: ["600", "700"],
});

const tetScript = Dancing_Script({
  variable: "--font-tet-script",
  subsets: ["latin", "vietnamese"],
  weight: ["600", "700"],
});

export const metadata: Metadata = {
  title: "Học Bài VSTEP | VSTEP Preparation Dashboard",
  description: "Trình rèn luyện kỹ năng thi VSTEP: Reading, Listening, Writing, Speaking. Bấm giờ, lưu mẫu, so sánh đáp án và ghi âm.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${geistSans.variable} ${geistMono.variable} ${tetDisplay.variable} ${tetScript.variable} h-[100dvh] overflow-hidden antialiased`}
      suppressHydrationWarning
    >
      <body
        className="h-[100dvh] overflow-hidden bg-background text-foreground"
        suppressHydrationWarning
      >
        <ThemeProvider>
          <div className="flex h-full w-full flex-col overflow-hidden">
            <TetGlobalDecor />
            <Suspense fallback={null}>
              <Sidebar />
            </Suspense>
            <main
              id="vstep-main-content"
              className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-1 pt-1.5 sm:pt-2 pt-[calc(env(safe-area-inset-top,0px)+0.375rem)] pb-28 sm:px-3 sm:pb-24 lg:px-4 lg:pb-20"
            >
              {children}
            </main>
          </div>
        </ThemeProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
