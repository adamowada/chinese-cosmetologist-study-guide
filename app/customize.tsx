import { useState } from "react";
import { ArrowRight, ChevronRight, RotateCcw } from "lucide-react";
import { sections } from "../lib/bank";
import { defaults, FONT_SIZES, MAX_MINUTES, questionPool, suggestedMinutes, validSettings,
  type FontSize, type Preferences, type Settings } from "../lib/quiz";
import { Modal } from "./shared";

export function FontPicker({ value, change }: { value: FontSize; change: (size: FontSize) => void }) {
  return <div className="segments font-picker" role="group" aria-label="字體大小">
    {FONT_SIZES.map((size) => <button key={size} aria-pressed={size === value}
      onClick={() => change(size)}>{size === "标准" ? "標準" : size}</button>)}
  </div>;
}

function NumberPicker({ minutes = false, max, value, change }: {
  minutes?: boolean; max: number; value: number | null; change: (n: number | null) => void;
}) {
  const presets = minutes ? [null, 30, 60, 90] : [10, 25, 50, 110];
  const [editing, setEditing] = useState(false);
  const custom = editing || !presets.includes(value);
  const invalid = value !== null && (!Number.isInteger(value) || value < 1 || value > max);
  const field = minutes ? "練習時間" : "題目數量";
  return <>
    <div className="segments numeric" role="group" aria-label={field}>
      {presets.map((n) => <button key={n ?? "none"} disabled={n !== null && n > max}
        aria-pressed={!custom && value === n}
        onClick={() => change(n)}>
        {n ?? "不限時"}
      </button>)}
      <input aria-label={`自定義${field}`} placeholder="自定義" inputMode="numeric" autoComplete="off"
        aria-invalid={invalid} className={custom ? "filled" : ""}
        value={custom && value ? value : ""} onBlur={() => setEditing(false)} maxLength={4}
        onChange={(event) => {
          const text = event.target.value.normalize("NFKC");
          if (!/^\d*$/.test(text)) return;
          setEditing(true);
          change(Number(text));
        }}/>
    </div>
    {invalid && <p className="mt-1 text-sm text-bad" role="alert">請輸入 1 至 {max} 之間的整數</p>}
  </>;
}

function SectionPicker({ selected, count, cancel, apply }: {
  selected: string[]; count: number; cancel: () => void; apply: (ids: string[]) => void;
}) {
  const [ids, setIds] = useState(selected);
  const available = questionPool(ids).length;
  const all = ids.length === sections.length;
  return <Modal className="setup" title="選擇分類" close={cancel}>
    <div className="setup-body">
      <div className="flex items-center justify-between">
        <label className="flex cursor-pointer items-center gap-2 font-bold">
          <input type="checkbox" checked={all} onChange={() => setIds(all ? [] : sections.map((s) => s.id))}/>
          全部分類
        </label>
        <button className="link py-2 text-sm" onClick={() => setIds([])}>清空選擇</button>
      </div>
      <div className="section-options">
        {sections.map((s) => <label key={s.id}>
          <input type="checkbox" aria-label={s.title} checked={ids.includes(s.id)}
            onChange={(e) => setIds(e.target.checked ? [...ids, s.id] : ids.filter((id) => id !== s.id))}/>
          <span>{s.title}</span><small>{s.ids.length} 題</small>
        </label>)}
      </div>
    </div>
    <div className="setup-footer">
      <div aria-live="polite" className="mb-3 text-center text-sm text-muted">
        {available ? <>已選 {ids.length} 個分類，共 {available} 道題
          {available < count && <span className="block text-accent">題量將調整為 {available} 題</span>}</> : "請至少選擇一個分類"}
      </div>
      <button className="primary" disabled={!available} onClick={() => apply(ids)}>完成</button>
    </div>
  </Modal>;
}

export function Customize({ saved, close, start }: {
  saved?: Preferences | null; close: () => void; start: (prefs: Preferences, remember: boolean) => void;
}) {
  const [draft, setDraft] = useState(() => saved ?? defaults());
  const [remember, setRemember] = useState(saved !== null);
  const [picking, setPicking] = useState(false);
  const { settings, fontSize } = draft;
  const { sectionIds, count, minutes, feedback } = settings;
  const available = questionPool(sectionIds).length;
  const selected = sections.filter((s) => sectionIds.includes(s.id));
  const range = selected.length === sections.length ? "全部分類"
    : selected.length <= 2 ? selected.map((s) => s.title).join("、") : `已選 ${selected.length} 個分類`;
  const suggest = suggestedMinutes(count);
  function patch(changes: Partial<Settings>) {
    setDraft({ ...draft, settings: { ...settings, ...changes } });
  }

  return <Modal className="setup" title="自定義練習" close={close}>
    <div className="setup-body">
      <div>
        <div className="setting-title">題目數量<span>最多 {available} 題</span></div>
        <NumberPicker max={available} value={count} change={(n) => patch({ count: n ?? 0 })}/>
      </div>
      <div>
        <div className="setting-title">練習時間（分鐘）
          {count > 0 && count <= available &&
            <button className="link" onClick={() => patch({ minutes: suggest })}>建議 {suggest} 分鐘</button>}
        </div>
        <NumberPicker minutes max={MAX_MINUTES} value={minutes}
          change={(minutes) => patch({ minutes })}/>
      </div>
      <button className="range-button" onClick={() => setPicking(true)}>
        <b>題目範圍</b>
        <span>{range} · {available} 題</span><ChevronRight size={17}/>
      </button>
      <div>
        <div className="setting-title">答案顯示<span>{feedback === "after" ? "提交前可改選" : "選定後不可修改"}</span></div>
        <div className="segments" role="group" aria-label="答案顯示">
          <button aria-pressed={feedback === "after"} onClick={() => patch({ feedback: "after" })}>提交後顯示</button>
          <button aria-pressed={feedback === "immediate"} onClick={() => patch({ feedback: "immediate" })}>每題作答後顯示</button>
        </div>
      </div>
      <div>
        <div className="setting-title">字體大小</div>
        <FontPicker value={fontSize} change={(fontSize) => setDraft({ ...draft, fontSize })}/>
      </div>
    </div>
    <div className="setup-footer">
      <div className="mb-3 flex items-center justify-between text-sm">
        <label className="flex cursor-pointer items-center gap-2 py-1">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)}/>記住我的設定
        </label>
        <button className="quiet flex items-center gap-1" onClick={() => {
          setDraft(defaults());
          setRemember(true);
        }}><RotateCcw size={15}/>恢復預設值</button>
      </div>
      <button className="primary" disabled={!validSettings(settings)} onClick={() => start(draft, remember)}>
        開始練習<ArrowRight size={20}/>
      </button>
    </div>
    {picking && <SectionPicker selected={sectionIds} count={count} cancel={() => setPicking(false)}
      apply={(sectionIds) => {
        patch({ sectionIds, count: Math.min(count, questionPool(sectionIds).length) });
        setPicking(false);
      }}/>}
  </Modal>;
}
