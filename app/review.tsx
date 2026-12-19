import { useState } from "react";
import { ArrowLeft, ArrowRight, ChevronRight, Flag, RotateCcw } from "lucide-react";
import { byId, sectionName } from "../lib/bank";
import { score, titleOf, type Result, type Progress } from "../lib/quiz";
import { Art } from "./shared";

function Answer({ id, n, picked, flag }: { id: string; n: number; picked?: number; flag?: boolean }) {
  const q = byId.get(id)!;
  const correct = picked === q.answer;
  return <article className="review-item">
    <div className="flex items-center gap-3 text-sm text-muted">
      <span>第 {n} 题</span><span>{sectionName(q.section)}</span>
      {flag && <Flag className="flag-icon" size={15} fill="currentColor" aria-label="已标记"/>}
      <b className={`ml-auto ${correct ? "text-good" : "text-bad"}`}>{correct ? "正确" : picked ? "错误" : "未答"}</b>
    </div>
    <h3 lang="zh-Hant">{q.question}</h3>
    {!correct && <p className="text-bad">你的答案　{picked ? `${picked}．${q.options[picked - 1]}` : "未作答"}</p>}
    <p className="text-good">正确答案　{q.answer}．{q.options[q.answer - 1]}</p>
    {q.note && <p className="feedback"><b>解析　</b><span lang="zh-Hant">{q.note}</span></p>}
  </article>;
}

function Empty({ index, message, home }: { index: number; message: string; home: () => void }) {
  return <div className="empty">
    <Art index={index}/>
    <p>{message}</p>
    <button className="outline-btn" onClick={home}>去练习<ArrowRight size={18}/></button>
  </div>;
}

export function WrongBook({ wrong, retry, home }: {
  wrong: Progress["wrong"]; retry: (ids: string[]) => void; home: () => void;
}) {
  const ids = Object.keys(wrong).reverse();
  return <section className="reading">
    <div className="section-heading">
      <h2>错题本 <small>共 {ids.length} 题</small></h2>
      {!!ids.length && <button className="primary" onClick={() => retry(ids)}><RotateCcw size={18}/>重练错题</button>}
    </div>
    {ids.length ? <>
      <p className="mb-5 text-muted">再次答对并提交后，题目将自动移出错题本。</p>
      {ids.map((id, i) => <Answer key={id} id={id} n={i + 1} picked={wrong[id]}/>)}
    </> : <Empty index={14} message="暂无错题，提交后答错的题目会保存在这里。" home={home}/>}
  </section>;
}

function formatDate(time: number) {
  return new Date(time).toLocaleString("zh-CN", {
    year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false,
  });
}

export function HistoryList({ history, view, home }: {
  history: Result[]; view: (r: Result) => void; home: () => void;
}) {
  return <section className="reading">
    <div className="section-heading"><h2>练习记录</h2><span>共 {history.length} 次</span></div>
    {history.length ? history.map((r, i) => {
      const stats = score(r);
      return <button className="history-item" key={i} onClick={() => view(r)}>
        <span className="flex-1">
          <b>{titleOf(r)}</b>
          <span className="mt-1 block text-sm text-muted">{formatDate(r.finishedAt)}</span>
        </span>
        <span className="text-right">
          <b className="text-accent">{stats.percent} 分</b>
          <span className="mt-1 block text-sm text-muted">答对 {stats.correct} / {r.ids.length} 题</span>
        </span>
        <ChevronRight className="chevron" size={20}/>
      </button>;
    }) : <Empty index={15} message="暂无练习记录，完成考试或练习后可在这里回顾成绩。" home={home}/>}
  </section>;
}

export function Report({ result: r, retry, back, inHistory }: {
  result: Result; retry: (ids: string[]) => void; back: () => void; inHistory: boolean;
}) {
  const { correct, skipped, incorrect, missed, percent } = score(r);
  const [filter, setFilter] = useState(0);
  const filters = ["全部", "答错", "未答", "标记"];
  const retrySkipped = filter === 2 || incorrect === 0;
  const retryIds = missed.filter((id) => retrySkipped ? !r.answers[id] : !!r.answers[id]);
  const items = r.ids.map((id, i) => ({ id, n: i + 1, picked: r.answers[id], flag: r.flags.includes(id) }))
    .filter(({ id, picked, flag }) => [true, picked && picked !== byId.get(id)!.answer, !picked, flag][filter]);
  return <div className="reading">
    <button className="quiet mb-5 flex items-center gap-2" onClick={back}>
      <ArrowLeft size={18}/>{inHistory ? "返回练习记录" : "返回首页"}
    </button>
    <section className="summary">
      <div>
        <h1 className="text-xl font-bold">{titleOf(r)}成绩</h1>
        <p className="mt-1 text-sm text-muted">{formatDate(r.finishedAt)}{r.expired && " · 时间到，已自动交卷"}</p>
        <p className="mt-4">答对 {correct} 题　答错 {incorrect} 题　未答 {skipped} 题</p>
      </div>
      <strong>{percent}<small> 分</small></strong>
    </section>
    <div className="section-heading">
      <h2>答题详情</h2>
      {!!retryIds.length && <button className="primary" onClick={() => retry(retryIds)}>
        <RotateCcw size={17}/>{retrySkipped ? "练习未答题" : "重练错题"}
      </button>}
    </div>
    <div className="filters">
      {filters.map((label, i) => <button key={label} aria-pressed={filter === i} onClick={() => setFilter(i)}>{label}</button>)}
    </div>
    {items.length ? items.map((item) => <Answer key={item.id} {...item}/>) :
      <p className="py-10 text-center text-muted">没有符合条件的题目</p>}
  </div>;
}
