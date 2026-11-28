/**
 * 口语练习台（模块 3）：本地计时 + MediaRecorder 录音回听 + 自评清单
 * + 一键生成评估材料。录音只存本机 blob，不上传；麦克风不可用时降级
 * 为纯文本作答。独立作答阶段隐藏 points/followUps/hint（评估真实性红线）。
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { SisterSwitch } from "./Listening";
import { useStore } from "../store";
import { useLang } from "../lib/i18n";
import {
  SPEAKING_MODES,
  pickQuestion,
  SELF_CHECK,
  buildAssessmentMaterial,
  type SpeakingMode,
  type SpeakingQuestion,
} from "../lib/speaking";
import { Button, Card, SectionTitle, inputCls } from "../components/ui";

type Phase = "idle" | "prep" | "answer" | "done";

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function fmtSec(n: number): string {
  const mm = String(Math.floor(n / 60)).padStart(2, "0");
  const ss = String(n % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export default function Speaking() {
  const { settings } = useStore();
  const { t, lang } = useLang();

  const [mode, setMode] = useState<SpeakingMode>("ielts2");
  const [offset, setOffset] = useState(0);
  const [customTopic, setCustomTopic] = useState("");
  const question: SpeakingQuestion = useMemo(() => pickQuestion(mode, offset), [mode, offset]);
  const questionText = question.text.replace("{{topic}}", customTopic.trim() || "your research");

  const [phase, setPhase] = useState<Phase>("idle");
  const [prepLeft, setPrepLeft] = useState(0);
  const [answerSec, setAnswerSec] = useState(0);
  const [prepUsed, setPrepUsed] = useState<number | null>(null);

  const [micBlocked, setMicBlocked] = useState(false);
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  const [transcript, setTranscript] = useState("");
  const [listening, setListening] = useState(false);
  const recogRef = useRef<SpeechRecognitionLike | null>(null);

  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  // 组件卸载（切走路由）时释放麦克风轨道与语音识别——否则手机顶部红点常亮
  useEffect(() => {
    return () => {
      try {
        if (recorderRef.current && recorderRef.current.state === "recording") recorderRef.current.stop();
      } catch { /* ignore */ }
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      try {
        recogRef.current?.stop();
      } catch { /* ignore */ }
    };
  }, []);

  // 准备倒计时：归零自动进入作答阶段
  useEffect(() => {
    if (phase !== "prep") return;
    if (prepLeft <= 0) {
      startAnswer();
      return;
    }
    const timer = window.setTimeout(() => setPrepLeft((v) => v - 1), 1000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, prepLeft]);

  // 作答正计时
  useEffect(() => {
    if (phase !== "answer") return;
    const timer = window.setTimeout(() => setAnswerSec((v) => v + 1), 1000);
    return () => window.clearTimeout(timer);
  }, [phase, answerSec]);

  function resetRound() {
    setPhase("idle");
    setAnswerSec(0);
    setPrepUsed(null);
    setAudioUrl(null);
    setCheckedIds([]);
    setCopied(false);
    setTranscript(""); // 换题/换模式时不残留上一题的转录
    if (audioUrl) URL.revokeObjectURL(audioUrl);
  }

  function startPrep() {
    setPrepUsed(null);
    setAnswerSec(0);
    setPrepLeft(question.prepSeconds);
    setPhase("prep");
  }

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        // iOS/macOS Safari 的 MediaRecorder 实际产出 audio/mp4——硬编码 webm 会导致回放静音
        const type = recorder.mimeType || chunksRef.current[0]?.type || "audio/webm";
        const blob = new Blob(chunksRef.current, { type });
        setAudioUrl(URL.createObjectURL(blob));
        streamRef.current?.getTracks().forEach((tr) => tr.stop());
        setRecording(false);
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setMicBlocked(true);
      setRecording(false);
    }
  }

  function stopRecording() {
    try {
      recorderRef.current?.state === "recording" && recorderRef.current.stop();
    } catch {
      setRecording(false);
    }
  }

  function startSpeech() {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;
    try {
      const recog = new Ctor();
      recog.lang = "en-US";
      recog.continuous = true;
      recog.interimResults = false;
      recog.onresult = (e) => {
        let text = "";
        for (let i = 0; i < e.results.length; i++) text += (e.results[i][0]?.transcript ?? "") + " ";
        setTranscript(text.trim());
      };
      recog.onend = () => setListening(false);
      recog.onerror = () => setListening(false);
      recog.start();
      setListening(true);
      recogRef.current = recog;
    } catch {
      setListening(false);
    }
  }

  function stopSpeech() {
    try {
      recogRef.current?.stop();
    } catch {
      setListening(false);
    }
    setListening(false);
  }

  function startAnswer() {
    setPhase("answer");
    setAnswerSec(0);
    // 记录实际准备用时（提前开讲或倒计时归零都可能）
    setPrepUsed(question.prepSeconds > 0 ? question.prepSeconds - prepLeft : null);
    if (!micBlocked) void startRecording();
    startSpeech();
  }

  function stopAnswer() {
    stopRecording();
    stopSpeech();
    setPhase("done");
  }

  function beginAnswerFromIdle() {
    // 无准备阶段的模式：直接作答；有准备阶段的模式给出提示后进入准备
    if (question.prepSeconds > 0) startPrep();
    else startAnswer();
  }

  async function copyMaterial() {
    const profile = {
      currentLevel: settings.currentLevel,
      targetIeltsBand: settings.targetIeltsBand,
      goals: settings.goals,
      accent: settings.accent,
      examDate: settings.examDate,
    };
    const material = buildAssessmentMaterial(profile, {
      mode,
      question,
      customTopic: customTopic.trim(),
      prepSeconds: prepUsed,
      answerSeconds: answerSec,
      transcript: transcript.trim() || null,
      selfCheckedCount: checkedIds.length,
    }, settings.language);
    try {
      await navigator.clipboard.writeText(material);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = material;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 4000);
  }

  // 考场规则：cue card 要点在准备/作答阶段全程可见（真实考试如此）；
  // 只隐藏「套路提示」hint；followUps 是作答结束后的二次训练素材。
  const hintVisible = phase === "idle" || phase === "done";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">{t("spStationTitle")}</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-ink2">{t("spStationIntro")}</p>
        <p className="mt-1 text-xs text-ink2">{t("spPhaseIdleHint")}</p>
        </div>
        <SisterSwitch active="speaking" />
      </div>

      {/* 场景选择 */}
      <Card className="p-5">
        <SectionTitle>{t("spPickMode")}</SectionTitle>
        <div className="flex flex-wrap gap-2">
          {SPEAKING_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={mode === m.id}
              onClick={() => { setMode(m.id); setOffset(0); resetRound(); }}
              title={lang === "zh" ? m.desc.zh : m.desc.en}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium ${
                mode === m.id ? "border-accent bg-accent/10 text-accent" : "border-line bg-card text-ink2"
              }`}
            >
              {lang === "zh" ? m.zh : m.en}
            </button>
          ))}
        </div>
        {mode === "academic" ? (
          <div className="mt-4">
            <label className="mb-1.5 block text-xs font-medium text-ink2">
              {lang === "zh" ? "你的研究主题（替换题目中的占位符）" : "Your research topic (replaces the placeholder)"}
            </label>
            <input
              value={customTopic}
              onChange={(e) => setCustomTopic(e.target.value)}
              placeholder={lang === "zh" ? "如：晚年译者风格演化" : "e.g. late-life translator style"}
              className={inputCls}
            />
          </div>
        ) : null}
        <div className="mt-4 border-t border-line pt-4 text-sm leading-relaxed text-ink2">
          <p>{t("bridgeEntryHint")}</p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            <a href="https://tanyaqiongcode.github.io/ielts-listen-speak-7plus/speaking.html" target="_blank" rel="noopener" className="text-accent underline-offset-2 hover:underline">
              {t("bridgeLinkSpeaking")} ↗
            </a>
            <a href="https://tanyaqiongcode.github.io/ielts-listen-speak-7plus/practice.html" target="_blank" rel="noopener" className="text-accent underline-offset-2 hover:underline">
              {t("bridgeLinkDictation")} ↗
            </a>
          </div>
        </div>
      </Card>

      {/* 题目卡 */}
      <Card className="p-5">
        <SectionTitle
          hint={
            <button type="button" onClick={() => { setOffset((v) => v + 1); resetRound(); }} className="text-accent underline-offset-2 hover:underline">
              {t("spAnother")}
            </button>
          }
        >
          {lang === "zh" ? SPEAKING_MODES.find((m) => m.id === mode)!.zh : question.id}
        </SectionTitle>
        <p className="text-[15px] font-medium leading-relaxed text-ink">{questionText}</p>
        <p className="mt-1 text-xs text-ink2">{question.zh}</p>
        {question.points ? (
          <div className="mt-3 rounded-lg border border-line bg-page p-3">
            <p className="text-xs font-medium text-ink2">{t("spPart2Cue")}</p>
            <ul className="mt-1.5 list-inside list-disc space-y-0.5 text-sm text-ink">
              {question.points.map((pt, i) => <li key={i}>{pt}</li>)}
            </ul>
          </div>
        ) : null}
        {hintVisible && question.hint ? (
          <p className="mt-2 text-xs leading-relaxed text-ink2">
            💡 {lang === "zh" ? question.hint.zh : question.hint.en}
          </p>
        ) : null}
        {phase === "answer" ? <p className="mt-2 text-xs text-warn">{t("spHintsHidden")}</p> : null}
      </Card>

      {/* 计时 + 录音 */}
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-ink2">
              {phase === "prep" ? t("spPrepPhase") : phase === "answer" ? t("spAnswerPhase") : t("spAnswerPhase")}
              {question.prepSeconds > 0 && phase !== "idle" ? ` · ${t("spPrepPhase")} ${question.prepSeconds}s` : ""}
            </p>
            <p className="big-number mt-1 text-4xl text-ink">
              {phase === "prep" ? fmtSec(prepLeft) : fmtSec(answerSec)}
            </p>
            {phase !== "prep" && question.targetSeconds > 0 ? (
              <p className="mt-0.5 text-xs text-ink2">{t("spAnswerTarget", { n: question.targetSeconds })}</p>
            ) : null}
          </div>
          <div className="flex flex-col items-end gap-2">
            {phase === "idle" ? (
              <Button onClick={beginAnswerFromIdle}>
                {question.prepSeconds > 0 ? t("spStartPrep") : t("spStartAnswer")}
              </Button>
            ) : phase === "prep" ? (
              <Button variant="ghost" onClick={startAnswer}>{t("spStartAnswer")} →</Button>
            ) : phase === "answer" ? (
              <Button variant="danger" onClick={stopAnswer}>{t("spStop")}</Button>
            ) : (
              <Button variant="ghost" onClick={resetRound}>{t("spAgain")}</Button>
            )}
            {phase === "answer" ? (
              <span className="text-xs font-medium text-warn">
                {recording ? `● ${t("spRecording")}` : micBlocked ? t("spMicDenied") : t("spStartRecording")}
                {listening ? ` · ${t("spTranscribing")}` : ""}
              </span>
            ) : null}
          </div>
        </div>
        {phase === "prep" ? <p className="mt-3 text-xs leading-relaxed text-ink2">{t("spHintsHidden")}</p> : null}
        {micBlocked && phase !== "idle" ? <p className="mt-3 text-xs leading-relaxed text-warn">{t("spMicDenied")}</p> : null}
      </Card>

      {/* 完成后：回放 + 自评 + 转录 + 生成材料 */}
      {phase === "done" ? (
        <>
          {question.followUps?.length ? (
            <Card className="p-5">
              <SectionTitle>{lang === "zh" ? "考官追问 · 二次训练" : "Examiner follow-ups · round two"}</SectionTitle>
              <ul className="list-inside list-disc space-y-1 text-sm text-ink">
                {question.followUps.map((fq, i) => <li key={i}>{fq}</li>)}
              </ul>
              <p className="mt-2 text-xs leading-relaxed text-ink2">
                {lang === "zh" ? "重新录一遍只回答追问，答完再生成一次评估材料，对比两轮差异。" : "Record a second answer to these follow-ups, then build the material again and compare."}
              </p>
            </Card>
          ) : null}

          {audioUrl ? (
            <Card className="p-5">
              <SectionTitle>{lang === "zh" ? "回听录音" : "Playback"}</SectionTitle>
              <audio controls src={audioUrl} className="w-full" />
              <p className="mt-2 text-xs text-ink2">{lang === "zh" ? "录音仅保存在本机内存，刷新即失，不会上传。" : "The recording lives in memory only and is never uploaded."}</p>
            </Card>
          ) : null}

          <Card className="p-5">
            <SectionTitle hint={`${checkedIds.length}/${SELF_CHECK.reduce((a, g) => a + g.items.length, 0)}`}>
              {t("spSelfCheck")}
            </SectionTitle>
            <div className="grid gap-4 sm:grid-cols-2">
              {SELF_CHECK.map((g) => (
                <div key={g.group.en}>
                  <p className="mb-1.5 text-xs font-semibold text-ink">{lang === "zh" ? g.group.zh : g.group.en}</p>
                  <ul className="space-y-1.5">
                    {g.items.map((item) => {
                      const key = `${g.group.en}:${item.en}`;
                      const active = checkedIds.includes(key);
                      return (
                        <li key={key}>
                          <label className="flex items-start gap-2 text-xs leading-relaxed text-ink2">
                            <input
                              type="checkbox"
                              checked={active}
                              onChange={() => setCheckedIds((prev) => (active ? prev.filter((x) => x !== key) : [...prev, key]))}
                              className="mt-0.5 h-3.5 w-3.5 accent-[#7897BB]"
                            />
                            {lang === "zh" ? item.zh : item.en}
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <SectionTitle>{t("spTranscript")}</SectionTitle>
            <textarea
              rows={6}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              className={`${inputCls} text-sm`}
              placeholder={lang === "zh" ? "把你的作答贴到这里（或用上方实时转录的结果），评估必须基于原始回答。" : "Paste your answer here — the assessment must be based on the original answer."}
            />
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button onClick={copyMaterial}>
                {copied ? `${t("commonCopied")} ✓` : t("spBuildPrompt")}
              </Button>
              <Link to="/assessment" className="text-sm text-accent underline-offset-2 hover:underline">
                {t("navAssessment")} →
              </Link>
              {copied ? (
                <span className="text-xs text-ink2">
                  {lang === "zh" ? "已复制评估材料：粘贴给 ChatGPT，拿到 JSON 后在综合测评页导入。" : "Copied. Paste into ChatGPT, then import the returned JSON on the Assessment page."}
                </span>
              ) : null}
            </div>
          </Card>
        </>
      ) : null}
    </div>
  );
}
