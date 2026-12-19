import { useState } from "react";
import { ArrowRight, BookOpenCheck, ChevronRight, CircleHelp, Clock3, FileText, History, House, LayoutGrid, NotebookPen, Shuffle, SlidersHorizontal, Languages, BookOpen, Library, CheckCircle2 } from "lucide-react";
import { questions, sections, topics, topicCodes, forms, waQuestions } from "../lib/bank";
import { EXAM_SIZE, EXAM_MINUTES, createCustomSession, createSession, createMock, createDiagnostic, drill, titleOf, type Progress, type Session } from "../lib/quiz";
import { Customize } from "./customize";
import { Art, Brand, Modal, ProgressBar } from "./shared";

const tabs = [
  ["home", "首頁", House],
  ["categories", "分類練習", LayoutGrid],
  ["study", "學習工具", Library],
  ["wrong", "錯題本", NotebookPen],
  ["history", "練習記錄", History],
] as const;
export type Tab = typeof tabs[number][0] | "audit";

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
      <button className="help" onClick={() => setHelp(true)}><CircleHelp size={19}/>使用說明</button>
    </div>
    {help && <Modal title="使用說明" close={() => setHelp(false)}>
      <div className="help-text space-y-4">
        <p><b>華州模擬考</b>三份固定試卷各有 110 題，其中 10 題是試測題，交卷後才會標示。計分題包含科學概念 45 題、美髮服務 55 題。練習成績只反映答對題數，並非官方換算分數。</p>
        <p><b>複習安排</b>先做 A 卷，找出兩個需要加強的專項，配合複習卡與實作清單練習。隔幾天做 B 卷，複習後再做 C 卷。想保留初次作答的參考價值，可等三卷都完成再做雙語練習。</p>
        <p><b>原題庫練習</b>隨機抽取 {EXAM_SIZE} 道不重複的單選題。開始後計時 {EXAM_MINUTES} 分鐘，離開頁面仍會計時。到時自動交卷，交卷前可修改答案。</p>
        <p><b>自定義練習</b>可選擇多個分類，設定題量、時長和答案顯示方式。點選建議時間可按模擬考試的節奏計時。選擇每題顯示答案後不能改選。限時練習到時自動提交。</p>
        <p><b>分類練習與錯題重練</b>不限時，選定後立即顯示答案，不能改選。可在答題卡中跳題或回看標記的題目。</p>
        <p><b>字體大小</b>答題時點選右上角的「Aa」，可隨時調整題目和選項的字號。</p>
        <p><b>成績與錯題</b>每道計分題分值相同，未作答不得分。交卷後，答錯及未答的計分題會分別列在錯題本，再次答對後移出。有解析的題會顯示題庫原注。</p>
        <p><b>本地保存</b>當前進度、錯題、每卷首次及最近 100 次記錄保存在本瀏覽器中。請使用同一設備和瀏覽器，清除站點數據會刪除記錄。</p>
        <p className="text-sm">本題庫供中文備考練習，非官方試題。請以現行考試大綱和當地規定為準。</p>
      </div>
    </Modal>}
  </header>;
}

type Launcher = { start: (s: Session, remember?: boolean) => void; resume: () => void; progress: Progress };

export function Resume({ active, resume }: { active: Session; resume: () => void }) {
  return <button className="resume flex w-full items-center gap-3 text-left" onClick={resume}>
    <BookOpenCheck size={23}/>
    <span className="flex-1"><b>{titleOf(active)}</b>　已答 {Object.keys(active.answers).length} / {active.ids.length} 題</span>
    <span className="flex items-center gap-1 font-bold">繼續{active.mode === "exam" ? "考試" : "練習"}<ChevronRight size={18}/></span>
  </button>;
}

