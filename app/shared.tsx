import { useLayoutEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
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
