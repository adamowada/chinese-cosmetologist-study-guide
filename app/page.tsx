"use client";

import { useEffect, useState } from "react";
import { createSession, emptyProgress, finish, remaining, restore, STORAGE_KEY, titleOf, type Progress, type Result, type Session } from "../lib/quiz";
import { Header, Landing, Resume, type Tab } from "./home";
import { Paper } from "./paper";
import { HistoryList, Report, WrongBook } from "./review";
import { Modal } from "./shared";

function top() { window.scrollTo(0, 0); }

export default function Page() {
  const [data, setData] = useState<Progress>(emptyProgress);
  const [ready, setReady] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [tab, setTab] = useState<Tab>("home");
  const [writing, setWriting] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [pending, setPending] = useState<Session | null>(null);
  const [now, setNow] = useState(0);
  const { active } = data;

  useEffect(() => {
    try {
      const saved = restore(localStorage.getItem(STORAGE_KEY));
      const time = Date.now();
      setNow(time);
      if (saved.active && remaining(saved.active, time) === 0) {
        const submitted = finish(saved, time);
        setData(submitted);
        setResult(submitted.history[0]);
      } else {
        setData(saved);
        setWriting(!!saved.active);
      }
    } catch { setSaveError(true); }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      setSaveError(false);
    } catch { setSaveError(true); }
  }, [ready, data]);

  function navigate(to: Tab) {
    setWriting(false);
    setResult(null);
    setTab(to);
    setPending(null);
    top();
  }
  function submit() {
    const submitted = finish(data);
    navigate("home");
    setData(submitted);
    setResult(submitted.history[0]);
  }

  // Keep the deadline running while the user is on another screen, even in a dialog.
  const deadline = active?.deadline;
  useEffect(() => {
    if (!deadline) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
    };
  }, [deadline]);

  const seconds = active ? remaining(active, now) : null;
  useEffect(() => {
    if (seconds === 0) submit();
  }, [seconds]);

  function resume() {
    setNow(Date.now());
    setResult(null);
    setWriting(true);
    top();
  }
  function begin(s: Session) {
    if (active && !pending) { setPending(s); return; }
    if (active && remaining(active, Date.now()) === 0) { submit(); return; }
    const next = pending ? createSession(s.mode, s.ids) : s;
    setData({ ...data, active: next });
    setPending(null);
    resume();
  }
  const home = () => navigate("home");
  const retry = (ids: string[]) => begin(createSession("retry", ids));

  return <>
    {saveError && <div role="alert" className="bg-amber-50 p-3 text-center text-amber-900">
      无法保存到本地，请检查浏览器存储设置。刷新或关闭页面可能丢失进度。
    </div>}
    {writing && active ? <Paper session={active} seconds={seconds} leave={home}
      submit={submit} update={(next) => setData({ ...data, active: next })}/>
    : <>
      <Header tab={tab} navigate={navigate}/>
      <main className="wrap dashboard" inert={!ready}>
        {result ? <Report result={result} back={() => navigate(tab)} inHistory={tab === "history"} retry={retry}/> :
          tab === "home" || tab === "categories" ?
            <Landing start={begin} resume={resume} progress={data} categoriesOnly={tab === "categories"}/> :
            <>
              {active && <Resume active={active} resume={resume}/>}
              {tab === "wrong" ? <WrongBook wrong={data.wrong} retry={retry} home={home}/> :
                <HistoryList history={data.history} view={(r) => {setResult(r); top();}} home={home}/>}
            </>}
      </main>
    </>}
    {pending && active && <Modal title="开始新的答题？" close={() => setPending(null)}>
      <p className="leading-8">你有未完成的「{titleOf(active)}」。开始新一轮「{titleOf(pending)}」将放弃当前进度，本次答题不会计入记录。</p>
      <div className="modal-actions">
        <button className="outline-btn" onClick={() => setPending(null)}>取消</button>
        <button className="primary" onClick={() => begin(pending)}>放弃并开始</button>
      </div>
    </Modal>}
  </>;
}
