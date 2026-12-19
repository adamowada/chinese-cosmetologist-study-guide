import Link from "next/link";

export default function NotFound() {
  return <main className="empty">
    <h1 className="text-2xl font-bold text-ink">未找到此頁面</h1>
    <Link className="primary" href="/">返回首頁</Link>
  </main>;
}
