import React, { useState } from "react";
import { useAppStore } from "../store/useAppStore";
import type { QuizConfig, Word } from "../types/schemas";

interface ResultViewProps {
  mode?: "quiz" | "spell" | "flashcard";
  onRestart: () => void;
  onOpenConfig: () => void;
  onHome: () => void;
  onReviewMistakes?: () => void;
}

export const ResultView: React.FC<ResultViewProps> = ({ mode, onRestart, onOpenConfig, onHome, onReviewMistakes }) => {
  const { session, spellSession, flashcardSession, wordStats, savedQuizConfig, startQuiz, startSpellQuiz, startFlashcard } = useAppStore();

  const [showQuickConfig, setShowQuickConfig] = useState(false);
  const [quickCount, setQuickCount] = useState<number>(savedQuizConfig?.count ?? 10);
  const [quickOrder, setQuickOrder] = useState<QuizConfig["order"]>(savedQuizConfig?.order ?? "random");
  const [quickDifficulty, setQuickDifficulty] = useState<string>(
    (savedQuizConfig as { difficulty?: string })?.difficulty ?? "basic"
  );

  const currentMode = mode || (spellSession?.finished ? "spell" : flashcardSession?.finished ? "flashcard" : "quiz");

  let totalQuestions = 0;
  let correctCount = 0;
  let combo = 0;
  let mistakes: Word[] = [];

  if (currentMode === "spell" && spellSession) {
    totalQuestions = spellSession.questions.length;
    correctCount = spellSession.correctCount;
    combo = "maxCombo" in spellSession && typeof (spellSession as { maxCombo?: number }).maxCombo === "number" ? (spellSession as { maxCombo?: number }).maxCombo! : spellSession.combo;
    mistakes = "mistakes" in spellSession && Array.isArray((spellSession as { mistakes?: Word[] }).mistakes) ? (spellSession as { mistakes?: Word[] }).mistakes! : [];
  } else if (currentMode === "flashcard" && flashcardSession) {
    totalQuestions = flashcardSession.questions.length;
    correctCount = flashcardSession.correctCount;
    mistakes = "mistakes" in flashcardSession && Array.isArray((flashcardSession as { mistakes?: Word[] }).mistakes) ? (flashcardSession as { mistakes?: Word[] }).mistakes! : [];
  } else if (session) {
    totalQuestions = session.questions.length;
    correctCount = session.correctCount;
    combo = "maxCombo" in session && typeof (session as { maxCombo?: number }).maxCombo === "number" ? (session as { maxCombo?: number }).maxCombo! : session.combo;
    if ("mistakes" in session && Array.isArray((session as { mistakes?: Word[] }).mistakes)) {
      mistakes = (session as { mistakes?: Word[] }).mistakes!;
    } else {
      mistakes = session.questions.filter((q) => {
        const st = wordStats[String(q.no)];
        return st && st.wrong > 0 && st.lastMistakeAt > 0 && Date.now() - st.lastMistakeAt < 15 * 60 * 1000;
      });
    }
  }

  const accuracy = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  const modeBadge = {
    quiz: { label: "通常クイズ", icon: "fa-bolt", color: "text-indigo-400 bg-indigo-500/10 border-indigo-500/30" },
    spell: { label: "スペル入力", icon: "fa-keyboard", color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30" },
    flashcard: { label: "フラッシュカード", icon: "fa-layer-group", color: "text-amber-400 bg-amber-500/10 border-amber-500/30" },
  }[currentMode];

  const handleStartWithQuickConfig = () => {
    const configUpdate: Partial<QuizConfig> & { difficulty?: string } = {
      count: quickCount,
      order: quickOrder,
      difficulty: quickDifficulty,
    };
    if (currentMode === "spell") {
      startSpellQuiz(configUpdate);
    } else if (currentMode === "flashcard") {
      startFlashcard(configUpdate);
    } else {
      startQuiz(configUpdate);
    }
  };

  return (
    <div id="result-screen" className="w-full space-y-5 screen-animate text-slate-800 dark:text-slate-100">
      {/* ヘッダー・結果サマリー */}
      <div className="text-center space-y-3">
        <div className="flex items-center justify-center">
          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black border ${modeBadge.color}`}>
            <i className={`fa-solid ${modeBadge.icon}`}></i>
            <span>{modeBadge.label}</span>
          </span>
        </div>
        <div className="space-y-1">
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white flex items-center justify-center gap-2">
            <span className="text-amber-400">🏆</span>
            <span>学習完了！</span>
          </h2>
          <p className="text-xs sm:text-sm font-bold text-slate-500 dark:text-slate-400">セッションが完了しました。お疲れさまでした！</p>
        </div>

        {/* 3列グリッドサマリー */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#121622] border border-slate-200/80 dark:border-slate-800 flex flex-col items-center justify-center">
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <i className="fa-solid fa-circle-check text-emerald-500"></i>
              <span>正解数</span>
            </div>
            <div className="text-xl sm:text-2xl font-black tabular-nums text-slate-900 dark:text-white mt-0.5">
              {correctCount}
              <span className="text-xs text-slate-400 font-semibold"> / {totalQuestions}</span>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#121622] border border-slate-200/80 dark:border-slate-800 flex flex-col items-center justify-center">
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <i className="fa-solid fa-chart-pie text-indigo-400"></i>
              <span>正答率</span>
            </div>
            <div className="text-xl sm:text-2xl font-black tabular-nums text-indigo-600 dark:text-indigo-400 mt-0.5">
              {accuracy}
              <span className="text-xs font-semibold">%</span>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#121622] border border-slate-200/80 dark:border-slate-800 flex flex-col items-center justify-center">
            {currentMode === "flashcard" ? (
              <>
                <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <i className="fa-solid fa-graduation-cap text-amber-400"></i>
                  <span>覚えた/まだ</span>
                </div>
                <div className="text-sm font-black tabular-nums text-slate-900 dark:text-white mt-1">
                  <span className="text-emerald-500">{correctCount}</span>
                  <span className="text-slate-400 mx-1">/</span>
                  <span className="text-rose-400">{mistakes.length}</span>
                </div>
              </>
            ) : (
              <>
                <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <i className="fa-solid fa-fire text-amber-500"></i>
                  <span>最大コンボ</span>
                </div>
                <div className="text-xl sm:text-2xl font-black tabular-nums text-amber-500 mt-0.5">
                  {combo}
                  <span className="text-xs font-semibold"> 回</span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 間違えた単語（復習対象）リスト */}
      {mistakes.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-1.5 text-xs font-black text-rose-500 dark:text-rose-400">
              <i className="fa-solid fa-triangle-exclamation"></i>
              <span>間違えた単語 ({mistakes.length}語)</span>
            </div>
            <button
              type="button"
              onClick={onReviewMistakes}
              disabled={!onReviewMistakes}
              className="text-[11px] font-black px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <i className="fa-solid fa-rotate-right mr-1"></i>
              間違えた単語を復習
            </button>
          </div>

          <div className="max-h-48 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#121622]/60 divide-y divide-slate-200/80 dark:divide-slate-800/80 p-1">
            {mistakes.map((w) => (
              <div key={w.no} className="p-2 sm:px-3 flex items-center justify-between text-left gap-2">
                <div className="min-w-0 flex items-baseline gap-2">
                  <span className="text-[10px] font-bold text-slate-400 shrink-0">No.{w.no}</span>
                  <span className="font-extrabold text-sm text-slate-900 dark:text-white truncate">{w.word}</span>
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate">{w.meaning}</span>
                </div>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400 shrink-0">{w.pos}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* アクションボタン群 */}
      <div className="space-y-2 pt-1">
        <button
          type="button"
          onClick={onRestart}
          className="w-full py-3 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 active:scale-[0.98] text-white font-extrabold shadow-lg shadow-indigo-500/25 transition cursor-pointer flex items-center justify-center gap-2"
        >
          <i className="fa-solid fa-rotate-right"></i>
          <span>同じ設定でもう一度</span>
        </button>

        <button
          type="button"
          onClick={() => setShowQuickConfig((prev) => !prev)}
          className="w-full py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-[#181d2c] dark:hover:bg-[#23293d] border border-indigo-500/30 dark:border-indigo-500/40 text-indigo-700 dark:text-indigo-300 font-black text-sm flex items-center justify-center gap-2 cursor-pointer transition"
        >
          <i className="fa-solid fa-sliders"></i>
          <span>出題設定を変えてもう一度</span>
          <i className={`fa-solid fa-chevron-down text-xs transition-transform duration-200 ${showQuickConfig ? "rotate-180" : ""}`}></i>
        </button>
        {showQuickConfig && (
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-[#121622] border border-slate-200 dark:border-slate-800 space-y-4">
            {/* 出題数 */}
            <div className="space-y-1.5">
              <label className="text-sm font-black text-slate-600 dark:text-slate-400">出題数</label>
              <div className="grid grid-cols-4 gap-2">
                {[10, 20, 50, 100].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setQuickCount(num)}
                    className={`py-3 px-2 rounded-xl text-sm font-black border transition cursor-pointer ${
                      quickCount === num ? "bg-indigo-600 text-white border-indigo-600" : "bg-white dark:bg-[#181d2c] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    {num}問
                  </button>
                ))}
              </div>
            </div>

            {/* 出題順 */}
            <div className="space-y-1.5">
              <label className="text-sm font-black text-slate-600 dark:text-slate-400">出題順</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(
                  [
                    { v: "random", l: "ランダム" },
                    { v: "sequential", l: "番号順" },
                    { v: "weak", l: "苦手特訓" },
                    { v: "review", l: "復習モード" },
                    { v: "cover_all", l: "網羅モード" },
                  ] as const
                ).map((it) => (
                  <button
                    key={it.v}
                    type="button"
                    onClick={() => setQuickOrder(it.v)}
                    className={`py-3 px-2 rounded-xl text-sm font-black border transition cursor-pointer ${
                      quickOrder === it.v ? "bg-indigo-600 text-white border-indigo-600" : "bg-white dark:bg-[#181d2c] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    {it.l}
                  </button>
                ))}
              </div>
            </div>

            {/* 難易度 */}
            {currentMode !== "flashcard" && (
              <div className="space-y-1.5">
                <label className="text-sm font-black text-slate-600 dark:text-slate-400">難易度</label>
                <div className="grid grid-cols-5 gap-1.5">
                  {(
                    [
                      { v: "basic", label: "基礎", sub: "10秒" },
                      { v: "standard", label: "応用", sub: "5秒" },
                      { v: "advanced", label: "発展", sub: "2秒" },
                      { v: "expert", label: "天賦", sub: "2秒" },
                      { v: "master", label: "極", sub: "2秒" },
                    ] as const
                  ).map((it) => (
                    <button
                      key={it.v}
                      type="button"
                      onClick={() => setQuickDifficulty(it.v)}
                      className={`py-3 rounded-xl flex flex-col items-center justify-center border transition cursor-pointer ${
                        quickDifficulty === it.v ? "bg-indigo-600 text-white border-indigo-600" : "bg-white dark:bg-[#181d2c] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      <span className="font-black text-sm">{it.label}</span>
                      <span className="text-[11px] opacity-80">{it.sub}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* スタートボタン */}
            <button
              type="button"
              onClick={handleStartWithQuickConfig}
              className="w-full mt-2 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-black text-sm sm:text-base shadow-md transition cursor-pointer flex items-center justify-center gap-2"
            >
              <i className="fa-solid fa-play text-xs"></i>
              <span>この設定でスタート</span>
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onOpenConfig}
            className="py-2.5 px-3 rounded-2xl bg-slate-200 dark:bg-[#23293d] hover:bg-slate-300 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-extrabold transition cursor-pointer flex items-center justify-center gap-1.5 text-xs sm:text-sm"
          >
            <i className="fa-solid fa-sliders text-slate-400"></i>
            <span>出題設定に戻る</span>
          </button>
          <button
            type="button"
            onClick={onHome}
            className="py-2.5 px-3 rounded-2xl bg-slate-200 dark:bg-[#23293d] hover:bg-slate-300 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-extrabold transition cursor-pointer flex items-center justify-center gap-1.5 text-xs sm:text-sm"
          >
            <i className="fa-solid fa-house text-slate-400"></i>
            <span>ホームへ戻る</span>
          </button>
        </div>
      </div>
    </div>
  );
};
