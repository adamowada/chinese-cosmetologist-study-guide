import { useState } from "react";
import { ArrowLeft, ArrowRight, ChevronRight, Flag, Info, RotateCcw } from "lucide-react";
import { byId, categories, sectionName, sections, subjectName, subjectOf, type Topic } from "../lib/bank";
import { Provenance } from "./provenance";
import { breakdown, TAGS, type Tag, score, titleOf, type Result, type Progress } from "../lib/quiz";
import { Art } from "./shared";

type Mark = { tags: Progress["tags"]; tag: (id: string, value?: Tag) => void };
function Answer({ id, n, picked, flag, pilot, answer, tags, tag }: Mark & {
  id: string; n: number; picked?: number; flag?: boolean; pilot?: boolean; answer: number;
}) {
  const q = byId.get(id)!;
  const correct = picked === answer;
  const [more, setMore] = useState(false);
  return <article className="review-item">
    <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
      <span>第 {n} 題</span><span>{subjectName(subjectOf(q))}</span>
      {pilot && <span className="tag">試測題，不計分</span>}
      {flag && <Flag className="flag-icon" size={15} fill="currentColor" aria-label="已標記"/>}
      <b className={`ml-auto ${correct ? "text-good" : "text-bad"}`}>{correct ? "正確" : picked !== undefined ? "錯誤" : "未答"}</b>
      <button className="icon-button" aria-label={`第 ${n} 題資訊`} aria-expanded={more} onClick={() => setMore(!more)}>
        <Info size={18}/>
      </button>
    </div>
    <h3 lang="zh-Hant">{q.question}</h3>
    {!correct && picked !== undefined && <p className="text-bad">你的答案　{picked}．{q.options[picked - 1]}</p>}
    <p className="text-good">正確答案　{answer}．{q.options[answer - 1]}</p>
    {q.note && <p className="feedback"><b>解析　</b><span lang="zh-Hant">{q.note}</span></p>}
    {more && <div className="mt-3 border-t border-line pt-3">
      {!correct && !pilot && <div className="mistake-tags" aria-label="錯題原因">
        {TAGS.map((label) => <button key={label} aria-pressed={tags[id] === label}
          onClick={() => tag(id, tags[id] === label ? undefined : label)}>{label}</button>)}
    </div>}
    <Provenance q={q}/>
    {q.questionEn && <details className="sources"><summary>英文對照</summary>
      <p lang="en">{q.questionEn}</p><ol lang="en" className="list-decimal pl-6">
        {q.optionsEn?.map((text,i) => <li key={i}>{text}</li>)}
      </ol></details>}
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
  const [blank, setBlank] = useState(!Object.keys(data.wrong).length && data.blanks.length > 0);
  const [filter, setFilter] = useState("");
  const wrong = Object.keys(data.wrong);
  const ids = (blank ? data.blanks : wrong).filter((id) => !filter || data.tags[id] === filter).slice().reverse();
  return <section className="reading">
    <div className="section-heading">
      <h2>錯題本</h2>
      {!!ids.length && <button className="primary" onClick={() => retry(ids)}><RotateCcw size={18}/>{blank ? "練習未答題" : "重練錯題"}</button>}
    </div>
    <div className="filters flex-wrap">
      <button aria-pressed={!blank} onClick={() => setBlank(false)}>答錯 {wrong.length}</button>
      <button aria-pressed={blank} onClick={() => setBlank(true)}>未答 {data.blanks.length}</button>
      {(!!filter || !!Object.keys(data.tags).length) && <select aria-label="錯題原因" value={filter} onChange={(e) => setFilter(e.target.value)}>
        <option value="">全部原因</option>{TAGS.map((t) => <option key={t}>{t}</option>)}
      </select>}
    </div>
    {ids.length ? <>
      {ids.map((id, i) => <details key={id} className="hidden-answer">
        <summary>{i+1}．{byId.get(id)!.question} <span>{data.tags[id]}　查看答案</span></summary>
        <Answer id={id} n={i + 1} picked={data.wrong[id]} answer={byId.get(id)!.answer} tags={data.tags} tag={tag}/>
      </details>)}
    </> : <Empty index={14} message={filter ? "沒有符合條件的題目" : blank ? "暫無未答題" : "暫無錯題"} home={home}/>}
  </section>;
}

function formatDate(time: number) {
  return new Date(time).toLocaleString("zh-CN", {
    year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false,
  });
}

function customSummary(r: Result) {
  if (!r.settings) return null;
  const { minutes, count, sectionIds } = r.settings;
  const list = sectionIds[0].startsWith("1.") ? sections : categories;
  const range = sectionIds.length === list.length ? "全部分類"
    : sectionIds.length > 2 ? `${sectionIds.length} 個分類`
    : sectionIds.map((id) => categories.find((c) => c.id === id)?.title ?? sectionName(id)).join("、");
  return <span className="mt-1 block text-sm text-muted">
    {count} 題 · {minutes ? `${minutes} 分鐘` : "不限時"} · {range}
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
      <button aria-pressed={first} onClick={() => setFirst(true)}>首次成績</button>
    </div>
    <div className="section-heading"><h2>練習記錄</h2><span>共 {list.length} 次</span></div>
    {list.length ? list.map((r, i) => {
      const stats = score(r);
      return <button className="history-item" key={i} onClick={() => view(r)}>
        <span className="flex-1">
          <b>{titleOf(r)}</b>
          {r.mode === "mock" && <span className="block text-sm text-muted">{r.round === 1 ? "首次" : `第 ${r.round} 次`}</span>}
          {customSummary(r)}
          <span className="mt-1 block text-sm text-muted">{formatDate(r.finishedAt)}</span>
        </span>
        <span className="text-right">
          <b className="text-accent">{stats.percent} 分</b>
          <span className="mt-1 block text-sm text-muted">答對 {stats.correct} / {stats.correct + stats.missed.length} 題</span>
        </span>
        <ChevronRight className="chevron" size={20}/>
      </button>;
    }) : <Empty index={15} message="暫無練習記錄" home={home}/>}
  </section>;
}

function Analysis({ result, train, showPilots }: {
  result: Result; train: (t: Topic) => void; showPilots: () => void;
}) {
  const stats = breakdown(result);
  const fraction = (row: typeof stats.science) => row.total ? `${row.correct} / ${row.total}` : "尚無紀錄";
  const accuracy = (row: typeof stats.science) => row.correct / (row.total - row.blank);
  const weak = stats.topics.filter((row) => row.correct < row.total - row.blank)
    .sort((a,b) => accuracy(a) - accuracy(b)).slice(0,2);
  return <details className="analysis">
    <summary>查看詳細分析</summary>
    <div className="flex flex-wrap gap-4 font-bold">
      <span>科學概念 {fraction(stats.science)}</span><span>美髮服務 {fraction(stats.services)}</span>
    </div>
    {stats.pilots.total > 0 && <p>另有 {stats.pilots.total} 題試測題不計分，答對 {stats.pilots.correct} 題。
      <button className="link" onClick={showPilots}>查看試測題</button>
    </p>}
    <p>{result.round === 1 ? "首次作答" : `第 ${result.round} 次`} · 先前已練過 {result.prior} 題</p>
    {!!weak.length && <h3>建議加強</h3>}
    {weak.map((row) => <button key={row.topic} className="weak-link" onClick={() => train(row.topic)}>
      <b>{subjectName(row.topic)}</b><span>{fraction(row)}</span><span>練習 <ChevronRight size={16}/></span>
    </button>)}
    <h3>分類成績</h3>
    {stats.topics.map((row) => <p key={row.topic}>{subjectName(row.topic)}　{fraction(row)}</p>)}
  </details>;
}

export function Report({ result: r, retry, back, inHistory, repeat, train, tags, tag }: Mark & {
  train: (t: Topic) => void;
  result: Result; retry: (ids: string[]) => void; back: () => void; inHistory: boolean; repeat: () => void;
}) {
  const { correct, skipped, incorrect, missed } = score(r);
  const [filter, setFilter] = useState(incorrect ? "錯題" : skipped ? "未答" : "全部");
  const wa = r.mode === "mock" || r.mode === "diagnostic";
  const retrySkipped = filter === "未答" || incorrect === 0;
  const retryIds = missed.filter((id) => retrySkipped === (r.answers[id] === undefined));
  const flags = new Set(r.flags);
  const pilots = new Set(r.pilotIds);
  const filters = [
    {label:"錯題", count:incorrect},
    {label:"未答", count:skipped},
    {label:"標記", count:flags.size},
    {label:"全部", count:r.ids.length},
    {label:"試測題", count:filter === "試測題" ? pilots.size : 0},
  ].filter(({count}) => count > 0);
  const items = r.ids.map((id, i) => ({
    id, n: i + 1, picked: r.answers[id], flag: flags.has(id), pilot: pilots.has(id), answer:r.keys[i],
  })).filter(({ picked, flag, pilot, answer }) => {
    if (filter === "錯題") return !pilot && picked !== undefined && picked !== answer;
    if (filter === "未答") return !pilot && picked === undefined;
    if (filter === "標記") return flag;
    if (filter === "試測題") return pilot;
    return true;
  });
  return <div className="reading" data-size={r.fontSize}>
    <div className="mb-3 flex items-center justify-between gap-2">
      <button className="quiet flex items-center gap-2" onClick={back}>
        <ArrowLeft size={18}/>{inHistory ? "返回記錄" : "返回首頁"}
      </button>
      <button className="link text-sm" onClick={repeat}><RotateCcw size={16}/>再練一次</button>
    </div>
    <section className="summary">
      <h1 className="text-xl font-bold">{titleOf(r)} · 成績</h1>
      {customSummary(r)}
      {r.expired && <p className="mt-1 text-sm text-muted">時間到，已自動交卷</p>}
      <strong>{correct}<small> / {correct + missed.length}</small></strong>
      <p>答對 {correct} 題　答錯 {incorrect} 題　未答 {skipped} 題</p>
      {!!retryIds.length && <button className="primary mt-4" onClick={() => retry(retryIds)}>
        <RotateCcw size={17}/>{retrySkipped ? "練習未答題" : "重練錯題"}
      </button>}
    </section>
    {wa && <Analysis result={r} train={train} showPilots={() => {
      setFilter("試測題");
      document.getElementById("answers")?.focus();
    }}/>}
    <div className="section-heading"><h2 id="answers" tabIndex={-1}>答題詳情</h2></div>
    {filters.length > 1 && <div className="filters result-filters">
      {filters.map(({label, count}) => <button key={label} aria-pressed={filter === label} onClick={() => setFilter(label)}>
        {label}{label !== "全部" && ` ${count}`}
      </button>)}
    </div>}
    {items.map((item) => <Answer key={item.id} {...item} tags={tags} tag={tag}/>)}
  </div>;
}
