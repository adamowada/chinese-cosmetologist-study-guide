"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { createSession, drill, emptyProgress, finish, prepare, remaining, replay, restore,
  LEGACY_KEY, STORAGE_KEY, titleOf, type Progress, type Session, type Tag } from "../lib/quiz";
import { Header, Landing, Resume, type Tab } from "./home";
import { Paper } from "./paper";
import { HistoryList, Report, WrongBook } from "./review";
import { Modal } from "./shared";

const Study = dynamic(() => import("./study").then((mod) => mod.Study));
const Audit = dynamic(() => import("./study").then((mod) => mod.Audit));

export default function Page() {
  const [data, setData] = useState<Progress>(emptyProgress);
  const [ready, setReady] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [route, setRoute] = useState("home");
  const [pending, setPending] = useState<{session: Session; remember?: boolean} | null>(null);
  const [abandon, setAbandon] = useState(false);
  const [now, setNow] = useState(0);
  const { active } = data;
  const latest = useRef(data);
  const persisted = useRef<string | null>(null);
  const writable = useRef(true);
  const [screen, id] = route.split("/");
  const result = data.history.find((r) => r.attemptId === id);
  const tab = (["categories","history","wrong","study","audit"].includes(screen) ? screen : "home") as Tab;

  const go = useCallback((to: string, replace = false) => {
    if (location.hash !== "#" + to) {
      // Keep Next's existing routing state, including during first hydration.
      history.replaceState({ ...history.state, scroll: window.scrollY }, "", location.href);
      const entry = { ...history.state, scroll: 0 };
      if (replace) history.replaceState(entry, "", "#" + to);
      else history.pushState(entry, "", "#" + to);
    }
    setPending(null);
    setAbandon(false);
    setRoute(to);
    window.scrollTo(0,0);
  }, []);

  const load = useCallback((initial: boolean) => {
    let next = emptyProgress();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const input = raw ?? localStorage.getItem(LEGACY_KEY);
      if (input) {
        const parsed = JSON.parse(input);
        next = restore(input);
        if ((raw && parsed.version !== 2) || (parsed.active && !next.active)
          || !Array.isArray(parsed.history) || next.history.length !== parsed.history.length)
          throw Error("無法安全載入");
      }
      persisted.current = raw;
      writable.current = true;
      // Never overwrite the v1 copy. A second load uses v2 only.
      if (initial && raw === null && input) {
        const migrated = JSON.stringify(next);
        localStorage.setItem(STORAGE_KEY, migrated);
        persisted.current = migrated;
      }
      setSaveError(false);
    } catch {
      writable.current = false;
      setSaveError(true);
    }
    const previous = latest.current.active;
    latest.current = next;
    setData(next);
    setNow(Date.now());
    if (initial) {
      let target = location.hash.slice(1) || (next.active ? "paper" : "home");
      // A visibility event can submit between the start of reload and unloading #paper.
      if (target === "paper" && !next.active) target = next.history[0]?.expired
        ? "result/" + next.history[0].attemptId : "home";
      setRoute(target);
      if (location.hash !== "#" + target) history.replaceState(history.state, "", "#" + target);
      setReady(true);
    } else if (previous?.attemptId !== next.active?.attemptId) {
      const completed = next.history.find((r) => r.attemptId === previous?.attemptId);
      go(completed ? "result/" + completed.attemptId : "home", true);
    }
  }, [go]);

  // Save synchronously on edits. A stale tab refreshes instead of overwriting newer work.
  const commit = useCallback((base: Progress, next: Progress) => {
    if (latest.current !== base) return false;
    if (writable.current) {
      try {
        if (localStorage.getItem(STORAGE_KEY) !== persisted.current) {
          load(false);
          return false;
        }
        const raw = JSON.stringify(next);
        localStorage.setItem(STORAGE_KEY, raw);
        persisted.current = raw;
        setSaveError(false);
      } catch { setSaveError(true); }
    }
    latest.current = next;
    setData(next);
    return true;
  }, [load]);

  useEffect(() => {
    load(true);
    const sync = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue !== persisted.current) load(false);
    };
    const pop = (event: PopStateEvent) => {
      setRoute(location.hash.slice(1) || "home");
      setPending(null);
      setAbandon(false);
      requestAnimationFrame(() => window.scrollTo(0, event.state?.scroll ?? 0));
    };
    history.scrollRestoration = "manual";
    window.addEventListener("popstate", pop);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("popstate", pop);
      window.removeEventListener("storage", sync);
      history.scrollRestoration = "auto";
    };
  }, [load]);

  const submit = useCallback((attemptId: string) => {
    const current = latest.current;
    if (current.active?.attemptId !== attemptId) return;
    const done = finish(current);
    if (commit(current, done)) go("result/" + attemptId, true);
  }, [commit, go]);

  const deadline = active?.deadline;
  const attemptId = active?.attemptId;
  useEffect(() => {
    if (!deadline || !attemptId) return;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      if (time >= deadline) submit(attemptId);
    };
    tick();
    const timer = window.setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    window.addEventListener("pageshow", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
      window.removeEventListener("pageshow", tick);
    };
  }, [deadline, attemptId, submit]);

  function expired() {
    if (!active || remaining(active,Date.now()) !== 0) return false;
    submit(active.attemptId);
    return true;
  }
  function resume() {
    if (expired()) return;
    setNow(Date.now());
    go("paper");
  }
  function begin(s: Session, remember?: boolean, confirmed = false) {
    if (expired()) return;
    if (!confirmed && (active || ((s.mode === "mock" || s.mode === "diagnostic") && result))) {
      setPending({ session: s, remember });
      return;
    }
    const next = prepare(data, confirmed ? replay(s) : s);
    const progress = { ...data, active: next, seen: Array.from(new Set([...data.seen,...(active?.visited ?? [])])) };
    if (remember !== undefined && next.mode === "custom")
      progress.preferences = remember ? { settings: next.settings, fontSize: next.fontSize } : null;
    if (commit(data, progress)) {
      setNow(Date.now());
      go("paper");
    }
  }
  function updateSession(next: Session) {
    if (expired() || next.attemptId !== active?.attemptId) return;
    const saved = data.preferences;
    if (next.mode === "custom" && saved && next.fontSize !== active.fontSize) {
      commit(data,{ ...data, active: next, preferences: { ...saved, fontSize: next.fontSize } });
    } else commit(data,{ ...data, active: next });
  }
  const home = () => go("home");
  const retry = (ids: string[]) => begin(createSession("retry", ids));
  const practice = (ids: string[]) => begin(createSession("related", Array.from(new Set(ids))));
  const mark = { tags:data.tags, tag:(key:string, value?:Tag) => {
    const tags = { ...data.tags };
    if (value) tags[key] = value;
    else delete tags[key];
    commit(data,{ ...data, tags });
  }};
  const locked = active && (active.mode === "mock" || active.mode === "diagnostic");

  return <>
    {saveError && <div role="alert" className="bg-amber-50 p-3 text-center text-amber-900">
      目前無法儲存進度，請先不要關閉此頁。
    </div>}
    {screen === "paper" && active ? <Paper key={active.attemptId} session={active} seconds={remaining(active, now)}
      leave={home} submit={() => submit(active.attemptId)} update={updateSession}/>
    : locked ? <main className="wrap dashboard reading">
      <h1 className="mb-5 text-2xl font-bold">{titleOf(active)}</h1>
      <button className="primary" onClick={resume}>繼續作答 · 第 {active.index+1} 題</button>
      <p className="my-5">已答 {Object.keys(active.answers).length} / {active.ids.length} 題。
        {active.deadline && "計時仍在進行。"}請交卷後再使用學習工具。</p>
      <button className="quiet" onClick={() => setAbandon(true)}>放棄本次作答</button>
      {abandon && <Modal title="確定放棄本次作答？" close={() => setAbandon(false)}>
        本次答案不會計入成績，已看過的題目仍會記錄。
        <div className="modal-actions">
          <button className="outline-btn" onClick={() => setAbandon(false)}>取消</button>
          <button className="primary" onClick={() => {
            if (!expired() && commit(data,{ ...data, active:null, seen:[...new Set([...data.seen,...active.visited])] })) home();
          }}>確認放棄</button>
        </div>
      </Modal>}
    </main> : <>
      <Header tab={tab === "audit" ? "study" : tab} navigate={go}/>
      <main className="wrap dashboard" inert={!ready}>
        {result ? <Report key={result.attemptId} result={result} back={() => go(tab)} inHistory={tab === "history"}
          {...mark} retry={retry} train={(topic) => begin(drill(topic,data.seen))} repeat={() => begin(replay(result))}/> :
          tab === "home" || tab === "categories" ?
            <Landing key={tab} start={begin} navigate={go} resume={resume} progress={data} categoriesOnly={tab === "categories"}/> :
            <>
              {active && <Resume active={active} resume={resume}/>}
              {tab === "study" ? <Study tasks={data.tasks} openAudit={() => go("audit")} practice={practice}
                toggle={(n) => commit(data,{...data,tasks:data.tasks.includes(n) ? data.tasks.filter((t) => t!==n) : [...data.tasks,n]})}/> :
              tab === "audit" ? <Audit practice={practice} back={() => go("study")}/> :
              tab === "wrong" ? <WrongBook data={data} {...mark} retry={retry} home={home}/> :
                <HistoryList history={data.history} view={(r) => go("history/" + r.attemptId)} home={home}/>}
            </>}
      </main>
    </>}
    {pending && <Modal title="開始新的答題？" close={() => setPending(null)}>
      <p className="leading-8">{active && <>你有未完成的「{titleOf(active)}」。開始新一輪答題將放棄當前進度，本次答題不會計入記錄。</>}
        即將開始「{titleOf(pending.session)}」，共 {pending.session.ids.length} 題。
        {pending.session.deadline && "確認後開始計時。"}
      </p>
      <div className="modal-actions">
        <button className="outline-btn" onClick={() => setPending(null)}>取消</button>
        <button className="primary" onClick={() => begin(pending.session,pending.remember,true)}>{active ? "放棄並開始" : "確認開始"}</button>
      </div>
    </Modal>}
  </>;
}
