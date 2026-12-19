import { sources, type ArchiveRow, type Question } from "../lib/bank";

export function Citations({ ids }: { ids: string[] }) {
  return <>{ids.map((id) => <a key={id} href={sources[id].url} target="_blank" rel="noreferrer">{sources[id].title}</a>)}</>;
}

export function Provenance({ q }: { q: Question | ArchiveRow }) {
  return <details className="sources">
    <summary>資料來源{q.page && ` · 原題第 ${q.page} 頁`}</summary>
    <Citations ids={q.sources}/>
    {"sourceDetail" in q && q.sourceDetail && <p>{q.sourceDetail}</p>}
    {q.bankRefs?.map((ref,i) => <a key={i} target="_blank" rel="noreferrer" href={sources[ref.source].url}>
      {sources[ref.source].title} · 工作項目 {ref.topic} · 第 {ref.number} 題
    </a>)}
  </details>;
}
