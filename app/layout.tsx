import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  icons: { icon: "/lotus.svg" },
  title: "美研题库 · 美容美发模拟考试",
  description: "中文美容美发考试练习，提供限时模拟考试、分类练习、错题复习与练习记录。",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="zh-Hans"><body>{children}</body></html>;
}
