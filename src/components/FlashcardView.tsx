import { useState, useEffect, useRef } from "react";
import { useAppStore } from "../store/useAppStore";

interface FlashcardViewProps {
  onRestart: () => void;
  onBackToConfig?: () => void;
  onBackToHome?: () => void;
}

const FLASHCARD_TIMEOUT_SEC = 10;

export function FlashcardView({ onRestart, onBackToConfig, onBackToHome }: FlashcardViewProps) {
  const {
    flashcardSession,
    soundEnabled,
    flashCoveredMap,
    flipFlashcard,
    answerFlashcard,
    exitFlashcard,
  } = useAppStore();

  const [isPaused, setIsPaused] = useState(false);
  const [showAiModal, setShowAiModal] = useState(false);
  const [timeLeft, setTimeLeft] = useState(FLASHCARD_TIMEOUT_SEC);

  const hasTimedOutRef = useRef(false);
  const answerFlashcardRef = useRef(answerFlashcard);
  answerFlashcardRef.current = answerFlashcard;

  const currentIndex = flashcardSession?.currentIndex ?? 0;
  const isFinished = flashcardSession?.finished ?? false;

  // 問題インデックスが変わるたびにタイマーを10秒にリセット
  useEffect(() => {
    setTimeLeft(FLASHCARD_TIMEOUT_SEC);
    hasTimedOutRef.current = false;
  }, [currentIndex]);

  // 10秒タイマー処理
  useEffect(() => {
    if (isFinished || isPaused) return;

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 0.1) {
          if (!hasTimedOutRef.current) {
            hasTimedOutRef.current = true;
            answerFlashcardRef.current(false);
          }
          return 0;
        }
        return Math.max(0, +(prev - 0.1).toFixed(2));
      });
    }, 100);

    return () => clearInterval(interval);
  }, [currentIndex, isFinished, isPaused]);

  const toggleFlashcardPause = () => {
    setIsPaused((prev) => !prev);
  };

  const forceFlashcardQuit = (target: "config" | "home") => {
    setIsPaused(false);
    exitFlashcard();
    if (target === "config") {
      onBackToConfig?.();
    } else {
      onBackToHome?.();
    }
  };

  const playFlashcardSpeech = () => {
    if (!flashcardSession || flashcardSession.finished) return;
    const current = flashcardSession.questions[flashcardSession.currentIndex];
    if (!current) return;
    if (!soundEnabled || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(current.word);
      utter.lang = "en-US";
      utter.rate = 0.95;
      window.speechSynthesis.speak(utter);
    } catch {}
  };

  const openFlashcardAiExplanation = () => {
    setShowAiModal(true);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!flashcardSession || flashcardSession.finished || isPaused) return;

      // 入力欄にフォーカスがある場合はキーボードショートカットを無効化
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        flipFlashcard();
      } else if (e.code === "ArrowLeft") {
        e.preventDefault();
        answerFlashcard(false);
      } else if (e.code === "ArrowRight") {
        e.preventDefault();
        answerFlashcard(true);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [flashcardSession, isPaused, flipFlashcard, answerFlashcard]);

  if (!flashcardSession) return null;

  // ===== セッション完了画面 =====
  if (flashcardSession.finished) {
    const total = flashcardSession.questions.length;
    const rate = total > 0 ? Math.round((flashcardSession.correctCount / total) * 100) : 0;

    return (
      <div className="w-full text-slate-800 dark:text-slate-100 flex items-center justify-center transition-colors duration-200">
        <div className="w-full bg-white dark:bg-[#121622] border border-slate-200 dark:border-slate-800/90 rounded-3xl shadow-2xl p-6 sm:p-8 text-center space-y-6 screen-animate">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-emerald-500/15 text-emerald-500 text-2xl mx-auto">
            🎉
          </div>
          <div className="space-y-1">
            <h2 className="text-2xl font-black text-slate-900 dark:text-white">フラッシュカード完了！</h2>
            <p className="text-sm font-bold text-slate-500 dark:text-slate-400">お疲れさまでした</p>
          </div>
          <div className="py-4 px-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-1">
            <div className="text-4xl sm:text-5xl font-black tabular-nums text-indigo-600 dark:text-indigo-400">
              {flashcardSession.correctCount} <span className="text-xl text-slate-400">/ {total}</span>
            </div>
            <p className="text-sm font-bold text-slate-500 dark:text-slate-400">覚えた率: {rate}%</p>
          </div>
          <div className="flex gap-3 justify-center">
            <button
              type="button"
              onClick={onRestart}
              className="flex-1 py-3 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 active:scale-[0.98] text-white font-extrabold shadow-lg shadow-indigo-500/25 transition cursor-pointer"
            >
              もう一度
            </button>
            <button
              type="button"
              onClick={() => forceFlashcardQuit("home")}
              className="flex-1 py-3 px-4 rounded-2xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-extrabold transition cursor-pointer"
            >
              ホームへ
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===== フラッシュカード出題画面 =====
  const current = flashcardSession.questions[flashcardSession.currentIndex];
  if (!current) return null;

  const isFlipped = flashcardSession.isFlipped;
  const isCoverAll = flashcardSession.order === "cover_all";
  const rangeKey = `${flashcardSession.rangeStart}-${flashcardSession.rangeEnd}`;
  const coveredCount = flashCoveredMap[rangeKey]?.length || 0;
  const totalRangeCount = Math.max(1, flashcardSession.rangeEnd - flashcardSession.rangeStart + 1);
  const timerPercentage = Math.max(0, Math.min(100, (timeLeft / FLASHCARD_TIMEOUT_SEC) * 100));

  return (
    <div className="w-full space-y-4">
      <section id="flashcard-screen" className="relative space-y-4">
        {/* フラッシュカード用一時停止オーバーレイ */}
        <div
          id="fc-pause-overlay"
          style={{ display: isPaused ? "flex" : "none" }}
          className="fixed inset-0 z-40 bg-[#0b0e17]/95 backdrop-blur-md flex-col items-center justify-center p-6"
        >
          <div className="w-full max-w-xs bg-[#121622] border border-slate-800 rounded-3xl p-6 text-center space-y-4 shadow-2xl">
            <div className="w-14 h-14 rounded-full bg-indigo-950/80 border border-indigo-500/30 text-indigo-400 flex items-center justify-center mx-auto text-xl">
              <i className="fa-solid fa-pause"></i>
            </div>
            <div className="space-y-1">
              <h3 className="font-black text-lg text-white">一時停止中</h3>
              <p className="text-xs font-bold text-slate-400">タイマーは一時停止されています</p>
            </div>
            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={toggleFlashcardPause}
                className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer"
              >
                <i className="fa-solid fa-play text-xs"></i>
                <span>フラッシュカードを再開する</span>
              </button>
              <button
                type="button"
                onClick={() => forceFlashcardQuit("config")}
                className="w-full py-3 rounded-2xl bg-[#1e2436] hover:bg-[#272f45] text-slate-200 font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <i className="fa-solid fa-sliders text-slate-400"></i>
                <span>出題設定に戻る</span>
              </button>
              <button
                type="button"
                onClick={() => forceFlashcardQuit("home")}
                className="w-full py-3 rounded-2xl bg-[#1e2436] hover:bg-[#272f45] text-slate-200 font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <i className="fa-solid fa-house text-slate-400"></i>
                <span>ホームに戻る</span>
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={toggleFlashcardPause}
            className="py-1.5 px-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-[#1a1f2e] text-xs font-extrabold text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
          >
            <i className="fa-solid fa-pause text-[10px]"></i><span>一時停止</span>
          </button>

          <div className="flex items-center justify-center gap-1.5 flex-wrap">
            <span id="fc-progress-text" className="text-xs font-black text-indigo-400">
              {flashcardSession.currentIndex + 1} / {flashcardSession.questions.length}
            </span>
            <span id="fc-mode-badge" className="px-2 py-0.5 rounded-full bg-indigo-950/90 border border-indigo-500/30 text-indigo-400 text-[10px] font-black">
              フラッシュカード
            </span>
            <span
              id="fc-coverage-live-badge"
              className={`${isCoverAll ? "" : "hidden"} px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[10px] font-black whitespace-nowrap`}
            >
              網羅 {coveredCount}/{totalRangeCount}
            </span>
          </div>

          <div className="w-16 text-right">
            <span className="text-xs font-black tabular-nums text-slate-400">
              {Math.ceil(timeLeft)}s
            </span>
          </div>
        </div>

        {/* タイマープログレスバー */}
        <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
          <div
            id="fc-timer-bar"
            className="h-full bg-indigo-500 transition-[width] duration-100 ease-linear"
            style={{ width: `${timerPercentage}%` }}
          ></div>
        </div>

        {/* カード本体 (タップまたはSpaceキーで裏表反転) */}
        <div
          id="fc-card-container"
          onClick={flipFlashcard}
          className="w-full min-h-85 sm:min-h-105 p-6 sm:p-10 rounded-3xl bg-linear-to-br from-[#181d2c] to-[#121622] border border-slate-700/80 shadow-2xl flex flex-col justify-between cursor-pointer transition active:scale-[0.99] select-none"
        >
          <div className="flex items-center justify-between">
            <span id="fc-word-no" className="text-sm font-black text-indigo-400">No. {current.no}</span>
            <div className="flex items-center gap-2">
              <span id="fc-pos-badge" className="px-3 py-1 rounded-lg bg-indigo-500/20 text-indigo-300 font-bold text-xs sm:text-sm">{current.pos || "単語"}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  playFlashcardSpeech();
                }}
                className="w-9 h-9 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center text-sm cursor-pointer shadow"
              >
                <i className="fa-solid fa-volume-high"></i>
              </button>
            </div>
          </div>

          {/* 表面 / 裏面コンテンツ */}
          <div className="my-auto py-8 text-center space-y-4">
            <div id="fc-front-content" className={`${isFlipped ? "hidden" : ""} space-y-3`}>
              <div id="fc-word-text" className="text-4xl sm:text-5xl font-black text-white tracking-wide">{current.word}</div>
              <div id="fc-kana-text" className="text-base sm:text-lg font-bold text-slate-400">{current.kana || ""}</div>
              <div className="text-xs font-bold text-indigo-400/80 pt-2"><i className="fa-solid fa-hand-pointer mr-1"></i>タップ or Spaceキーで裏面（日本語訳）へ</div>
            </div>

            <div id="fc-back-content" className={`${isFlipped ? "" : "hidden"} space-y-4`}>
              <div id="fc-meaning-text" className="text-3xl sm:text-4xl font-bold text-white">{current.meaning}</div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openFlashcardAiExplanation();
                }}
                className="px-4 py-2 rounded-xl bg-purple-600/30 hover:bg-purple-600/50 border border-purple-500/40 text-purple-300 text-xs sm:text-sm font-black inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <i className="fa-solid fa-wand-magic-sparkles"></i> AI単語解説を見る
              </button>
            </div>
          </div>

          <div className="text-center text-xs font-bold text-slate-500">※フラッシュカードモードはポイント加算対象外（0pt）です</div>
        </div>

        {/* 裏面表示後の2択判定ボタン */}
        <div id="fc-action-buttons" className={`${isFlipped ? "" : "hidden"} grid grid-cols-2 gap-3 sm:gap-4`}>
          <button
            type="button"
            onClick={() => answerFlashcard(false)}
            className="py-4 sm:py-5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-black text-base flex items-center justify-center gap-2 shadow-lg cursor-pointer transition active:scale-[0.98]"
          >
            <i className="fa-solid fa-xmark text-lg"></i> まだ（不正解扱い / ←キー）
          </button>
          <button
            type="button"
            onClick={() => answerFlashcard(true)}
            className="py-4 sm:py-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-base flex items-center justify-center gap-2 shadow-lg cursor-pointer transition active:scale-[0.98]"
          >
            <i className="fa-solid fa-check text-lg"></i> 覚えた（正解扱い / →キー）
          </button>
        </div>

        {/* AI解説モーダル（配置・機能保持） */}
        {showAiModal && (
          <div
            className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
            onClick={() => setShowAiModal(false)}
          >
            <div
              className="w-full max-w-sm bg-[#121622] rounded-3xl p-5 border border-slate-800 text-center relative space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setShowAiModal(false)}
                className="absolute top-3.5 right-3.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
              <h4 className="text-base font-bold text-white flex items-center justify-center gap-2">
                <i className="fa-solid fa-wand-magic-sparkles text-purple-400"></i> AI単語解説
              </h4>
              <div className="p-3 rounded-2xl bg-[#181d2c] border border-slate-700/60 text-left text-xs space-y-1.5 text-slate-200">
                <div className="font-bold text-sm text-indigo-400">{current.word}</div>
                <div><span className="text-slate-400 font-bold">品詞:</span> {current.pos || "単語"}</div>
                <div><span className="text-slate-400 font-bold">意味:</span> {current.meaning}</div>
                {current.synonyms && current.synonyms.length > 0 && (
                  <div><span className="text-slate-400 font-bold">類義語:</span> {current.synonyms.join(", ")}</div>
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
