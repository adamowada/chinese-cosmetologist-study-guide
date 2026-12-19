import { useState } from "react";
import { ArrowLeft, ArrowRight, ChevronRight, Flag, RotateCcw } from "lucide-react";
import { byId, sectionName, sections, topics, type Topic } from "../lib/bank";
import { Provenance } from "./provenance";
import { breakdown, TAGS, type Tag, score, titleOf, type Result, type Progress } from "../lib/quiz";
import { Art } from "./shared";

type Mark = { tags: Progress["tags"]; tag: (id: string, value?: Tag) => void };
function Answer({ id, n, picked, flag, pilot, answer, tags, tag }: Mark & {
  id: string; n: number; picked?: number; flag?: boolean; pilot?: boolean; answer: number;
}) {
  const q = byId.get(id)!;
  const correct = picked === answer;
  return <article className="review-item">
    <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
      <span>第 {n} 題</span><span>{q.topic ? topics[q.topic] : sectionName(q.section)}</span>
      {pilot && <span className="tag">試測題，不計分</span>}
      {flag && <Flag className="flag-icon" size={15} fill="currentColor" aria-label="已標記"/>}
      <b className={`ml-auto ${correct ? "text-good" : "text-bad"}`}>{correct ? "正確" : picked !== undefined ? "錯誤" : "未答"}</b>
    </div>
    <h3 lang="zh-Hant">{q.question}</h3>
    <p className={correct ? "text-good" : "text-bad"}>你的答案　{picked !== undefined ? `${picked}．${q.options[picked - 1]}` : "未作答"}</p>
    <p className="text-good">正確答案　{answer}．{q.options[answer - 1]}</p>
    {q.note && <p className="feedback"><b>解析　</b><span lang="zh-Hant">{q.note}</span></p>}
    <Provenance q={q}/>
    {q.questionEn && <details className="sources"><summary>英文對照</summary>
      <p lang="en">{q.questionEn}</p><ol lang="en" className="list-decimal pl-6">
        {q.optionsEn?.map((text,i) => <li key={i}>{text}</li>)}
      </ol></details>}
    {!correct && !pilot && <div className="mistake-tags" aria-label="錯題原因">
      {TAGS.map((label) => <button key={label} aria-pressed={tags[id] === label}
        onClick={() => tag(id, tags[id] === label ? undefined : label)}>{label}</button>)}
    </div>}
  </article>;
}

function Empty({ index, message, home }: { index: number; message: string; home: () => void }) {
  return <div className="empty">
    <Art index={index}/>
    <p>{message}</p>
    <button className="outline-btn" onClick={home}>去練習<ArrowRight size={18}/></button>
  </div>;
}

export function WrongBook({ data, retry, home, tag }: Mark & {
  data: Progress; retry: (ids: string[]) => void; home: () => void;
}) {
  const [blank, setBlank] = useState(false);
  const [filter, setFilter] = useState("");
  const wrong = Object.keys(data.wrong);
  const ids = (blank ? data.blanks : wrong).filter((id) => !filter || data.tags[id] === filter).slice().reverse();
  return <section className="reading">
    <div className="section-heading">
      <h2>錯題複習</h2>
      {!!ids.length && <button className="primary" onClick={() => retry(ids)}><RotateCcw size={18}/>{blank ? "練習未答題" : "重練錯題"}</button>}
    </div>
    <div className="filters flex-wrap">
      <button aria-pressed={!blank} onClick={() => setBlank(false)}>答錯 {wrong.length}</button>
      <button aria-pressed={blank} onClick={() => setBlank(true)}>未答 {data.blanks.length}</button>
      <select aria-label="錯題原因" value={filter} onChange={(e) => setFilter(e.target.value)}>
        <option value="">全部原因</option>{TAGS.map((t) => <option key={t}>{t}</option>)}
      </select>
    </div>
    {ids.length ? <>
      <p className="mb-5 text-muted">可先重練，再展開核對答案。答對並提交後自動移出。</p>
      {ids.map((id, i) => <details key={id} className="hidden-answer">
        <summary>{i+1}．{byId.get(id)!.question} <span>{data.tags[id]}　查看答案</span></summary>
        <Answer id={id} n={i + 1} picked={data.wrong[id]} answer={byId.get(id)!.answer} tags={data.tags} tag={tag}/>
      </details>)}
    </> : <Empty index={14} message={blank ? "暫無未答題" : "暫無錯題，提交後答錯的題目會保存在這裡。"} home={home}/>}
  </section>;
}

function formatDate(time: number) {
  return new Date(time).toLocaleString("zh-CN", {
    year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false,
  });
}

function customSummary(r: Result, detailed = false) {
  const config = r.settings;
  if (!config) return null;
  const { minutes, count, sectionIds, feedback } = config;
  const range = sectionIds.length === sections.length ? "全部分類"
    : detailed ? sectionIds.map(sectionName).join("、") : `${sectionIds.length} 個分類`;
  return <span className="mt-1 block text-sm text-muted">
    {count} 題 · {minutes ? `${minutes} 分鐘` : "不限時"} · {range}
    {detailed && <> · {feedback === "after" ? "提交後顯示答案" : "每題作答後顯示答案"} · {r.fontSize === "标准" ? "標準" : r.fontSize}字號</>}
  </span>;
}

