import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Clock3, X } from "lucide-react";
import { clock } from "../lib/quiz";
import Image from "next/image";

export function Brand({ home }: { home: () => void }) {
  return <button onClick={home} aria-label="美研題庫首頁" className="brand flex items-center gap-2">
    <Image src="/lotus.svg" alt="" width={40} height={37} />美研題庫
  </button>;
}

export function Art({ index }: { index: number }) {
  return <span aria-hidden className="art" style={{
    backgroundPosition: `${(index % 4) * 100 / 3}% ${Math.floor(index / 4) * 100 / 3}%`
  }} />;
}

export function Modal({ title, close, children, className }: {
  title: string; close: () => void; children: ReactNode; className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} onCancel={close} aria-label={title} className={className}
    onClick={(e) => { if (e.target === ref.current) close(); }}>
    <div className="p-5 sm:p-7">
      <div className="mb-5 flex items-center justify-between gap-4">
        <h2 className="text-xl font-bold">{title}</h2>
        <button className="icon-button" aria-label="關閉" onClick={close}><X size={21}/></button>
      </div>
      {children}
    </div>
  </dialog>;
}

export function ProgressBar({ count, total }: { count: number; total: number }) {
  return <div className="track" role="progressbar" aria-label="答題進度" aria-valuemin={0}
    aria-valuenow={count} aria-valuemax={total}>
    <div style={{ width: `${count / total * 100}%` }} />
  </div>;
}

// Keep the once-a-second updates local, including while the paper is off screen.
export function Countdown({ deadline, warnings = false }: { deadline: number; warnings?: boolean }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const timer = window.setInterval(refresh, 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [deadline]);
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  return <span className={`timer ${seconds <= 300 ? "urgent" : seconds <= 600 ? "soon" : ""}`}>
    <Clock3 size={19}/> <span>剩餘時間</span><b role="timer" aria-label="剩餘時間">{clock(seconds)}</b>
    {warnings && <small className="sr-only" role="status">
      {seconds <= 60 ? "剩餘時間不超過 1 分鐘" : seconds <= 600 ? "剩餘時間不超過 10 分鐘" : ""}
    </small>}
  </span>;
}
