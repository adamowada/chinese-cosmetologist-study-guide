import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, CircleCheck, CircleX, Flag, LayoutGrid } from "lucide-react";
import { byId } from "../lib/bank";
import { choose, immediateFeedback, move, titleOf, toggleFlag, type Language, type Session } from "../lib/quiz";
import { FontPicker } from "./customize";
import { Countdown, Modal, ProgressBar } from "./shared";

function Grid({ session: s, go }: { session: Session; go: (i: number) => void }) {
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = grid.current!;
    const current = box.children[s.index] as HTMLElement;
    if (current.offsetTop < box.scrollTop || current.offsetTop + current.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTop = current.offsetTop - box.clientHeight / 2;
    }
  }, [s.index]);
  const next = s.ids.findIndex((id,i) => i > s.index && s.answers[id] === undefined);
  const unanswered = next >= 0 ? next : s.ids.findIndex((id) => s.answers[id] === undefined);
  return <>
    <div className="legend">
      <span><i/>未答</span><span><i className="answered"/>已答</span>
      <span><Flag size={14} className="flag-icon" fill="currentColor"/>標記</span>
    </div>
    {unanswered >= 0 && <button className="link min-h-11" onClick={() => go(unanswered)}>跳至未答題 <ChevronRight size={16}/></button>}
    <div className="numbers" ref={grid}>
      {s.ids.map((id, i) => {
        const flagged = s.flags.includes(id);
        return <button key={id} onClick={() => go(i)}
          aria-label={`第 ${i + 1} 題，${s.answers[id] !== undefined ? "已答" : "未答"}${flagged ? "，已標記" : ""}`}
          aria-current={i === s.index ? "step" : undefined}
          className={s.answers[id] !== undefined ? "answered" : ""}>
          {i + 1}{s.answers[id] !== undefined && <span aria-hidden className="sheet-check">✓</span>}{flagged && <Flag size={11} className="flag-icon" fill="currentColor"/>}
        </button>;
      })}
    </div>
  </>;
}

interface Props {
  session: Session;
  update: (s: Session) => void;
  submit: () => void;
  leave: () => void;
}

