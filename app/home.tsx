import { useState } from "react";
import { ArrowRight, BookOpenCheck, ChevronRight, CircleHelp, Clock3, FileText, History, House, LayoutGrid, NotebookPen, Shuffle } from "lucide-react";
import { questions, sections } from "../lib/bank";
import { EXAM_SIZE, EXAM_MINUTES, createSession, titleOf, type Progress, type Session } from "../lib/quiz";
import { Art, Brand, Modal, ProgressBar } from "./shared";

const tabs = [
  ["home", "首页", House],
  ["categories", "分类练习", LayoutGrid],
  ["wrong", "错题本", NotebookPen],
  ["history", "练习记录", History],
] as const;
export type Tab = typeof tabs[number][0];

export function Header({ tab, navigate }: { tab: Tab; navigate: (tab: Tab) => void }) {
  const [help, setHelp] = useState(false);
  return <header className="site-header">
    <div className="wrap header-inner">
      <Brand home={() => navigate("home")} />
      <nav className="navigation" aria-label="主导航">
        {tabs.map(([key, label, Icon]) =>
          <button key={key} onClick={() => navigate(key)} aria-current={key === tab ? "page" : undefined}>
            <Icon size={21}/>{label}
          </button>)}
      </nav>
      <button className="help" onClick={() => setHelp(true)}><CircleHelp size={19}/>使用说明</button>
    </div>
    {help && <Modal title="使用说明" close={() => setHelp(false)}>
      <div className="help-text space-y-4">
        <p><b>模拟考试</b>随机抽取 {EXAM_SIZE} 道不重复的单选题。开始后计时 {EXAM_MINUTES} 分钟，离开页面仍会计时。到时自动交卷，交卷前可修改答案。</p>
        <p><b>分类练习与错题重练</b>不限时，选定后立即显示答案，不能改选。可在答题卡中跳题或回看标记的题目。</p>
        <p><b>成绩与错题</b>每题分值相同，未作答不得分。交卷后，答错的题自动加入错题本，再次答对后移出。有解析的题会显示题库原注。</p>
        <p><b>本地保存</b>当前进度、错题和最近 100 次记录保存在本浏览器中。请使用同一设备和浏览器，清除站点数据会删除记录。</p>
        <p className="text-sm">本题库供中文备考练习，非官方试题。请以现行考试大纲和当地规定为准。</p>
      </div>
    </Modal>}
  </header>;
}

type Launcher = { start: (s: Session) => void; resume: () => void; progress: Progress };

export function Resume({ active, resume }: { active: Session; resume: () => void }) {
  return <button className="resume flex w-full items-center gap-3 text-left" onClick={resume}>
    <BookOpenCheck size={23}/>
    <span className="flex-1"><b>{titleOf(active)}</b>　已答 {Object.keys(active.answers).length} / {active.ids.length} 题</span>
    <span className="flex items-center gap-1 font-bold">继续{active.mode === "exam" ? "考试" : "练习"}<ChevronRight size={18}/></span>
  </button>;
}

export function Landing({ start, resume, progress, categoriesOnly }: Launcher & { categoriesOnly: boolean }) {
  const { active, history } = progress;
  const exam = active?.mode === "exam" ? active : null;
  const seen = new Set(history.flatMap((r) => Object.keys(r.answers)));
  return <>
    {!categoriesOnly && <section className="hero">
      <div className="hero-art" aria-hidden/>
      <div className="relative">
        <h1>美容美发备考指南</h1>
        <div className="exam-meta">
          <span><FileText/>{EXAM_SIZE} 道题</span>
          <span><Clock3/>{EXAM_MINUTES} 分钟</span>
          <span><Shuffle/>随机抽题</span>
        </div>
        <div className="flex items-center gap-5">
          <button className="primary hero-action" onClick={() => exam ? resume() : start(createSession("exam"))}>
            {exam ? "继续考试" : "开始考试"} <ArrowRight size={22}/>
          </button>
        </div>
        {exam && <p className="mt-3 text-sm text-muted">已答 {Object.keys(exam.answers).length} / {EXAM_SIZE} 题　
          <button className="link" onClick={() => start(createSession("exam"))}>重新考试</button>
        </p>}
      </div>
    </section>}
    {active && (categoriesOnly || !exam) && <Resume active={active} resume={resume} />}
    <section>
      <div className="section-heading">
        <h2>分类练习</h2>
        <span>{sections.length} 个分类 <i>·</i> {questions.length} 道题</span>
      </div>
      <div className="category-grid">
        {sections.map(({ id, title, ids }, index) => {
          const continuing = active?.mode === "practice" && active.ids[0] === ids[0];
          const count = ids.filter((id) => seen.has(id)).length;
          return <button key={id} className="category" onClick={() =>
            continuing ? resume() : start(createSession("practice", ids))}>
            <Art index={index}/>
            <span className="min-w-0 flex-1">
              <strong>{title}</strong>
              <span className="count">{continuing ? "继续练习" : categoriesOnly ? `已练 ${count} / ${ids.length} 题` : `${ids.length} 道题`}</span>
              {categoriesOnly && <ProgressBar count={count} total={ids.length}/>}
            </span>
            <ChevronRight className="chevron" size={19}/>
          </button>;
        })}
      </div>
    </section>
  </>;
}
