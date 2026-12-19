import { useState } from "react";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { archive, audit, byId, practical, glossary, studyCards, sectionName } from "../lib/bank";
import { Citations, Provenance } from "./provenance";

type Practice = { practice: (ids: string[]) => void };

export function Study({ practice, tasks, toggle, openAudit }: Practice & {
  tasks: number[]; toggle: (n: number) => void; openAudit: () => void;
}) {
  const [tab, setTab] = useState(0);
  const [group, setGroup] = useState(0);
  const groups = Object.entries(glossary);
  return <section className="reading">
    <div className="section-heading"><h2>學習工具</h2></div>
    <div className="filters">
      {["複習卡","雙語詞彙","實作清單"].map((label,i) =>
        <button key={label} aria-pressed={tab===i} onClick={() => setTab(i)}>{label}</button>)}
    </div>
    <button className="range-button mb-5" onClick={openAudit}>原題勘誤與複習<span>121 題</span><ChevronRight size={18}/></button>
    {tab===0 && <>
      <p className="mb-4 text-muted">先試著回想，再展開卡片核對。相關練習會在每題作答後顯示答案。</p>
      {studyCards.map((card,i) => <details key={card.frontZh} className="hidden-answer">
        <summary>{i+1}．{card.frontZh}</summary>
        <p>{card.backZh}</p>
        <div className="sources"><Citations ids={card.sources}/></div>
        <button className="link" onClick={() => practice(card.relatedPracticeIds)}>相關練習 · {card.relatedPracticeIds.length} 題</button>
      </details>)}
    </>}
    {tab===1 && <>
      <select aria-label="詞彙分類" value={group} onChange={(e) => setGroup(Number(e.target.value))}>
        {groups.map(([name,words],i) => <option key={name} value={i}>{name} · {words.length} 詞</option>)}
      </select>
      <p className="my-4 text-muted">共 59 組詞彙，點選卡片翻面。</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {groups[group][1].map(([en,zh]) => <Word key={en} en={en} zh={zh}/>)}
      </div>
    </>}
    {tab===2 && <>
      <p className="leading-7">華州美容師實作考試共 295 分鐘。請配合課程教材練習，依原公告編號列出。勾選僅供自己記錄，不計入筆試成績。</p>
      <p className="my-4 font-bold">已練習 {tasks.length} / {practical.length} 項</p>
      {practical.map(([number,title]) => <label className="task" key={number}>
        <input type="checkbox" checked={tasks.includes(Number(number))} onChange={() => toggle(Number(number))}/>
        {number}．{title}
      </label>)}
      <a className="link mt-6" href="https://provexam.com/test-information/washington-department-of-licensing/bulletin.pdf#page=9" target="_blank" rel="noreferrer">查看考生公告第 5.3 節</a>
    </>}
  </section>;
}

function Word({en,zh}: {en:string; zh:string}) {
  const [flip,setFlip] = useState(false);
  return <button className="word" lang={flip ? "zh-Hant" : "en"} aria-pressed={flip}
    onClick={() => setFlip(!flip)}>{flip ? zh : en}</button>;
}

const actions: Record<string,string> = {
  replace: "重學觀念", review: "延伸閱讀", skip: "可略過", duplicate: "重複題",
};
const statuses: Record<string,string> = {
  invalid: "題目有誤", ambiguous: "無唯一答案", reference_only: "僅供參考", bank_match: "題庫相符",
};

export function Audit({ practice, back }: Practice & { back: () => void }) {
  const [query,setQuery] = useState("");
  const [action,setAction] = useState("");
  const [status,setStatus] = useState("");
  const text = query.trim().toLowerCase();
  const matches = audit.filter(({row,group}) => (!action || group.action === action) && (!status || row.status === status)
    && (archive.has(text) ? row.id === text :
      [row.id, row.question, row.pdfText, row.note, group.reviewZh, sectionName(row.section)].join(" ").toLowerCase().includes(text)));
  const linked = Array.from(new Set(matches.flatMap(({group}) => group.relatedPracticeIds)));
  return <section className="reading">
    <button className="quiet mb-4 flex items-center gap-2" onClick={back}><ArrowLeft size={17}/>返回學習工具</button>
    <div className="section-heading"><h2>原題勘誤與複習</h2></div>
    <p className="text-muted">這 121 題不計分。相關練習是觀念相近的新題，作答後立即顯示答案。</p>
    <div className="audit-controls">
      <input type="search" aria-label="搜尋原題" placeholder="輸入題號或關鍵字" value={query} onChange={(e) => setQuery(e.target.value)}/>
      <select aria-label="複習建議" value={action} onChange={(e) => setAction(e.target.value)}>
        <option value="">全部建議</option>{Object.entries(actions).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      <select aria-label="原題狀態" value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="">全部狀態</option>{Object.entries(statuses).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
      </select>
    </div>
    <div className="mb-4 flex flex-wrap items-center justify-between">
      <span role="status">找到 {matches.length} 題</span>
      {!!linked.length && <button className="link" onClick={() => practice(linked)}>合併相關練習 · {linked.length} 題</button>}
    </div>
    {matches.map(({row:q,group:g}) => <article className="review-item" key={q.id}>
      <div className="text-sm text-muted">{q.id} · {sectionName(q.section)} · 第 {q.page} 頁 · {statuses[q.status]}</div>
      <h3>{q.question}</h3>
      <b>{actions[g.action]}</b><p>複習建議　{g.reviewZh}</p>
      {g.relatedPracticeIds.length > 0 && <button className="link" onClick={() => practice(g.relatedPracticeIds)}>相關練習 · {g.relatedPracticeIds.length} 題</button>}
      {q.duplicateOf && <button className="link" onClick={() => {
        const target = q.duplicateOf!;
        if (byId.has(target)) practice([target]);
        else {setAction("");setStatus("");setQuery(target);window.scrollTo(0,0);}
      }}>{byId.has(q.duplicateOf) ? "練習原題" : "查看原題建議"} {q.duplicateOf}</button>}
      <details className="sources"><summary>舊題資料，請勿作為實務指引</summary>
        <p className="whitespace-pre-line">{q.pdfText}</p><p>{q.note}</p>
        {q.answer === null ? <p>無可靠答案</p> : <p>歷史資料　{q.answerText}</p>}
        <details><summary>英文說明</summary><p lang="en">{g.why}</p></details>
        <Provenance q={q}/>
      </details>
    </article>)}
  </section>;
}
