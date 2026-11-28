/**
 * 3 分钟水平定位测试（模块 4，TS 化自 7plus placement.js）。
 * 红线：训练分组参考，非标准化测评——绝不自动生成基线综合分或 IELTS Band。
 * 结果只做两件事：展示短板档位 + 可选回填 Settings「当前水平」。
 */

import { useMemo, useState } from "react";
import { useStore } from "../store";
import { useLang } from "../lib/i18n";
import { currentStorage } from "../lib/storage";
import { readLs7Bridge } from "../lib/bridge";
import {
  VOCAB_ROWS,
  PLACEMENT_SENTENCES,
  SPEAK_QS,
  TIER_LABELS,
  TIER_TO_LEVEL_KEY,
  placementResult,
  type Tier,
} from "../lib/placement";
import { Button, Card, SectionTitle } from "../components/ui";

export default function Placement() {
  const { updateSettings } = useStore();
  const { t, lang } = useLang();
  const storage = useMemo(() => currentStorage(), []);
  const lastPlacement = useMemo(() => readLs7Bridge(storage)?.placement ?? null, [storage]);

  // 模块 A
  const [vocabRows, setVocabRows] = useState<number[]>(new Array(5).fill(-1));
  // 模块 B
  const [listenMarks, setListenMarks] = useState<number[]>(new Array(PLACEMENT_SENTENCES.length).fill(-1));
  const [playCounts, setPlayCounts] = useState<number[]>(new Array(PLACEMENT_SENTENCES.length).fill(0));
  const synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;
  // 模块 C
  const [speakMarks, setSpeakMarks] = useState<number[]>(new Array(SPEAK_QS.length).fill(-1));
  // 结果
  const [result, setResult] = useState<ReturnType<typeof placementResult> | null>(null);
  const [missing, setMissing] = useState<string[]>([]);
  const [backfilled, setBackfilled] = useState(false);

  function playSentence(i: number) {
    if (!synth || playCounts[i] >= 2) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(PLACEMENT_SENTENCES[i].text);
    // 与 7plus 相同的英音优先选声逻辑
    const voices = synth ? synth.getVoices().filter((v) => /^en/i.test(v.lang)) : [];
    const prefer = ["Daniel", "Google UK English Male", "Google UK English", "Samantha", "Google US English"];
    let voice = null as SpeechSynthesisVoice | null;
    for (const p of prefer) {
      voice = voices.find((v2) => v2.name.includes(p)) ?? null;
      if (voice) break;
    }
    if (!voice) voice = voices[0] ?? null;
    u.lang = voice?.lang ?? "en-GB";
    if (voice) u.voice = voice;
    u.rate = PLACEMENT_SENTENCES[i].rate;
    setPlayCounts((prev) => prev.map((v2, j) => (j === i ? v2 + 1 : v2)));
    synth.speak(u);
  }

  function markListen(i: number, v: number) {
    if (playCounts[i] < 1) {
      window.alert(t("lpPlayFirst"));
      return;
    }
    setListenMarks((prev) => prev.map((x, j) => (j === i ? v : x)));
  }

  function generate() {
    const res = placementResult({
      vocabRows: vocabRows.map((v) => (v === 1 ? 1 : 0)),
      listenMarks: listenMarks.map((v) => (v === -1 ? -1 : v)),
      playCounts,
      speakMarks: speakMarks.map((v) => (v === 1 ? 1 : 0)),
    });
    if (!res.complete) {
      setMissing(res.missing);
      setResult(null);
      return;
    }
    setMissing([]);
    setResult(res);
    try {
      storage.setItem("ls7-placement", JSON.stringify({ tier: res.weakest, date: localDateKey() }));
    } catch {
      // ignore
    }
    setTimeout(() => document.getElementById("placement-result")?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  }

  function backfill(tier: Tier) {
    updateSettings({ currentLevel: TIER_TO_LEVEL_KEY[tier] });
    setBackfilled(true);
  }

  const vocabDone = vocabRows.every((v) => v === 0 || v === 1);
  const listenDone = listenMarks.every((v) => v === 0 || v === 1 || v === 2);
  const speakDone = speakMarks.every((v) => v === 0 || v === 1);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">{t("lpTitle")}</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-ink2">{t("lpIntro")}</p>
        <p className="mt-1 text-xs leading-relaxed text-warn">{t("lpDisclaimer")}</p>
        {lastPlacement ? (
          <p className="mt-1 text-xs text-ink2">
            {t("lpLast", { date: lastPlacement.date, tier: TIER_LABELS[lastPlacement.tier as Tier] ?? lastPlacement.tier })}
          </p>
        ) : null}
      </div>

      {/* 模块 A */}
      <Card className="p-5">
        <SectionTitle hint={vocabDone ? "✓" : undefined}>{t("lpModuleA")}</SectionTitle>
        <div className="space-y-3">
          {VOCAB_ROWS.map((row, i) => (
            <div key={i} className="rounded-lg border border-line bg-page p-3">
              <p className="text-xs font-medium text-ink2">{row.band}</p>
              <p className="mt-0.5 text-sm text-ink">{row.words}</p>
              <div className="mt-2 flex gap-2">
                {[1, 0].map((v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={vocabRows[i] === v}
                    onClick={() => setVocabRows((prev) => prev.map((x, j) => (j === i ? v : x)))}
                    className={`rounded-full border px-3 py-1 text-xs font-medium ${
                      vocabRows[i] === v ? "border-accent bg-accent/10 text-accent" : "border-line bg-card text-ink2"
                    }`}
                  >
                    {v === 1 ? t("lpVocabKnown") : t("lpVocabUnknown")}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* 模块 B */}
      <Card className="p-5">
        <SectionTitle hint={listenDone ? "✓" : t("lpPlayed", { n: Math.min(...playCounts) })}>{t("lpModuleB")}</SectionTitle>
        {!synth ? <p className="mb-2 text-xs text-warn">{t("lpNoTts")}</p> : null}
        <div className="space-y-3">
          {PLACEMENT_SENTENCES.map((_, i) => (
            <div key={i} className="rounded-lg border border-line bg-page p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-ink">
                  {t("lpSentence", { n: i + 1 })}
                  <span className="ml-2 font-normal text-ink2">{t("lpPlayed", { n: playCounts[i] })}</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    variant="ghost"
                    className="!px-2.5 !py-1 text-xs"
                    disabled={!synth || playCounts[i] >= 2}
                    onClick={() => playSentence(i)}
                  >
                    {t("lpPlay")}（{playCounts[i]}/2）
                  </Button>
                  {[2, 1, 0].map((v) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={listenMarks[i] === v}
                      onClick={() => markListen(i, v)}
                      className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                        listenMarks[i] === v ? "border-accent bg-accent/10 text-accent" : "border-line bg-card text-ink2"
                      }`}
                    >
                      {v === 2 ? t("lpMark2") : v === 1 ? t("lpMark1") : t("lpMark0")}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* 模块 C */}
      <Card className="p-5">
        <SectionTitle hint={speakDone ? "✓" : undefined}>{t("lpModuleC")}</SectionTitle>
        <div className="space-y-3">
          {SPEAK_QS.map((q, i) => (
            <div key={i} className="rounded-lg border border-line bg-page p-3">
              <p className="text-sm text-ink">{i + 1}. {q}</p>
              <div className="mt-2 flex gap-2">
                {[1, 0].map((v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={speakMarks[i] === v}
                    onClick={() => setSpeakMarks((prev) => prev.map((x, j) => (j === i ? v : x)))}
                    className={`rounded-full border px-3 py-1 text-xs font-medium ${
                      speakMarks[i] === v ? "border-accent bg-accent/10 text-accent" : "border-line bg-card text-ink2"
                    }`}
                  >
                    {v === 1 ? t("lpYes") : t("lpNo")}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Button onClick={generate}>{lang === "zh" ? "生成定位结果" : "Generate result"}</Button>
      {missing.length > 0 ? (
        <Card className="border-warn/30 p-4">
          <ul className="list-inside list-disc space-y-1 text-xs text-warn">
            {missing.map((m, i) => <li key={i}>{m}</li>)}
          </ul>
        </Card>
      ) : null}

      {result && result.complete ? (
        <Card className="p-5" >
          <div id="placement-result">
            <SectionTitle>{t("lpResultTitle")}</SectionTitle>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                { label: `${t("lpModuleA").split(" · ")[0]} ${result.vocabEst}`, tier: result.tiers.vocab },
                { label: `TTS ${result.listenPct}%`, tier: result.tiers.listen },
                { label: `${t("lpModuleC").split(" · ")[0]} ${result.speakPct}%`, tier: result.tiers.speak },
              ].map((d) => (
                <div key={d.label} className="rounded-lg border border-line bg-page p-3 text-center">
                  <p className="big-number text-xl font-semibold text-accent">{TIER_LABELS[d.tier]}</p>
                  <p className="mt-1 text-xs text-ink2">{d.label}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-sm text-ink">
              {t("lpWeakest", { tier: result.weakestLabel })}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <Button onClick={() => backfill(result.weakest)}>{t("lpBackfill")}</Button>
              {backfilled ? <span className="text-xs text-ok">{t("lpBackfilled")}</span> : null}
            </div>
            <p className="mt-3 border-t border-line pt-3 text-xs leading-relaxed text-ink2">{t("lpDisclaimer")}</p>
          </div>
        </Card>
      ) : null}
    </div>
  );
}

function localDateKey(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}
