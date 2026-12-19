"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { answeredIds, createDiagnostic, createSession, drill, emptyProgress, finish, prepare, remaining, replay, restore,
  LEGACY_KEY, STORAGE_KEY, titleOf, type Progress, type Session, type Tag } from "../lib/quiz";
import { Header, Landing, Resume, type Tab } from "./home";
import { Paper } from "./paper";
import { HistoryList, Report, WrongBook } from "./review";
import { Modal, Countdown, ProgressBar } from "./shared";

const Study = dynamic(() => import("./study").then((mod) => mod.Study));

export default function Page() {
  const [data, setData] = useState<Progress>(emptyProgress);
  const [ready, setReady] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [route, setRoute] = useState("home");
  const [pending, setPending] = useState<{session: Session} | null>(null);
  const [abandon, setAbandon] = useState(false);

  const { active } = data;
  const latest = useRef(data);
  const persisted = useRef<string | null>(null);
  const writable = useRef(true);
  const [screen, id] = route.split("/");
  const result = data.history.find((r) => r.attemptId === id);
  const tab = (["history","wrong","study"].includes(screen) ? screen : "home") as Tab;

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
      if (Date.now() >= deadline) submit(attemptId);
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

    go("paper");
  }
  function begin(s: Session, confirmed = false) {
    if (expired()) return;
    if (!confirmed && (active || ((s.mode === "mock" || s.mode === "diagnostic") && result))) {
      setPending({ session: s });
      return;
    }
    // A replacement confirmation should not spend time on the new clock.
    const now = Date.now();
    const next = prepare(data, confirmed ? { ...s, startedAt: now,
      deadline: s.deadline && now + (s.deadline - s.startedAt) } : s);
    const progress = { ...data, active: next, answered: [...answeredIds(data)], seen: Array.from(new Set([...data.seen,...(active?.visited ?? [])])) };
    if (next.mode === "custom") progress.preferences = { settings: next.settings, fontSize: next.fontSize };
    if (commit(data, progress)) {

      go("paper");
    }
  }
  function updateSession(next: Session) {
    if (expired() || next.attemptId !== active?.attemptId) return;
    commit(data, { ...data, active: next, fontSize: next.fontSize ?? data.fontSize });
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
    {screen === "paper" && active ? <Paper key={active.attemptId} session={active}
      leave={home} submit={() => submit(active.attemptId)} update={updateSession}/>
    : locked ? <main className="wrap dashboard reading">
      <div className="resume-card">
        <h1 className="text-2xl font-bold">{titleOf(active)}</h1>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
          <span>已答 {Object.keys(active.answers).length} / {active.ids.length} 題</span>
          {active.deadline && <Countdown deadline={active.deadline}/>}
        </div>
        <ProgressBar count={Object.keys(active.answers).length} total={active.ids.length}/>
        <button className="primary mt-7 w-full" onClick={resume}>繼續作答 · 第 {active.index+1} 題</button>
        <button className="quiet mt-3 w-full" onClick={() => setAbandon(true)}>放棄本次作答</button>
      </div>
      {abandon && <Modal title="確定放棄本次作答？" close={() => setAbandon(false)}>
        本次作答進度將會清除。
        <div className="modal-actions">
          <button className="outline-btn" onClick={() => setAbandon(false)}>取消</button>
          <button className="primary" onClick={() => {
            if (!expired() && commit(data,{ ...data, active:null, answered: [...answeredIds(data)], seen:[...new Set([...data.seen,...active.visited])] })) home();
          }}>確認放棄</button>
        </div>
      </Modal>}
    </main> : <>
      <Header tab={tab} navigate={go}/>
      <main className="wrap dashboard" inert={!ready}>
        {result ? <Report key={result.attemptId} result={result} back={() => go(tab)} inHistory={tab === "history"}
          {...mark} retry={retry} train={(topic) => begin(drill(topic,data.seen))} repeat={() => begin(replay(result, Date.now(), data.seen))}/> :
          tab === "home" ?
            <Landing start={begin} resume={resume} progress={data}/> :
            <>
              {active && <Resume active={active} resume={resume}/>}
              {tab === "study" ? <Study tasks={data.tasks} bilingual={(timed) => begin(createDiagnostic(timed))} practice={practice}
                toggle={(n) => commit(data,{...data,tasks:data.tasks.includes(n) ? data.tasks.filter((t) => t!==n) : [...data.tasks,n]})}/> :
              tab === "wrong" ? <WrongBook data={data} {...mark} retry={retry} home={home}/> :
                <HistoryList history={data.history} view={(r) => go("history/" + r.attemptId)} home={home}/>}
            </>}
      </main>
    </>}
    {pending && <Modal title={active ? "要開始新的練習嗎？" : "再練一次？"} close={() => setPending(null)}>
      <p className="leading-8">{active && <>將放棄「{titleOf(active)}」的作答進度。<br/></>}
        即將開始「{titleOf(pending.session)}」，共 {pending.session.ids.length} 題。
        {pending.session.deadline && "確認後開始計時。"}
      </p>
      <div className="modal-actions">
        <button className="outline-btn" onClick={() => setPending(null)}>取消</button>
        <button className="primary" onClick={() => begin(pending.session,true)}>{active ? "放棄並開始" : "確認開始"}</button>
      </div>
    </Modal>}
  </>;
}
