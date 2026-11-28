/**
 * 听力训练页（模块 1+2）：每日播客素材流 + 逐句精听听写台 + 数字辨音专项。
 * 全部纯前端；音频/音频 URL 不上传；听写历史写回 ls7-dictation（与 7plus 同键互通）。
 * 评估真实性红线：独立模式限播、提前展开原文记为辅助听力（Assisted Listening）。
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../store";
import { useLang } from "../lib/i18n";
import { currentStorage } from "../lib/storage";
import {
  splitTranscriptLines,
  calcDictationScore,
  readDictationHistory,
  writeDictationMark,
  markDictationAssisted,
  type DictationLine,
  type DictationStatus,
} from "../lib/dictation";
import {
  generateDrill,
  isNumberDrillCorrect,
  saveNumberSession,
  type NumberDrill,
} from "../lib/numbers";
import { Button, Card, SectionTitle, inputCls } from "../components/ui";

const FEEDS_URL = `${import.meta.env.BASE_URL}data/latest.json`;
/** 官方直链统一升级为 https（BBC RSS 仍下发 http://，服务端支持 HTTPS） */
function safeMediaUrl(u: string | undefined): string | null {
  if (typeof u !== "string" || !/^https?:\/\//i.test(u)) return null;
  return u.replace(/^http:\/\//i, "https://");
}

interface FeedItem {
  title: string;
  link: string;
  date: string;
  audio: string;
}
interface Feed {
  id: string;
  name: string;
  url: string;
  items: FeedItem[];
}

function FeedsPanel() {
  const { t } = useLang();
  const [feeds, setFeeds] = useState<Feed[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [audioErrors, setAudioErrors] = useState<string[]>([]);

  useEffect(() => {
    let alive = true;
    fetch(FEEDS_URL)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { feeds?: Feed[] }) => {
        if (alive) setFeeds(Array.isArray(d.feeds) ? d.feeds : []);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  if (failed || (feeds !== null && feeds.length === 0)) {
    return (
      <Card className="p-5">
        <SectionTitle hint="GitHub Actions">{t("liFeedsTitle")}</SectionTitle>
        <p className="text-sm leading-relaxed text-ink2">{t("liFeedsError")}</p>
      </Card>
    );
  }
  if (feeds === null) {
    return (
      <Card className="p-5">
        <SectionTitle hint="GitHub Actions">{t("liFeedsTitle")}</SectionTitle>
        <p className="text-sm text-ink2">…</p>
      </Card>
    );
  }
  return (
    <Card className="p-5">
      <SectionTitle hint="GitHub Actions · 每日更新">{t("liFeedsTitle")}</SectionTitle>
      <p className="mb-3 text-xs leading-relaxed text-ink2">{t("liFeedsHint")}</p>
      <div className="space-y-4">
        {feeds.map((f) => (
          <div key={f.id}>
            <p className="text-sm font-semibold text-ink">{f.name}</p>
            <ul className="mt-1.5 space-y-2">
              {(f.items ?? []).slice(0, 4).map((it, i) => (
                <li key={i} className="rounded-lg border border-line bg-page p-2.5 text-sm">
                  <p className="leading-snug text-ink">{it.title}</p>
                  <p className="mt-0.5 text-xs text-ink2">{it.date || ""}</p>
                  {(() => {
                    const audioUrl = safeMediaUrl(it.audio);
                    const broken = audioErrors.includes(`${f.id}:${i}`);
                    if (audioUrl && !broken) {
                      return (
                        <audio
                          controls
                          preload="none"
                          src={audioUrl}
                          className="mt-1.5 w-full"
                          style={{ height: 36 }}
                          onError={() => setAudioErrors((prev) => [...prev, `${f.id}:${i}`])}
                        />
                      );
                    }
                    return <p className="mt-1 text-xs text-warn">{t("liFeedsError")}</p>;
                  })()}
                  {safeMediaUrl(it.link) ? (
                    <a href={safeMediaUrl(it.link)!} target="_blank" rel="noopener" className="mt-1 inline-block text-xs text-accent underline-offset-2 hover:underline">
                      {t("liOfficial")}
                    </a>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Card>
  );
}

function fmtTime(t: number | null): string {
  if (t === null || t === undefined) return "--.-";
  return `${t.toFixed(1)}s`;
}

function DictationBench() {
  const { t, lang } = useLang();
  const storage = useMemo(() => currentStorage(), []);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [fileName, setFileName] = useState("");
  const [raw, setRaw] = useState("");
  const [lines, setLines] = useState<DictationLine[]>([]);
  const [idx, setIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [attempt, setAttempt] = useState("");
  const [assisted, setAssisted] = useState(false);
  const [rate, setRate] = useState(1);
  const [loopOn, setLoopOn] = useState(false);
  const [ptA, setPtA] = useState<number | null>(null);
  const [ptB, setPtB] = useState<number | null>(null);
  const [plays, setPlays] = useState(0);
  const [histVersion, setHistVersion] = useState(0);

  const score = useMemo(() => calcDictationScore(lines.map((l) => l.status)), [lines]);
  const history = useMemo(() => readDictationHistory(storage), [storage, histVersion]);

  function loadFile(file: File | undefined) {
    if (!file || !audioRef.current) return;
    audioRef.current.src = URL.createObjectURL(file);
    setFileName(`🎵 ${file.name}`);
  }

  function loadText() {
    const next = splitTranscriptLines(raw);
    if (next.length === 0) {
      window.alert(lang === "zh" ? "请先粘贴原文，每行一句。" : "Paste the transcript first, one sentence per line.");
      return;
    }
    setLines(next);
    setIdx(0);
    setRevealed(false);
    setAttempt("");
    setAssisted(false);
  }

  function play() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      if (ptA !== null && audio.currentTime < ptA) audio.currentTime = ptA;
      void audio.play();
      setPlays((v) => v + 1);
    } else {
      audio.pause();
    }
  }

  function replaySentence() {
    const audio = audioRef.current;
    if (!audio) return;
    if (ptA !== null) audio.currentTime = ptA;
    else audio.currentTime = Math.max(0, audio.currentTime - 5);
    void audio.play();
    setPlays((v) => v + 1);
  }

  // A-B 循环
  function onTimeUpdate() {
    const audio = audioRef.current;
    if (!audio || !loopOn || ptA === null || ptB === null || ptB <= ptA) return;
    if (audio.currentTime >= ptB) audio.currentTime = ptA;
  }

  // 快捷键：空格播放/暂停，Alt+Q / Alt+W 设 A/B（输入框聚焦时不误触）
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && target.matches("textarea,input,select")) return;
      if (e.key === " ") {
        e.preventDefault();
        play();
      } else if (e.altKey && e.key.toLowerCase() === "q") {
        e.preventDefault();
        setPtA(audioRef.current?.currentTime ?? null);
      } else if (e.altKey && e.key.toLowerCase() === "w") {
        e.preventDefault();
        setPtB(audioRef.current?.currentTime ?? null);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ptA]);

  function reveal() {
    if (revealed) return;
    setRevealed(true);
  }

  function showAll() {
    setAssisted(true);
    setRevealed(true);
    markDictationAssisted(currentStorage());
    setHistVersion((v) => v + 1);
  }

  function mark(status: DictationStatus) {
    const prev = lines[idx].status;
    writeDictationMark(currentStorage(), prev, status);
    setLines((prevLines) => prevLines.map((l, i) => (i === idx ? { ...l, status } : l)));
    setHistVersion((v) => v + 1);
    advance();
  }

  function advance() {
    if (idx < lines.length - 1) {
      setIdx(idx + 1);
      setRevealed(false);
      setAttempt("");
      setPlays(0);
    }
  }

  function goto(i: number) {
    setIdx(i);
    setRevealed(false);
    setAttempt("");
    setPlays(0);
  }

  const recentDays = Object.keys(history).sort().slice(-7).reverse();

  return (
    <Card className="p-5">
      <SectionTitle hint={t("liDictHint")}>{t("liDictTitle")}</SectionTitle>

      {/* 载入区 */}
      <div className="space-y-3">
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            loadFile(e.dataTransfer.files[0]);
          }}
          className="rounded-lg border border-dashed border-line bg-page p-3 text-center text-xs text-ink2"
        >
          {fileName || t("liDictDrop")}
          <input
            type="file"
            accept="audio/*"
            aria-label={t("liDictDrop")}
            className="ml-2 text-xs"
            onChange={(e) => loadFile(e.target.files?.[0])}
          />
        </div>
        <textarea
          rows={4}
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          placeholder={t("liDictTranscript")}
          className={`${inputCls} text-sm`}
        />
        <Button variant="ghost" onClick={loadText}>{t("liDictLoad")}</Button>
      </div>

      {lines.length > 0 ? (
        <>
          {/* 播放器 + 控制 */}
          <div className="mt-4 space-y-2 border-t border-line pt-4">
            <audio
              ref={audioRef}
              controls
              preload="auto"
              onTimeUpdate={onTimeUpdate}
              className="w-full"
              style={{ height: 40 }}
            />
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Button variant="ghost" className="!px-2.5 !py-1" onClick={play}>▶ / ⏸</Button>
              <Button variant="ghost" className="!px-2.5 !py-1" onClick={replaySentence}>↺ 5s / A</Button>
              <Button variant="ghost" className="!px-2.5 !py-1" onClick={() => setPtA(audioRef.current?.currentTime ?? null)}>
                A: {fmtTime(ptA)}
              </Button>
              <Button variant="ghost" className="!px-2.5 !py-1" onClick={() => setPtB(audioRef.current?.currentTime ?? null)}>
                B: {fmtTime(ptB)}
              </Button>
              <Button
                variant="ghost"
                className={`!px-2.5 !py-1 ${loopOn ? "!border-accent !text-accent" : ""}`}
                onClick={() => setLoopOn((v) => !v)}
              >
                {loopOn ? t("liDictLoopOn") : t("liDictLoopOff")}
              </Button>
              <label className="ml-auto flex items-center gap-1.5 text-ink2">
                {t("liDictSpeed")}
                <select
                  value={String(rate)}
                  onChange={(e) => {
                    const r = Number(e.target.value);
                    setRate(r);
                    if (audioRef.current) audioRef.current.playbackRate = r;
                  }}
                  className="rounded-md border border-line bg-card px-1.5 py-1 text-xs"
                >
                  {[0.5, 0.75, 1, 1.25, 1.5, 2].map((r) => (
                    <option key={r} value={r}>{r}×</option>
                  ))}
                </select>
              </label>
            </div>
            <p className="text-[11px] text-ink2">
              {t("liDictPlays", { n: plays })}
              {ptA !== null && ptB !== null && ptB > ptA ? ` · A→B ${fmtTime(ptA)}–${fmtTime(ptB)}` : ""}
            </p>
          </div>

          {/* 当前句 */}
          <div className="mt-4 border-t border-line pt-4">
            <p className="text-sm font-semibold text-ink">
              {lang === "zh" ? "第" : "Sentence"} {idx + 1} / {lines.length} {lang === "zh" ? "句" : ""}
            </p>
            <input
              value={attempt}
              onChange={(e) => setAttempt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  reveal();
                }
              }}
              aria-label={t("liDictReveal")}
              placeholder={lang === "zh" ? "（可选）把听到的句子打出来，再对答案" : "(optional) type what you heard, then reveal"}
              className={`${inputCls} mt-2 text-sm`}
            />
            {revealed ? (
              <p className="mt-2 rounded-lg border border-line bg-page p-3 text-sm leading-relaxed text-ink">{lines[idx].text}</p>
            ) : (
              <p className="mt-2 text-sm text-ink2">{t("liDictEmpty")}</p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button variant="ghost" className="!px-2.5 !py-1 text-xs" onClick={reveal} disabled={revealed}>
                {t("liDictReveal")}
              </Button>
              {revealed ? (
                <>
                  <Button className="!px-2.5 !py-1 text-xs" onClick={() => mark("ok")}>{t("liMarkOk")}</Button>
                  <Button className="!px-2.5 !py-1 text-xs" onClick={() => mark("close")}>{t("liMarkClose")}</Button>
                  <Button className="!px-2.5 !py-1 text-xs" onClick={() => mark("miss")}>{t("liMarkMiss")}</Button>
                </>
              ) : null}
              <Button variant="ghost" className="!px-2.5 !py-1 text-xs" onClick={() => goto(Math.max(0, idx - 1))} disabled={idx === 0}>
                ← {t("liDictPrev")}
              </Button>
              <Button variant="ghost" className="!px-2.5 !py-1 text-xs" onClick={() => goto(Math.min(lines.length - 1, idx + 1))} disabled={idx === lines.length - 1}>
                {t("liDictNext")} →
              </Button>
            </div>
            <p className="mt-2 text-xs text-ink2">
              {score.done}/{lines.length} {lang === "zh" ? "句已评分" : "marked"}
              {score.acc !== null ? ` · ${lang === "zh" ? "本次正确率" : "session accuracy"} ${score.acc}%` : ""}
              {assisted ? <span className="ml-2 text-warn">· {t("liDictAssisted")}</span> : null}
            </p>
          </div>

          {/* 句列表 + 历史 */}
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-1.5 text-xs font-medium text-ink2">{lang === "zh" ? "逐句状态（点击跳转）" : "Sentences (click to jump)"}</p>
              <ul className="max-h-56 space-y-0.5 overflow-y-auto text-xs">
                {lines.map((l, i) => {
                  const icon = l.status === "ok" ? "✅" : l.status === "close" ? "🟡" : l.status === "miss" ? "❌" : "·";
                  const text = assisted || l.status || (revealed && i === idx) ? l.text : "……";
                  return (
                    <li key={i}>
                      <button
                        type="button"
                        onClick={() => goto(i)}
                        className={`w-full truncate rounded px-1.5 py-1 text-left ${i === idx ? "bg-accent/10 font-medium text-accent" : "text-ink2 hover:bg-page"}`}
                      >
                        {icon} {i + 1}. {text}
                      </button>
                    </li>
                  );
                })}
              </ul>
              <Button variant="ghost" className="mt-2 !px-2.5 !py-1 text-xs" onClick={showAll} disabled={assisted}>
                {t("liDictShowAll")}
              </Button>
              {assisted ? <span className="ml-2 inline-flex items-center rounded-full border border-warn/30 bg-warn/10 px-2 py-0.5 text-[10px] font-medium text-warn">{lang === "zh" ? "辅助听力" : "Assisted"}</span> : null}
            </div>
            <div>
              <p className="mb-1.5 text-xs font-medium text-ink2">{lang === "zh" ? "最近 7 天（ls7-dictation 同键互通）" : "Last 7 days (shared ls7-dictation)"}</p>
              <ul className="space-y-1 text-xs">
                {recentDays.length === 0 ? (
                  <li className="text-ink2">{lang === "zh" ? "完成第一句听写后出现。" : "Appears after your first marked sentence."}</li>
                ) : null}
                {recentDays.map((d) => {
                  const rec = history[d];
                  const total = rec.ok + rec.close + rec.miss;
                  const acc = total ? Math.round(((rec.ok + rec.close * 0.5) / total) * 100) : 0;
                  return (
                    <li key={d} className="flex items-center justify-between gap-2">
                      <span className="text-ink2">{d.slice(5)}</span>
                      <span className="text-ink">
                        <b>{acc}%</b> · {total} {lang === "zh" ? "句" : "sent."}
                        {rec.assisted ? <span className="ml-1 text-warn">{lang === "zh" ? "辅助" : "asst"}</span> : null}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </>
      ) : (
        <p className="mt-4 text-sm leading-relaxed text-ink2">{t("liDictEmpty")}</p>
      )}
    </Card>
  );
}

function NumberTrainer() {
  const { t, lang } = useLang();
  const { settings } = useStore();
  const storage = useMemo(() => currentStorage(), []);
  const [started, setStarted] = useState(false);
  const [drills, setDrills] = useState<NumberDrill[]>([]);
  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState("");
  const [judged, setJudged] = useState<{ correct: boolean } | null>(null);
  const [replays, setReplays] = useState(0);
  const [playedOnce, setPlayedOnce] = useState(false);
  const [assisted, setAssisted] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [done, setDone] = useState(false);

  const current = drills[idx] ?? null;
  const sessionResult = useMemo(
    () => ({ correct: correctCount, total: drills.length, assisted }),
    [correctCount, drills.length, assisted]
  );

  function start() {
    // 混合出题：六类各取种子错开
    const cats = ["teen_ty", "percent", "points", "date", "price", "duration", "big"] as const;
    const list: NumberDrill[] = [];
    for (let i = 0; i < 10; i++) list.push(generateDrill(cats[i % cats.length], Date.now() % 100000 + i * 13));
    setDrills(list);
    setIdx(0);
    setInput("");
    setJudged(null);
    setReplays(0);
    setPlayedOnce(false);
    setAssisted(false);
    setCorrectCount(0);
    setDone(false);
    setStarted(true);
  }

  /** 按 Settings 口音偏好挑 TTS voice（美/英/澳），mix 轮换 */
  function speakDrill(drill: NumberDrill, isReplay: boolean) {
    if (!isReplay && playedOnce) return; // 独立模式首播仅 1 次，再听必须走「重播（记为辅助）」
    const synth = window.speechSynthesis;
    if (!synth) return;
    const voices = synth.getVoices().filter((v) => /^en/i.test(v.lang));
    const prefer = settings.accent === "obAccentUS" ? ["Google US English", "Samantha", "en-US"]
      : settings.accent === "obAccentGB" ? ["Daniel", "Google UK English", "en-GB"]
      : settings.accent === "obAccentAU" ? ["Karen", "en-AU"]
      : ["en-US", "en-GB", "en-AU"];
    let voice = null as SpeechSynthesisVoice | null;
    for (const p of prefer) {
      voice = voices.find((v) => v.name.includes(p) || v.lang.includes(p)) ?? null;
      if (voice) break;
    }
    synth.cancel();
    const u = new SpeechSynthesisUtterance(drill.speak);
    u.lang = voice?.lang ?? "en-US";
    if (voice) u.voice = voice;
    u.rate = 0.95;
    if (isReplay) {
      setReplays((v) => v + 1);
      setAssisted(true);
    } else {
      setPlayedOnce(true);
    }
    synth.speak(u);
  }

  function submit() {
    if (!current || judged) return;
    const ok = isNumberDrillCorrect(input, current);
    setJudged({ correct: ok });
    if (ok) setCorrectCount((v) => v + 1);
  }

  function next() {
    if (idx < drills.length - 1) {
      setIdx(idx + 1);
      setInput("");
      setJudged(null);
      setReplays(0);
      setPlayedOnce(false);
    } else {
      setDone(true);
      saveNumberSession(storage, { ...sessionResult, dateKey: "" });
    }
  }

  return (
    <Card className="p-5">
      <SectionTitle hint={`${lang === "zh" ? "本站数据" : "local data"} · epl.v1.numbers`}>{t("liNumTitle")}</SectionTitle>
      <p className="mb-3 text-xs leading-relaxed text-ink2">{t("liNumHint")}</p>
      {!started ? (
        <Button onClick={start}>{t("liNumStart")}</Button>
      ) : done ? (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-ink">
            {t("liNumResult", { c: correctCount, t: drills.length, assisted: assisted ? ` ${t("liNumAssistedTag")}` : "" })}
          </p>
          <Button variant="ghost" onClick={start}>{t("spAgain")}</Button>
        </div>
      ) : current ? (
        <div className="space-y-3">
          <p className="text-xs text-ink2">
            {idx + 1} / {drills.length} · {current.category}
            {assisted ? <span className="ml-2 text-warn">{t("liNumAssistedTag")}</span> : null}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" className="!px-2.5 !py-1 text-xs" onClick={() => speakDrill(current, false)} disabled={playedOnce}>
              {t("liNumPlay")}
            </Button>
            <Button variant="ghost" className="!px-2.5 !py-1 text-xs" onClick={() => speakDrill(current, true)}>
              {t("liNumReplay")}
            </Button>
            {replays > 0 ? <span className="text-xs text-ink2">×{replays}</span> : null}
          </div>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                judged ? next() : submit();
              }
            }}
            aria-label={t("liNumInput")}
            placeholder={t("liNumInput")}
            className={`${inputCls} text-sm`}
            disabled={!!judged}
          />
          {judged ? (
            <p className={`text-sm ${judged.correct ? "text-ok" : "text-warn"}`}>
              {judged.correct ? t("liNumRight") : `${t("liNumAnswer")}: ${current.display}`}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {!judged ? (
              <Button onClick={submit} disabled={!input.trim()}>{t("liNumSubmit")}</Button>
            ) : (
              <Button onClick={next}>{idx < drills.length - 1 ? t("liNumNext") : t("liNumSubmit") + " →"}</Button>
            )}
          </div>
        </div>
      ) : null}
    </Card>
  );
}

/** 页头快捷互切：手机用户不必再翻汉堡菜单 */
export function SisterSwitch({ active }: { active: "speaking" | "listening" }) {
  const { t } = useLang();
  return (
    <div className="flex gap-1.5" role="group" aria-label={t("spPickMode")}>
      <Link to="/speaking" aria-current={active === "speaking" ? "page" : undefined}
        className={`rounded-full border px-3 py-1 text-xs font-medium ${active === "speaking" ? "border-accent bg-accent/10 text-accent" : "border-line bg-card text-ink2"}`}>
        🗣 {t("navSpeaking")}
      </Link>
      <Link to="/listening" aria-current={active === "listening" ? "page" : undefined}
        className={`rounded-full border px-3 py-1 text-xs font-medium ${active === "listening" ? "border-accent bg-accent/10 text-accent" : "border-line bg-card text-ink2"}`}>
        🎧 {t("navListening")}
      </Link>
    </div>
  );
}

export default function Listening() {
  const { t } = useLang();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">{t("liTitle")}</h1>
          <p className="mt-1 text-sm leading-relaxed text-ink2">{t("liFeedsHint")}</p>
        </div>
        <SisterSwitch active="listening" />
      </div>

      <FeedsPanel />
      <DictationBench />
      <NumberTrainer />

      <Card className="p-5 text-sm leading-relaxed text-ink2">
        <p>
          <Link to="/placement" className="text-accent underline-offset-2 hover:underline">{t("liPlacementLink")}</Link>
        </p>
      </Card>
    </div>
  );
}
