import { useState } from "react";
import { ArrowRight, BookOpenCheck, ChevronRight, CircleHelp, Clock3, FileText, History, House, Library, NotebookPen, SlidersHorizontal, Zap } from "lucide-react";
import { categories, forms } from "../lib/bank";
import { EXAM_MINUTES, EXAM_SIZE, answeredIds, createCustomSession, createMock, drill, titleOf, type Progress, type Session } from "../lib/quiz";
import { Customize } from "./customize";
import { Art, Brand, Countdown, Modal, ProgressBar } from "./shared";

const tabs = [
  ["home", "首頁", House],
  ["wrong", "錯題本", NotebookPen],
  ["study", "學習工具", Library],
  ["history", "記錄", History],
] as const;
export type Tab = typeof tabs[number][0];

export function Header({ tab, navigate }: { tab: Tab; navigate: (tab: Tab) => void }) {
  const [help, setHelp] = useState(false);
  return <header className="site-header">
    <div className="wrap header-inner">
      <Brand home={() => navigate("home")} />
      <nav className="navigation" aria-label="主導航">
        {tabs.map(([key, label, Icon]) =>
          <button key={key} onClick={() => navigate(key)} aria-current={key === tab ? "page" : undefined}>
            <Icon size={21}/>{label}
          </button>)}
      </nav>
      <button className="help" aria-label="使用說明" onClick={() => setHelp(true)}><CircleHelp size={22}/></button>
    </div>
    {help && <Modal title="使用說明" close={() => setHelp(false)}>
      <div className="help-text space-y-4">
        <p><b>模擬考怎麼計分？</b>請作答全部 110 題。交卷後會標出 10 題不計分的試測題。其餘 100 題每題 1 分，未答不得分。成績僅供練習參考。</p>
        <p><b>如何練習？</b>快速練習和分類練習每次 10 題，優先出沒看過的題目。立即顯示答案時，選定後就不能更改。</p>
        <p><b>如何複習？</b>交卷後可重練錯題。答對並交卷後，該題會自動移出錯題本。</p>
        <p><b>進度存在哪裡？</b>進度只保存在這個瀏覽器。清除網站資料會刪除記錄。</p>
      </div>
    </Modal>}
  </header>;
}

export function Resume({ active, resume }: { active: Session; resume: () => void }) {
  return <button className="resume flex w-full items-center gap-3 text-left" onClick={resume}>
    <BookOpenCheck size={23}/>
    <span className="flex-1">
      <b>{titleOf(active)}</b>
      <span className="block text-sm">已答 {Object.keys(active.answers).length} / {active.ids.length} 題</span>
    </span>
    {active.deadline && <Countdown deadline={active.deadline}/>}
    <span className="flex items-center gap-1 font-bold">繼續<ChevronRight size={18}/></span>
  </button>;
}

function ExamSetup({ history, start, close }: {
  history: Progress["history"]; start: (s: Session) => void; close: () => void;
}) {
  const next = forms.find((f) => !history.some((r) => r.form === f.id)) ?? forms[0];
  const [form, setForm] = useState(next.id);
  return <Modal title="開始模擬考？" close={close}>
    <p className="text-muted">{EXAM_SIZE} 題 · {EXAM_MINUTES} 分鐘</p>
    <label className="range-button my-4">試卷
      <select className="paper-select" value={form} onChange={(e) => setForm(e.target.value)}>
        {forms.map(({id}) => <option key={id} value={id}>{id} 卷</option>)}
      </select>
    </label>
    <p className="text-sm leading-6">離開後仍會計時，時間到自動交卷。</p>
    <div className="modal-actions">
      <button className="outline-btn" onClick={close}>取消</button>
      <button className="primary" onClick={() => start(createMock(form))}>開始考試</button>
    </div>
  </Modal>;
}

export function Landing({ start, resume, progress }: {
  start: (s: Session) => void; resume: () => void; progress: Progress;
}) {
  const [picker, setPicker] = useState<"mock" | "custom" | null>(null);
  const { active, history } = progress;
  const seen = [...progress.seen, ...(active?.visited ?? [])];
  const answered = answeredIds(progress);
  return <>
    {active && <Resume active={active} resume={resume}/>}
    <section className="hero">
      <div className="hero-art" aria-hidden/>
      <div>
        <div className="guide-name">美容美髮備考指南</div>
        <h1>華州模擬考</h1>
        <div className="exam-meta">
          <span><FileText/>{EXAM_SIZE} 題</span>
          <span><Clock3/>{EXAM_MINUTES} 分鐘</span>
        </div>
        <button className="primary hero-action" onClick={() => setPicker("mock")}>
          開始模擬考 <ArrowRight size={21}/>
        </button>
      </div>
    </section>
    <div className="wa-links">
      <button onClick={() => start(drill(undefined, seen))}><Zap/>快速練習<ChevronRight/></button>
      <button onClick={() => setPicker("custom")}><SlidersHorizontal/>自訂練習<ChevronRight/></button>
    </div>
    <div className="section-heading"><h2>分類練習</h2><span>每次 10 題</span></div>
    <div className="category-grid">
      {categories.map(({ id, art, title, ids }) => {
        const count = ids.filter((key) => answered.has(key)).length;
        return <button key={id} className="category" onClick={() => start(drill(id, seen))}>
          <Art index={art}/>
          <span className="min-w-0 flex-1">
            <strong>{title}</strong>
            <span className="count">已答 {count} / {ids.length}</span>
            <ProgressBar count={count} total={ids.length}/>
          </span>
        </button>;
      })}
    </div>
    {picker === "mock" && <ExamSetup history={history} start={start} close={() => setPicker(null)}/>}
    {picker === "custom" && <Customize saved={progress.preferences} close={() => setPicker(null)}
      start={(prefs) => start(createCustomSession(prefs))}/>}
  </>;
}