export function Landing({ start, resume, progress, categoriesOnly, navigate }: Launcher & {
  categoriesOnly: boolean; navigate: (tab: Tab) => void;
}) {
  const [picker, setPicker] = useState<"mock" | "diagnostic" | null>(null);
  const next = forms.find((f) => !progress.history.some((r) => r.form === f.id)) ?? forms[0];
  const [choice, setForm] = useState<string>();
  const form = choice ?? next.id;
  const [paced, setPaced] = useState(false);
  const [customize, setCustomize] = useState(false);
  const { active, history } = progress;
  const exam = active?.mode === "exam" ? active : null;
  const seen = new Set([...progress.seen, ...(active?.visited ?? [])]);
  const studied = new Set(history.flatMap((r) => Object.keys(r.answers)));
  const custom = <button className="custom-action" onClick={() => setCustomize(true)}>
    <SlidersHorizontal size={18}/>自定義練習
  </button>;
  const art = [9,0,8,14,2,3,5,4];
  return <>
    {active && !(categoriesOnly && exam) && <Resume active={active} resume={resume}/>}
    {!categoriesOnly && <section className="hero wa-hero">
      <div className="hero-art" aria-hidden/>
      <div className="relative">
        <div className="guide-name">美容美髮備考指南</div>
        <h1>華州模擬考</h1>
        <div className="exam-meta">
          <span><FileText/>110 題</span>
          <span><Clock3/>90 分鐘</span>
          <span><CheckCircle2/>100 題計分</span>
        </div>
        <p>含 10 題不計分的試測題，請全部作答。</p>
        <div className="hero-buttons">
          <button className="primary hero-action" onClick={() => setPicker("mock")}>
            開始模擬考 <ArrowRight size={21}/>
          </button>
          {custom}
        </div>
      </div>
    </section>}
    {picker === "mock" && <Modal title="選擇試卷" close={() => setPicker(null)}>
      <p className="text-muted">110 題 · 90 分鐘 · 100 題計分</p>
      <p className="my-3 leading-7">含 10 題試測題，交卷後才會標示。請全部作答。離開頁面仍會計時，到時自動交卷。</p>
      <div className="form-list">
        {forms.map((f) => {
          const attempts = history.filter((r) => r.form === f.id);
          return <button key={f.id} aria-pressed={form === f.id} onClick={() => setForm(f.id)}>
            <b>{f.id} 卷</b><span>{attempts.length ? `已考 ${attempts[0].round} 次` : "尚未作答"}</span>
            <span>已練過 {f.questionIds.filter((id) => seen.has(id)).length} 題</span>
          </button>;
        })}
      </div>
      <p className="mt-4 text-sm text-muted">本練習為非官方模擬題，分數僅供複習參考。</p>
      <button className="primary mt-5 w-full" onClick={() => start(createMock(form))}>開始作答 · {form} 卷</button>
    </Modal>}
    {picker === "diagnostic" && <Modal title="雙語練習" close={() => setPicker(null)}>
      <p className="leading-7">60 題全部計分，交卷後顯示答案。作答中可切換中文、英文或中英對照。</p>
      <p className="my-4 text-muted">與 A、B、C 卷分別重疊 18、22、18 題。建議先做 A 卷。想測試三卷的初見表現，請完成三卷後再練習。</p>
      <div className="segments">
        <button aria-pressed={!paced} onClick={() => setPaced(false)}>不限時</button>
        <button aria-pressed={paced} onClick={() => setPaced(true)}>限時 49 分鐘</button>
      </div>
      <button className="primary mt-5 w-full" onClick={() => start(createDiagnostic(paced))}>開始雙語練習</button>
    </Modal>}
    {categoriesOnly && <section className="hero">
      <div className="hero-art" aria-hidden/>
      <div className="relative">
        <h1>原題庫練習</h1>
        <div className="exam-meta">
          <span><FileText/>{EXAM_SIZE} 道題</span>
          <span><Clock3/>{EXAM_MINUTES} 分鐘</span>
          <span><Shuffle/>隨機抽題</span>
        </div>
        <div className="hero-buttons">
          <button className="primary hero-action" onClick={() => exam ? resume() : start(createSession("exam"))}>
            {exam ? "繼續考試" : "開始考試"} <ArrowRight size={22}/>
          </button>
          {custom}
        </div>
        {exam && <p className="mt-3 text-sm text-muted">已答 {Object.keys(exam.answers).length} / {EXAM_SIZE} 題　
          <button className="link" onClick={() => start(createSession("exam"))}>重新考試</button>
        </p>}
      </div>
    </section>}
    {customize && <Customize saved={progress.preferences} close={() => setCustomize(false)}
      start={(prefs, remember) => start(createCustomSession(prefs), remember)}/>}
    {!categoriesOnly && <>
      <div className="wa-links">
        <button onClick={() => setPicker("diagnostic")}><Languages/>雙語練習<ChevronRight/></button>
        <button onClick={() => navigate("study")}><BookOpen/>學習工具<ChevronRight/></button>
        <button onClick={() => navigate("categories")}><LayoutGrid/>原題庫練習<ChevronRight/></button>
      </div>
      <div className="section-heading"><h2>專項練習</h2><span>每次 10 題 · 即時對答案</span></div>
      <div className="category-grid topics">
        {topicCodes.map((topic,i) => {
          const ids = waQuestions.filter((q) => q.topic === topic).map((q) => q.id);
          return <button key={topic} className="category" onClick={() => start(drill(topic,[...seen]))}>
            <Art index={art[i]}/><span className="min-w-0 flex-1">
              <strong>{topics[topic]}</strong>
              <span className="count">已練 {ids.filter((id) => seen.has(id)).length} / {ids.length} 題</span>
            </span>
          </button>;
        })}
      </div>
      <p className="mt-5 text-sm text-muted">專項和原題庫練習與模擬考有部分重疊。建議先做 A 卷，再加強較弱的專項。</p>
    </>}
    {categoriesOnly && <>
    <section>
      <div className="section-heading">
        <h2>分類練習</h2>
        <span>{sections.length} 個分類 <i>·</i> {questions.length} 道題</span>
      </div>
      <div className="category-grid">
        {sections.map(({ id, title, ids }, index) => {
          const continuing = active?.mode === "practice" && active.ids[0] === ids[0];
          const count = ids.filter((id) => studied.has(id)).length;
          return <button key={id} className="category" onClick={() =>
            continuing ? resume() : start(createSession("practice", ids))}>
            <Art index={index}/>
            <span className="min-w-0 flex-1">
              <strong>{title}</strong>
              <span className="count">{continuing ? "繼續練習" : categoriesOnly ? `已練 ${count} / ${ids.length} 題` : `${ids.length} 道題`}</span>
              {categoriesOnly && <ProgressBar count={count} total={ids.length}/>}
            </span>
            <ChevronRight className="chevron" size={19}/>
          </button>;
        })}
      </div>
    </section>
    </>}
  </>;
}