export function Paper({ session: s, update, submit, leave }: Props) {
  const [modal, setModal] = useState<"submit" | "grid" | "leave" | "font" | null>(null);
  const total = s.ids.length;
  const id = s.ids[s.index];
  const q = byId.get(id)!;
  const picked = s.answers[id];
  const flagged = s.flags.includes(id);
  const count = Object.keys(s.answers).length;
  const last = s.index === total - 1;
  const exam = s.mode === "exam" || s.mode === "mock" || s.mode === "diagnostic";
  const lang = s.mode === "diagnostic" ? s.language : "中文";
  const focus = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    focus.current?.focus({ preventScroll: true });
    window.scrollTo(0,0);
  }, [s.index]);
  const reveal = immediateFeedback(s) && picked !== undefined;
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reveal) feedback.current?.scrollIntoView({block:"nearest"});
  }, [reveal, s.index]);
  const submitLabel = exam || !immediateFeedback(s) ? "交卷" : "結束練習";
  const close = () => setModal(null);
  function go(index: number) {
    update(move(s, index));
    close();
    window.scrollTo(0, 0);
  }
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 960px)");
    const resize = () => {
      setWide(media.matches);
      if (media.matches) setModal((value) => value === "grid" ? null : value);
    };
    resize();
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);
  const grid = <Grid session={s} go={go}/>;
  return <>
    <header className="site-header">
      <div className="wrap paper-header">
        <button className="quiet flex items-center gap-2" onClick={() => setModal("leave")}>
          <ArrowLeft size={20}/><span><span className="hidden sm:inline">儲存並</span>離開</span>
        </button>
        <h1 className="font-bold">{titleOf(s)}</h1>
        <div className="paper-tools">
          <button className="size-trigger" aria-label="字體大小" onClick={() => setModal("font")}>Aa</button>
          <button className="outline-btn" onClick={() => setModal("submit")}>{submitLabel}</button>
        </div>
      </div>
    </header>
    <main className="wrap paper">
      <div className="min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted">已答 <b className="text-ink">{count}</b> / {total} 題</span>
          {s.deadline && <Countdown deadline={s.deadline} warnings/>}
          <button className="grid-trigger link" onClick={() => setModal("grid")}><LayoutGrid size={18}/>答題卡</button>
        </div>
        <ProgressBar count={count} total={total}/>
        {s.mode === "diagnostic" && <div className="segments language" role="group" aria-label="題目語言">
          {(["中文","English","中英對照"] as Language[]).map((language) => <button key={language} aria-pressed={lang === language} onClick={() => update({...s,language})}>{language}</button>)}
        </div>}
        <article className="question" data-size={s.fontSize} aria-label={`第 ${s.index + 1} 題`}>
          <div className="flex items-center justify-between gap-2">
            <b className="text-accent">第 {s.index + 1} / {total} 題</b>
            <button aria-pressed={flagged} className="flag-button" onClick={() => update(toggleFlag(s))}>
              <Flag size={18} fill={flagged ? "currentColor" : "none"}/>{flagged ? "已標記" : "標記"}
            </button>
          </div>
          <h2 id="prompt" ref={focus} tabIndex={-1}>
            {lang !== "English" && <span lang="zh-Hant">{q.question}</span>}
            {lang !== "中文" && <span className="block" lang="en">{q.questionEn}</span>}
          </h2>
          <div className="space-y-3" role="radiogroup" aria-labelledby="prompt">
            {q.options.map((option, i) => {
              const n = i + 1;
              const selected = picked === n;
              const state = reveal ? n === q.answer ? "correct" : selected ? "incorrect" : "" : selected ? "picked" : "";
              return <button key={i} className={`option ${state}`} role="radio" aria-checked={selected}
                tabIndex={picked === n || (picked === undefined && n === 1) ? 0 : -1}
                onKeyDown={(event) => {
                  const delta = ["ArrowDown","ArrowRight"].includes(event.key) ? 1
                    : ["ArrowUp","ArrowLeft"].includes(event.key) ? -1 : 0;
                  if (!delta) return;
                  event.preventDefault();
                  const target = (i + delta + q.options.length) % q.options.length;
                  (event.currentTarget.parentElement!.children[target] as HTMLElement).focus();
                  if (!immediateFeedback(s)) update(choose(s, target + 1));
                }}
                disabled={reveal} onClick={() => update(choose(s, n))}>
                <span className="option-number">{n}</span>
                <span className="min-w-0 flex-1">
                  {lang !== "English" && <span lang="zh-Hant">{option}</span>}
                  {lang !== "中文" && <span className="block" lang="en">{q.optionsEn?.[i]}</span>}
                </span>
                {state === "incorrect" ? <CircleX/> : state === "correct" ? <CircleCheck/> : selected && <span aria-hidden>●</span>}
              </button>;
            })}
          </div>
          {reveal && <div ref={feedback} role="status" className="feedback">
            <b className={picked === q.answer ? "text-good" : "text-bad"}>{picked === q.answer ? "回答正確" : "回答錯誤"}</b>
            {picked !== q.answer && <span>　正確答案為 {q.answer}．{q.options[q.answer - 1]}</span>}
            {q.note && <p className="mt-2 text-muted" lang="zh-Hant">{q.note}</p>}
          </div>}
        </article>
        <div className="paper-actions flex justify-between gap-3">
          <button className="outline-btn" disabled={!s.index} onClick={() => go(s.index - 1)}>
            <ChevronLeft size={19}/>上一題
          </button>
          <button className="primary" onClick={() => last ? setModal("submit") : go(s.index + 1)}>
            {last ? submitLabel : <>下一題<ChevronRight size={19}/></>}
          </button>
        </div>
      </div>
      {wide && <aside className="grid-panel">
        <h2 className="mb-4 text-xl font-bold">答題卡</h2>
        {grid}
      </aside>}
    </main>
    {modal === "grid" && <Modal title="答題卡" close={close}>{grid}</Modal>}
    {modal === "font" && <Modal title="字體大小" close={close}>
      <FontPicker value={s.fontSize ?? "标准"} change={(fontSize) => { update({ ...s, fontSize }); close(); }}/>
    </Modal>}
    {modal === "submit" && <Modal title={`確認${submitLabel}？`} close={close}>
      <p className="leading-8">已答 {count} / {total} 題{s.flags.length > 0 && ` · 已標記 ${s.flags.length} 題`}
        {count < total && <b className="block text-accent">還有 {total - count} 題未作答。</b>}</p>
      <div className="modal-actions">
        <button className="outline-btn" onClick={close}>繼續答題</button>
        <button className="primary" onClick={submit}>確認提交</button>
      </div>
    </Modal>}
    {modal === "leave" && <Modal title="離開答題？" close={close}>
      <p className="leading-8">可稍後繼續作答。
        {s.deadline !== null && "離開後仍會計時。"}</p>
      <div className="modal-actions">
        <button className="outline-btn" onClick={close}>繼續答題</button>
        <button className="primary" onClick={leave}>確認離開</button>
      </div>
    </Modal>}
  </>;
}