export function HistoryList({ history, view, home }: {
  history: Result[]; view: (r: Result) => void; home: () => void;
}) {
  const [first, setFirst] = useState(false);
  const list = first ? history.filter((r) => r.mode === "mock" && r.round === 1) : history;
  return <section className="reading">
    <div className="filters">
      <button aria-pressed={!first} onClick={() => setFirst(false)}>全部</button>
      <button aria-pressed={first} onClick={() => setFirst(true)}>各卷首次作答</button>
    </div>
    <div className="section-heading"><h2>練習記錄</h2><span>共 {list.length} 次</span></div>
    {list.length ? list.map((r, i) => {
      const stats = score(r);
      return <button className="history-item" key={i} onClick={() => view(r)}>
        <span className="flex-1">
          <b>{titleOf(r)}</b>
          {r.mode === "mock" && <span className="block text-sm text-muted">{r.round === 1 ? "首次" : `第 ${r.round} 次`} · 先前已練過 {r.prior} 題</span>}
          {customSummary(r)}
          <span className="mt-1 block text-sm text-muted">{formatDate(r.finishedAt)}</span>
        </span>
        <span className="text-right">
          <b className="text-accent">{stats.percent} 分</b>
          <span className="mt-1 block text-sm text-muted">答對 {stats.correct} / {stats.correct + stats.missed.length} 題</span>
        </span>
        <ChevronRight className="chevron" size={20}/>
      </button>;
    }) : <Empty index={15} message="暫無練習記錄，完成考試或練習後可在這裡回顧成績。" home={home}/>}
  </section>;
}

function Analysis({ result, train }: { result: Result; train: (t: Topic) => void }) {
  const stats = breakdown(result);
  const fraction = (row: typeof stats.science) => row.total ? `${row.correct} / ${row.total}` : "尚無紀錄";
  const weak = stats.topics.filter((row) => row.total && row.correct < row.total)
    .sort((a,b) => a.correct / a.total - b.correct / b.total).slice(0,2);
  return <div className="analysis">
    <div className="flex flex-wrap gap-4 font-bold">
      <span>科學概念 {fraction(stats.science)}</span><span>美髮服務 {fraction(stats.services)}</span>
    </div>
    {stats.pilots.total > 0 && <p>試測題共 {stats.pilots.total} 題，答對 {stats.pilots.correct} 題，未答 {stats.pilots.blank} 題。不計入成績或錯題。</p>}
    <p>本練習為非官方模擬題，分數僅供複習參考。</p>
    {!!weak.length && <h3>建議加強</h3>}
    {weak.map((row) => <button key={row.topic} className="weak-link" onClick={() => train(row.topic)}>
      <b>{topics[row.topic]}</b><span>答對 {fraction(row)}</span><span>練習 <ChevronRight size={16}/></span>
    </button>)}
    <details><summary>查看八個專項的答對題數</summary>
      {stats.topics.map((row) => <p key={row.topic}>{topics[row.topic]}　{fraction(row)}</p>)}
    </details>
  </div>;
}

export function Report({ result: r, retry, back, inHistory, repeat, train, tags, tag }: Mark & {
  train: (t: Topic) => void;
  result: Result; retry: (ids: string[]) => void; back: () => void; inHistory: boolean; repeat: () => void;
}) {
  const { correct, skipped, incorrect, missed, percent } = score(r);
  const [filter, setFilter] = useState(0);
  const wa = r.mode === "mock" || r.mode === "diagnostic";
  const filters = ["全部", "答錯", "未答", "標記", ...(r.mode === "mock" ? ["試測題"] : [])];
  const retrySkipped = filter === 2 || incorrect === 0;
  const retryIds = missed.filter((id) => retrySkipped ? r.answers[id] === undefined : r.answers[id] !== undefined);
  const items = r.ids.map((id, i) => ({ id, n: i + 1, picked: r.answers[id], flag: r.flags.includes(id), pilot: r.pilotIds?.includes(id), answer:r.keys[i] }))
    .filter(({ picked, flag, pilot, answer }) => [true, !pilot && picked !== undefined && picked !== answer, !pilot && picked === undefined, flag, pilot][filter]);
  return <div className="reading" data-size={r.fontSize}>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
      <button className="quiet flex items-center gap-2" onClick={back}>
        <ArrowLeft size={18}/>{inHistory ? "返回練習記錄" : "返回首頁"}
      </button>
      <button className="link min-h-10 text-sm" onClick={repeat}><RotateCcw size={16}/>按原設定再練一次</button>
    </div>
    <section className="summary">
      <div className="flex-1 basis-60">
        <h1 className="text-xl font-bold">{titleOf(r)}成績</h1>
        {wa && <p>{r.round === 1 ? "首次作答" : `第 ${r.round} 次`} · 先前已練過 {r.prior} 題</p>}
        {customSummary(r, true)}
        <p className="mt-1 text-sm text-muted">{formatDate(r.finishedAt)}{r.expired && " · 時間到，已自動交卷"}</p>
        <p className="mt-4">答對 {correct} 題　答錯 {incorrect} 題　未答 {skipped} 題</p>
      </div>
      <strong>{wa ? <><small>本次答對 </small>{correct}<small> / {correct + missed.length}</small></> : <>{percent}<small> 分</small></>}</strong>
    </section>
    {wa && <Analysis result={r} train={train}/>}
    <div className="section-heading">
      <h2>答題詳情</h2>
      {!!retryIds.length && <button className="primary" onClick={() => retry(retryIds)}>
        <RotateCcw size={17}/>{retrySkipped ? "練習未答題" : "重練錯題"}
      </button>}
    </div>
    <div className="filters">
      {filters.map((label, i) => <button key={label} aria-pressed={filter === i} onClick={() => setFilter(i)}>{label}</button>)}
    </div>
    {items.length ? items.map((item) => <Answer key={item.id} {...item} tags={tags} tag={tag}/>) :
      <p className="py-10 text-center text-muted">沒有符合條件的題目</p>}
  </div>;
}
