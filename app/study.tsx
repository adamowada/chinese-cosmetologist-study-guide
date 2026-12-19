import { useState } from "react";
import { Languages, ChevronRight } from "lucide-react";
import { practical, glossary, studyCards, diagnostic } from "../lib/bank";
import { Citations } from "./provenance";
import { Modal } from "./shared";

type Practice = { practice: (ids: string[]) => void };

export function Study({ practice, tasks, toggle, bilingual }: Practice & {
  tasks: number[]; toggle: (n: number) => void; bilingual: (timed: boolean) => void;
}) {
  const [tab, setTab] = useState(0);
  const [group, setGroup] = useState(0);
  const [setup, setSetup] = useState(false);
  const [timed, setTimed] = useState(false);
  const groups = Object.entries(glossary);
  return <section className="reading">
    <div className="section-heading"><h2>學習工具</h2></div>
    <div className="filters">
      {["複習卡","雙語詞彙","實作清單"].map((label,i) =>
        <button key={label} aria-pressed={tab===i} onClick={() => setTab(i)}>{label}</button>)}
    </div>
    <button className="range-button mb-5 gap-3" onClick={() => setSetup(true)}>
      <Languages className="text-accent" size={20}/>雙語練習<span>{diagnostic.questionIds.length} 題</span><ChevronRight size={18}/>
    </button>
    {setup && <Modal title="雙語練習" close={() => setSetup(false)}>
      <p className="mb-4 text-muted">60 題 · 可切換中英文 · 交卷後顯示答案</p>
      <div className="segments">
        <button aria-pressed={!timed} onClick={() => setTimed(false)}>不限時</button>
        <button aria-pressed={timed} onClick={() => setTimed(true)}>限時 {diagnostic.practiceMinutes} 分鐘</button>
      </div>
      <button className="primary mt-5 w-full" onClick={() => bilingual(timed)}>開始雙語練習</button>
    </Modal>}
    {tab===0 && <>
      {studyCards.map((card,i) => <details key={card.frontZh} className="hidden-answer">
        <summary>{i+1}．{card.frontZh}</summary>
        <p>{card.backZh}</p>
        <details className="sources"><summary>資料來源</summary><Citations ids={card.sources}/></details>
        <button className="link" onClick={() => practice(card.relatedPracticeIds)}>相關練習 · {card.relatedPracticeIds.length} 題</button>
      </details>)}
    </>}
    {tab===1 && <>
      <select aria-label="詞彙分類" value={group} onChange={(e) => setGroup(Number(e.target.value))}>
        {groups.map(([name,words],i) => <option key={name} value={i}>{name} · {words.length} 詞</option>)}
      </select>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {groups[group][1].map(([en,zh]) => <Word key={en} en={en} zh={zh}/>)}
      </div>
    </>}
    {tab===2 && <>
      <p className="my-4 font-bold">已練習 {tasks.length} / {practical.length} 項</p>
      {practical.map(([number,title]) => <label className="task" key={number}>
        <input type="checkbox" checked={tasks.includes(Number(number))} onChange={() => toggle(Number(number))}/>
        {number}．{title}
      </label>)}
      <a className="link mt-6" href="https://provexam.com/test-information/washington-department-of-licensing/bulletin.pdf#page=9" target="_blank" rel="noreferrer">查看考生公告</a>
    </>}
  </section>;
}

function Word({en,zh}: {en:string; zh:string}) {
  const [flip,setFlip] = useState(false);
  return <button className="word" lang={flip ? "zh-Hant" : "en"} aria-pressed={flip}
    onClick={() => setFlip(!flip)}>{flip ? zh : en}</button>;
}
