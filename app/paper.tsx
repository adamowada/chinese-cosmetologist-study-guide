import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, CircleCheck, CircleX, Clock3, Flag, LayoutGrid } from "lucide-react";
import { byId, sectionName } from "../lib/bank";
import { choose, clock, move, titleOf, toggleFlag, type Session } from "../lib/quiz";
import { Modal, ProgressBar } from "./shared";

function Grid({ session: s, go }: { session: Session; go: (i: number) => void }) {
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = grid.current!;
    const current = box.children[s.index] as HTMLElement;
    if (current.offsetTop < box.scrollTop || current.offsetTop + current.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTop = current.offsetTop - box.clientHeight / 2;
    }
  }, [s.index]);
  return <>
    <div className="legend">
      <span><i/>未答</span><span><i className="answered"/>已答</span>
      <span><Flag size={14} className="flag-icon" fill="currentColor"/>标记</span>
    </div>
    <div className="numbers" ref={grid}>
      {s.ids.map((id, i) => {
        const flagged = s.flags.includes(id);
        return <button key={id} onClick={() => go(i)}
          aria-label={`第 ${i + 1} 题，${s.answers[id] ? "已答" : "未答"}${flagged ? "，已标记" : ""}`}
          aria-current={i === s.index ? "step" : undefined}
          className={s.answers[id] ? "answered" : ""}>
          {i + 1}{flagged && <Flag size={11} className="flag-icon" fill="currentColor"/>}
        </button>;
      })}
    </div>
  </>;
}

interface Props {
  session: Session;
  seconds: number | null;
  update: (s: Session) => void;
  submit: () => void;
  leave: () => void;
}

export function Paper({ session: s, seconds, update, submit, leave }: Props) {
  const [modal, setModal] = useState<"submit" | "grid" | "leave" | null>(null);
  const total = s.ids.length;
  const id = s.ids[s.index];
  const q = byId.get(id)!;
  const picked = s.answers[id];
  const flagged = s.flags.includes(id);
  const count = Object.keys(s.answers).length;
  const last = s.index === total - 1;
  const exam = s.mode === "exam";
  const reveal = !exam && !!picked;
  const submitLabel = exam ? "交卷" : "结束练习";
  const close = () => setModal(null);
  function go(index: number) {
    update(move(s, index));
    close();
    window.scrollTo(0, 0);
  }
  const grid = <Grid session={s} go={go}/>;
  return <>
    <header className="site-header">
      <div className="wrap paper-header">
        <button className="quiet flex items-center gap-2" onClick={() => setModal("leave")}>
          <ArrowLeft size={20}/><span className="hidden sm:inline">保存并</span>退出
        </button>
        <h1 className="font-bold">{titleOf(s)}</h1>
        <button className="outline-btn" onClick={() => setModal("submit")}>{submitLabel}</button>
      </div>
    </header>
    <main className="wrap paper">
      <div className="min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted">已答 <b className="text-ink">{count}</b> / {total} 题</span>
          {seconds !== null && <span className={`timer ${seconds <= 300 ? "urgent" : ""}`} role="timer">
            <Clock3 size={20}/> <span>剩余时间</span>{clock(seconds)}
          </span>}
          <button className="grid-trigger link" onClick={() => setModal("grid")}><LayoutGrid size={18}/>答题卡</button>
        </div>
        <ProgressBar count={count} total={total}/>
        <article className="question" aria-label={`第 ${s.index + 1} 题`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <b className="text-accent">第 {s.index + 1} 题</b>
              <span className="tag">{s.mode === "practice" ? "单选题" : sectionName(q.section)}</span>
            </div>
            <button aria-pressed={flagged} className="flag-button" onClick={() => update(toggleFlag(s))}>
              <Flag size={18} fill={flagged ? "currentColor" : "none"}/>{flagged ? "已标记" : "标记复查"}
            </button>
          </div>
          <h2 aria-live="polite" lang="zh-Hant">{q.question}</h2>
          <div className="space-y-3" role="group" aria-label="单选题选项">
            {q.options.map((option, i) => {
              const n = i + 1;
              const selected = picked === n;
              const state = reveal ? n === q.answer ? "correct" : selected ? "incorrect" : "" : selected ? "picked" : "";
              return <button key={i} className={`option ${state}`} aria-pressed={selected}
                disabled={reveal} onClick={() => update(choose(s, n))}>
                <span className="option-number">{n}</span>
                <span className="flex-1" lang="zh-Hant">{option}</span>
                {state === "incorrect" ? <CircleX/> : state && <CircleCheck/>}
              </button>;
            })}
          </div>
          {reveal && <div role="status" className="feedback">
            <b className={picked === q.answer ? "text-good" : "text-bad"}>{picked === q.answer ? "回答正确" : "回答错误"}</b>
            <span>　正确答案为 {q.answer}．{q.options[q.answer - 1]}</span>
            {q.note && <p className="mt-2 text-muted" lang="zh-Hant">{q.note}</p>}
          </div>}
        </article>
        <div className="paper-actions flex justify-between gap-3">
          <button className="outline-btn" disabled={!s.index} onClick={() => go(s.index - 1)}>
            <ChevronLeft size={19}/>上一题
          </button>
          <button className="primary" onClick={() => last ? setModal("submit") : go(s.index + 1)}>
            {last ? submitLabel : <>下一题<ChevronRight size={19}/></>}
          </button>
        </div>
      </div>
      <aside className="grid-panel">
        <h2 className="mb-4 text-xl font-bold">答题卡</h2>
        {grid}
      </aside>
    </main>
    {modal === "grid" && <Modal title="答题卡" close={close}>{grid}</Modal>}
    {modal === "submit" && <Modal title={`确认${submitLabel}？`} close={close}>
      <p className="leading-8">共 {total} 题，已答 {count} 题，标记 {s.flags.length} 题。
        {count < total && <b className="block text-accent">还有 {total - count} 题未作答，未答题将不得分。</b>}
        提交后可查看成绩与答案。</p>
      <div className="modal-actions">
        <button className="outline-btn" onClick={close}>继续答题</button>
        <button className="primary" onClick={submit}>确认提交</button>
      </div>
    </Modal>}
    {modal === "leave" && <Modal title="退出答题？" close={close}>
      <p className="leading-8">可从首页继续本次{exam ? "考试。退出后仍会计时，到时自动交卷。" : "练习。"}</p>
      <div className="modal-actions">
        <button className="outline-btn" onClick={close}>继续答题</button>
        <button className="primary" onClick={leave}>确认退出</button>
      </div>
    </Modal>}
  </>;
}
