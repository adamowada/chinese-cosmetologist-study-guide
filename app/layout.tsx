import type { Metadata } from "next";
import "./globals.css";
import "./customize.css";
import "./washington.css";

export const metadata: Metadata = {
  icons: { icon: "/lotus.svg" },
  title: "美研題庫 · 華州美容美髮模擬考",
  description: "中文美容美髮考試練習，提供限時模擬考試、分類練習、錯題複習與練習記錄。",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="zh-Hant"><body>{children}</body></html>;
}
