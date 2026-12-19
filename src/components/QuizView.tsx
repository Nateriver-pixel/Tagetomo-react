import React, { useState, useEffect, useRef } from "react";
import { useAppStore, getDifficultyMeta } from "../store/useAppStore";
import { fetchWordAiExplanationJson, type WordAiExplanation } from "../services/gemini";
import { saveWordAiCacheToCloud } from "../utils/firebaseClient";
import { QuizSidePanel } from "./QuizSidePanel";
import { WordDetailModal } from "./WordDetailModal";

const WORD_AI_CACHE_KEY = "target1900_word_ai_cache_v1";

function loadWordAiCache(): Record<string, WordAiExplanation> {
  try {
    const raw = localStorage.getItem(WORD_AI_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveWordAiCache(wordNo: number, data: WordAiExplanation) {
  try {
    const all = loadWordAiCache();
    all[String(wordNo)] = data;
    localStorage.setItem(WORD_AI_CACHE_KEY, JSON.stringify(all));
  } catch (e) {
    console.warn("AI解説キャッシュ保存スキップ:", e);
  }
}

interface QuizViewProps {
  onBackToConfig?: () => void;
  onBackToHome?: () => void;
}

export function QuizView({ onBackToConfig, onBackToHome }: QuizViewProps) {
  const {
    session,
    spellSession,
    showKana,
    wordStats,
    coveredMap,
    totalScore,
    savedQuizConfig,
    answerQuestion,
    nextQuestion,
    exitQuiz,
    answerSpellQuestion,
    nextSpellQuestion,
    exitSpellQuiz,
    toggleBookmark,
    toggleShowKana,
  } = useAppStore();

  const isSpellMode = spellSession !== null && session === null;
  const activeSession = isSpellMode ? spellSession : session;

  const { timeLimit } = getDifficultyMeta(savedQuizConfig.difficulty);

  const [isPaused, setIsPaused] = useState(false);
  const [showQuitModal, setShowQuitModal] = useState(false);
  const [timeLeft, setTimeLeft] = useState(timeLimit);
  const [isTimedOut, setIsTimedOut] = useState(false);
  const [typingInput, setTypingInput] = useState("");
  const [showAiExplain, setShowAiExplain] = useState(false);
  const [aiExplainData, setAiExplainData] = useState<WordAiExplanation | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [showWordDetailModal, setShowWordDetailModal] = useState(false);
  const [autoNextCountdown, setAutoNextCountdown] = useState<number | null>(null);
  const [lastEarnedPt, setLastEarnedPt] = useState<number>(0);
  const [isLastGodSpeed, setIsLastGodSpeed] = useState(false);
  const autoNextTimerRef = useRef<number | null>(null);
  const typingInputRef = useRef<HTMLInputElement>(null);

  const currentWord = activeSession ? activeSession.questions[activeSession.currentIndex] : null;

  const isCorrect = isSpellMode ? spellSession?.isCorrect : session?.isCorrect;
  const isAnswered = isSpellMode ? Boolean(spellSession?.userAnswer) : Boolean(session?.selectedChoice);
  const hasSynonyms = Boolean(currentWord?.synonyms && currentWord.synonyms.length > 0);

  // タイマー（一時停止中・終了確認モーダル中・解答後は停止）
  useEffect(() => {
    if (!activeSession || activeSession.finished || isPaused || showQuitModal || isAnswered) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 0.1) {
          clearInterval(timer);
          setIsTimedOut(true);
          return 0;
        }
        return Math.max(0, parseFloat((prev - 0.1).toFixed(1)));
      });
    }, 100);
    return () => clearInterval(timer);
  }, [activeSession, activeSession?.currentIndex, isPaused, showQuitModal, isAnswered]);

  // タイムアウト時に自動で不正解処理
  useEffect(() => {
    if (!isTimedOut || isAnswered || !activeSession || activeSession.finished) return;
    if (isSpellMode) {
      answerSpellQuestion("");
    } else {
      answerQuestion("__TIMEOUT__");
    }
  }, [isTimedOut, isAnswered, activeSession, isSpellMode, answerQuestion, answerSpellQuestion]);

  // 問題切替時のリセット
  useEffect(() => {
    if (autoNextTimerRef.current) {
      clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
    setAutoNextCountdown(null);
    setTimeLeft(timeLimit);
    setIsTimedOut(false);
    setTypingInput("");
    setShowAiExplain(false);
    setAiError(null);
    setLoadingAi(false);
    setShowWordDetailModal(false);
    setLastEarnedPt(0);
    setIsLastGodSpeed(false);
    if (currentWord) {
      const cache = loadWordAiCache();
      setAiExplainData(cache[String(currentWord.no)] || null);
    } else {
      setAiExplainData(null);
    }
    if (isSpellMode && !isAnswered) {
      setTimeout(() => typingInputRef.current?.focus(), 50);
    }
  }, [activeSession?.currentIndex, isSpellMode, timeLimit, currentWord?.no]);

  // 正解時の自動送りカウントダウン（3.5秒）
  useEffect(() => {
    if (isAnswered && isCorrect && !activeSession?.finished && !isPaused && !showQuitModal) {
      setAutoNextCountdown(3.5);
      autoNextTimerRef.current = setTimeout(() => {
        setAutoNextCountdown(null);
        if (isSpellMode) nextSpellQuestion();
        else nextQuestion();
      }, 3500);

      return () => {
        if (autoNextTimerRef.current) {
          clearTimeout(autoNextTimerRef.current);
          autoNextTimerRef.current = null;
        }
      };
    } else {
      if (autoNextTimerRef.current) {
        clearTimeout(autoNextTimerRef.current);
        autoNextTimerRef.current = null;
      }
      setAutoNextCountdown(null);
    }
  }, [isAnswered, isCorrect, activeSession?.finished, isPaused, showQuitModal, isSpellMode, nextQuestion, nextSpellQuestion]);

  // キーボード操作（4択: 1〜4キー / 解答後: Enterで次へ）
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!activeSession || activeSession.finished || isPaused || showQuitModal) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (isAnswered && e.key === "Enter") {
        e.preventDefault();
        if (isSpellMode) nextSpellQuestion();
        else nextQuestion();
        return;
      }

      if (!isSpellMode && !isAnswered && session?.choices) {
        const idx = ["1", "2", "3", "4"].indexOf(e.key);
        if (idx !== -1 && session.choices[idx]) {
          e.preventDefault();
          answerQuestion(session.choices[idx]);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeSession, isPaused, showQuitModal, isAnswered, isSpellMode, session, answerQuestion, nextQuestion, nextSpellQuestion]);

  if (!activeSession || !currentWord) return null;

  const isBookmarked = !!wordStats[String(currentWord.no)]?.bookmarked;
  const totalQuestions = activeSession.questions.length;
  const currentNum = activeSession.currentIndex + 1;
  const combo = activeSession.combo;

  const playSpeech = () => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(currentWord.word);
    utterance.lang = "en-US";
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  };

  const togglePause = () => setIsPaused((prev) => !prev);

  const forceQuit = (target: "config" | "home") => {
    setShowQuitModal(false);
    setIsPaused(false);
    if (isSpellMode) exitSpellQuiz();
    else exitQuiz();
    if (target === "config") onBackToConfig?.();
    else onBackToHome?.();
  };

  const openQuitModal = () => setShowQuitModal(true);
  const closeQuitModal = () => setShowQuitModal(false);

  const handleNextQuestion = () => {
    if (autoNextTimerRef.current) {
      clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
    setAutoNextCountdown(null);
    if (isSpellMode) nextSpellQuestion();
    else nextQuestion();
  };

  const cancelAutoNext = () => {
    if (autoNextTimerRef.current) {
      clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
    setAutoNextCountdown(null);
  };

  const handleTypingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isAnswered) {
      handleNextQuestion();
      return;
    }
    if (!typingInput.trim()) return;
    answerSpellQuestion(typingInput);
  };

  const triggerQuizAiExplanation = async (forceRefresh = false) => {
    cancelAutoNext();
    setShowAiExplain(true);
    if (!currentWord) return;

    if (!forceRefresh && aiExplainData) {
      return;
    }

    setLoadingAi(true);
    setAiError(null);
    try {
      const data = await fetchWordAiExplanationJson(currentWord.word, currentWord.meaning, currentWord.pos || "");
      setAiExplainData(data);
      saveWordAiCache(currentWord.no, data);
      saveWordAiCacheToCloud(String(currentWord.no), {
        word: currentWord.word,
        ...data,
      }).catch(() => {});
    } catch (e: unknown) {
      setAiError(e instanceof Error ? e.message : "AI解説の取得に失敗しました。");
    } finally {
      setLoadingAi(false);
    }
  };

  const handleSelectChoice = (choice: string) => {
    if (isAnswered || !currentWord) return;
    const elapsedSec = Math.max(0, timeLimit - timeLeft);
    const { multiplier } = getDifficultyMeta(savedQuizConfig.difficulty);
    const correct = choice === currentWord.meaning;
    if (correct) {
      const nextCombo = (session?.combo || 0) + 1;
      setLastEarnedPt(Math.round((10 + Math.min(nextCombo, 10)) * multiplier));
      setIsLastGodSpeed(elapsedSec <= 2.0);
    } else {
      setLastEarnedPt(0);
      setIsLastGodSpeed(false);
    }
    answerQuestion(choice);
  };

  const timePercent = Math.max(0, Math.min(100, (timeLeft / timeLimit) * 100));
  const timerBarColor = timeLeft <= 3 ? "from-rose-600 via-rose-500 to-rose-400" : timeLeft <= 5 ? "from-amber-500 via-amber-400 to-yellow-300" : "from-indigo-500 via-purple-400 to-indigo-300";

  let modeBadgeLabel = "通常モード";
  if (savedQuizConfig.order === "cover_all") modeBadgeLabel = "網羅モード (1周目)";
  else if (savedQuizConfig.order === "weak") modeBadgeLabel = "苦手特訓";
  else if (savedQuizConfig.order === "bookmarked") modeBadgeLabel = "ブックマーク";
  else if (savedQuizConfig.order === "review") modeBadgeLabel = "復習モード";

  // 網羅進捗（cover_all の場合）
  const isCoverAll = activeSession.order === "cover_all";
  const rangeKey = `${activeSession.rangeStart}-${activeSession.rangeEnd}`;
  const coveredCount = (coveredMap[rangeKey] || []).length;
  const totalRangeCount = Math.max(0, activeSession.rangeEnd - activeSession.rangeStart + 1);

  return (
    <section id="quiz-screen" className="relative">
      {/* 一時停止オーバーレイ */}
      <div id="pause-overlay" style={{ display: isPaused ? "flex" : "none" }} className="fixed inset-0 z-40 bg-[#0b0e17]/95 backdrop-blur-md flex-col items-center justify-center p-6">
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
              onClick={togglePause}
              className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer"
            >
              <i className="fa-solid fa-play text-xs"></i>
              <span>クイズを再開する</span>
            </button>
            <button
              type="button"
              onClick={() => forceQuit("config")}
              className="w-full py-3 rounded-2xl bg-[#1e2436] hover:bg-[#272f45] text-slate-200 font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <i className="fa-solid fa-sliders text-slate-400"></i>
              <span>出題設定に戻る</span>
            </button>
            <button
              type="button"
              onClick={() => forceQuit("home")}
              className="w-full py-3 rounded-2xl bg-[#1e2436] hover:bg-[#272f45] text-slate-200 font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <i className="fa-solid fa-house text-slate-400"></i>
              <span>ホームに戻る</span>
            </button>
          </div>
        </div>
      </div>

      {/* 終了確認モーダル（legacy #quit-modal 再現） */}
      {showQuitModal && (
        <div id="quit-modal" className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-xs bg-[#121622] rounded-3xl p-5 border border-slate-800 text-center space-y-3 shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-400 flex items-center justify-center mx-auto text-lg">
              <i className="fa-solid fa-door-open"></i>
            </div>
            <h3 className="font-black text-base text-white">クイズを終了しますか？</h3>
            <p className="text-xs font-bold text-slate-400">ここまでの獲得ポイントと履歴は保存されています。</p>
            <div className="space-y-2 pt-1">
              <button type="button" onClick={closeQuitModal} className="w-full py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs cursor-pointer">
                ▶ クイズを続ける
              </button>
              <button type="button" onClick={() => forceQuit("config")} className="w-full py-2.5 rounded-2xl bg-[#1e2436] hover:bg-[#272f45] text-slate-200 font-bold text-xs cursor-pointer">
                出題設定に戻る
              </button>
              <button type="button" onClick={() => forceQuit("home")} className="w-full py-2.5 rounded-2xl bg-[#1e2436] hover:bg-[#272f45] text-rose-400 font-bold text-xs cursor-pointer">
                ホームに戻る
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col md:flex-row gap-4 items-stretch">
        <div className="flex-1 min-w-0 space-y-3.5 relative">
          {/* 上部バー */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={togglePause}
              className="py-1.5 px-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-[#1a1f2e] text-xs font-extrabold text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer shrink-0"
            >
              <i className="fa-solid fa-pause text-[10px]"></i>
              <span>中断</span>
            </button>

            <div className="flex items-center justify-center gap-1.5 flex-wrap">
              <span id="quiz-mode-badge" className="px-3 py-0.5 rounded-full bg-indigo-950/90 border border-indigo-500/30 text-indigo-400 text-[10px] font-black">
                {modeBadgeLabel}
              </span>
              {isCoverAll && (
                <span id="quiz-coverage-live-badge" className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[10px] font-black whitespace-nowrap">
                  網羅 {coveredCount}/{totalRangeCount}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={openQuitModal}
              className="py-1.5 px-2.5 rounded-xl hover:bg-rose-950/40 text-xs font-extrabold text-slate-400 hover:text-rose-400 flex items-center gap-1 cursor-pointer shrink-0"
            >
              <i className="fa-solid fa-xmark text-xs"></i>
              <span>終了</span>
            </button>
          </div>

          {/* 進捗・タイマー・SCORE */}
          <div className="flex items-center justify-between text-xs sm:text-sm font-black">
            <div className="flex items-center gap-2">
              <span id="progress-text" className="text-slate-400">
                Q {currentNum} / {totalQuestions}
              </span>
              <span id="combo-badge" className={`${combo > 0 ? "" : "hidden "}px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 text-[10px]`}>
                🔥<span id="combo-count">{combo}</span>
              </span>
            </div>
            <span className="text-purple-400 flex items-center gap-1">
              <i className="fa-solid fa-clock text-[11px]"></i>
              <strong id="timer-sec">{Math.ceil(timeLeft)}</strong> s
            </span>
            <span id="score-text" className="text-indigo-400">
              SCORE: {totalScore}
            </span>
          </div>

          {/* タイムバー */}
          <div className="relative w-full h-2.5 bg-slate-200 dark:bg-[#23293d] rounded-full overflow-hidden">
            <div id="timer-bar" className={`h-full bg-linear-to-r ${timerBarColor} transition-[width] duration-100 ease-linear`} style={{ width: `${timePercent}%` }}></div>
            <div id="timer-marker-5s" className="absolute top-0 bottom-0 w-0.5 bg-amber-400 z-20" style={{ left: "50%" }}></div>
            <div id="timer-marker-3s" className="absolute top-0 bottom-0 w-0.5 bg-rose-500 z-20" style={{ left: "70%" }}></div>
            <div id="timer-marker-2s" className="hidden"></div>
          </div>

          {/* 単語カード */}
          <div className="relative p-6 sm:p-8 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 text-center space-y-4">
            <div className="flex items-center justify-center gap-2.5">
              <span id="word-no" className="text-xs sm:text-sm font-black text-indigo-400">
                No. {currentWord.no}
              </span>
              <button
                type="button"
                id="quiz-bookmark-btn"
                onClick={() => toggleBookmark(currentWord.no)}
                className="text-slate-400 hover:text-amber-400 transition cursor-pointer"
                title="My単語帳に登録"
              >
                <i id="quiz-bookmark-icon" className={`${isBookmarked ? "fa-solid text-amber-400" : "fa-regular"} fa-star text-sm`}></i>
              </button>
              <span id="word-pos" className="px-2.5 py-0.5 rounded-full bg-purple-950/90 border border-purple-500/30 text-purple-300 text-[10px] font-black">
                {currentWord.pos || "動詞"}
              </span>
            </div>

            <div className="flex items-center justify-center gap-3">
              <h2 id="word-text" className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight wrap-break-word">
                {isSpellMode ? currentWord.meaning : currentWord.word}
              </h2>
              <button
                type="button"
                onClick={playSpeech}
                className="w-10 h-10 rounded-full bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-400 flex items-center justify-center shrink-0 transition cursor-pointer"
              >
                <i className="fa-solid fa-volume-high text-sm"></i>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                id="prev-btn"
                disabled
                className="py-2.5 sm:py-3 rounded-xl bg-slate-200/80 dark:bg-[#23293d] hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-black text-xs sm:text-sm flex items-center justify-center gap-1 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
              >
                <i className="fa-solid fa-chevron-left text-[10px]"></i>
                <span>前へ</span>
              </button>
              <button
                type="button"
                id="next-btn"
                onClick={handleNextQuestion}
                disabled={!isAnswered}
                className="py-2.5 sm:py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
              >
                <span>次へ</span>
                <i className="fa-solid fa-chevron-right text-[10px]"></i>
              </button>
            </div>

            <div className="flex items-center justify-center gap-2 pt-0.5">
              <span id="word-kana" className="text-xs font-bold text-slate-400">
                {showKana ? `[ ${currentWord.kana} ]` : "[ カタカナ非表示 ]"}
              </span>
              <button
                type="button"
                id="quiz-kana-toggle-btn"
                onClick={toggleShowKana}
                className="px-2 py-0.5 rounded-md bg-slate-200 dark:bg-[#23293d] text-[10px] font-bold text-slate-400 hover:text-white cursor-pointer"
              >
                <i className={`fa-solid ${showKana ? "fa-eye" : "fa-eye-slash"} mr-0.5`}></i>
                {showKana ? "読みON" : "読みOFF"}
              </button>
            </div>

            <p id="typing-hint" className={`${isSpellMode ? "" : "hidden "}text-xs font-extrabold text-indigo-400`}>
              {isSpellMode && `${currentWord.word.slice(0, 1)}${" _".repeat(Math.max(0, currentWord.word.length - 1))} (${currentWord.word.length}文字)`}
            </p>
          </div>

          {/* 4択選択肢 */}
          <div id="options-container" className={`${isSpellMode ? "hidden " : ""}space-y-2.5`}>
            {!isSpellMode &&
              session?.choices.map((choice) => {
                let choiceStyle =
                  "bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 hover:border-indigo-500 hover:bg-indigo-50/50 dark:hover:bg-[#22283a]";

                if (isAnswered) {
                  if (choice === currentWord.meaning) {
                    choiceStyle = "bg-emerald-50 dark:bg-emerald-950/80 border-2 border-emerald-500 text-emerald-800 dark:text-emerald-200 font-black";
                  } else if (choice === session.selectedChoice) {
                    choiceStyle = "bg-rose-50 dark:bg-rose-950/80 border-2 border-rose-500 text-rose-800 dark:text-rose-200 font-black";
                  } else {
                    choiceStyle = "bg-slate-100/70 dark:bg-slate-900/40 border border-slate-200/70 dark:border-slate-800/50 text-slate-400 dark:text-slate-500";
                  }
                }

                return (
                  <button
                    key={choice}
                    type="button"
                    disabled={isAnswered}
                    onClick={() => handleSelectChoice(choice)}
                    className={`w-full text-left px-5 py-4 rounded-2xl text-sm sm:text-base font-bold transition cursor-pointer disabled:cursor-default flex items-center justify-between gap-3 ${choiceStyle}`}
                  >
                    <span>{choice}</span>
                    {!isAnswered && <i className="fa-regular fa-circle text-slate-500 text-lg shrink-0"></i>}
                    {isAnswered && choice === currentWord.meaning && <i className="fa-solid fa-circle-check text-emerald-500 text-lg shrink-0"></i>}
                    {isAnswered && choice === session.selectedChoice && choice !== currentWord.meaning && <i className="fa-solid fa-circle-xmark text-rose-500 text-lg shrink-0"></i>}
                  </button>
                );
              })}
          </div>

          {/* スペル打ち込みフォーム */}
          <form id="typing-container" onSubmit={handleTypingSubmit} className={`${isSpellMode ? "" : "hidden "}space-y-2.5`}>
            <input
              ref={typingInputRef}
              type="text"
              id="typing-input"
              value={typingInput}
              onChange={(e) => setTypingInput(e.target.value)}
              disabled={isAnswered}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck="false"
              placeholder="英単語スペルを入力..."
              className="w-full px-4 py-3.5 rounded-2xl bg-white dark:bg-[#181d2c] border-2 border-indigo-500/60 focus:border-indigo-500 outline-none font-black text-center text-lg"
            />
            <button
              type="submit"
              disabled={!isAnswered && !typingInput.trim()}
              className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm cursor-pointer disabled:opacity-50"
            >
              {isAnswered ? "次の問題へ (Enter)" : "解答を確定する (Enter)"}
            </button>
          </form>

          {/* 正誤フィードバック ＋ AI解説トリガー */}
          <div
            id="feedback-box"
            className={`${isAnswered ? "flex " : "hidden "}p-3.5 rounded-2xl text-xs sm:text-sm font-black items-center justify-between gap-2 ${
              isCorrect
                ? "bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-500/50 text-emerald-700 dark:text-emerald-300"
                : "bg-rose-50 dark:bg-rose-950/70 border border-rose-500/50 text-rose-700 dark:text-rose-300"
            }`}
          >
            <span id="feedback-text" className="min-w-0 wrap-break-word flex items-center gap-1.5">
              {isCorrect ? (
                <>
                  <i className="fa-solid fa-circle-check"></i>
                  <span>
                    正解！ {lastEarnedPt > 0 ? `+${lastEarnedPt} pt` : ""}
                    {isLastGodSpeed ? " ⚡神速!" : ""}
                  </span>
                </>
              ) : isTimedOut ? (
                <>
                  <i className="fa-solid fa-circle-xmark"></i>
                  <span>
                    時間切れ… 正解: <span className="underline">{isSpellMode ? currentWord.word : currentWord.meaning}</span>
                  </span>
                </>
              ) : (
                <>
                  <i className="fa-solid fa-circle-xmark"></i>
                  <span>
                    不正解… 正解: <span className="underline">{isSpellMode ? currentWord.word : currentWord.meaning}</span>
                  </span>
                </>
              )}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                id="quiz-ai-explain-btn"
                onClick={() => triggerQuizAiExplanation(false)}
                className="px-2.5 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black flex items-center gap-1 shadow-sm transition cursor-pointer"
              >
                <i className="fa-solid fa-wand-magic-sparkles text-[9px]"></i>
                <span>AI解説</span>
              </button>
              {autoNextCountdown !== null && (
                <button
                  type="button"
                  id="auto-next-countdown"
                  onClick={cancelAutoNext}
                  className="text-[10px] px-2 py-0.5 rounded-full bg-black/25 hover:bg-black/40 text-slate-200 cursor-pointer flex items-center gap-1 transition"
                  title="クリックで自動送りをキャンセル"
                >
                  <span id="auto-next-sec">{autoNextCountdown}</span>秒後に自動送り
                  <i className="fa-solid fa-xmark text-[9px] text-slate-400"></i>
                </button>
              )}
            </div>
          </div>

          {/* スマホ用 AI解説表示エリア */}
          <div
            id="quiz-ai-mobile-box"
            className={`${showAiExplain ? "block " : "hidden "}md:hidden rounded-2xl bg-linear-to-br from-[#161b2e] to-[#121622] border border-indigo-500/40 p-3 text-left space-y-2`}
          >
            {showAiExplain && (
              <div>
                <div className="flex items-center justify-between pb-1 mb-1 border-b border-indigo-500/20">
                  <span className="text-[11px] font-black text-indigo-400 flex items-center gap-1">
                    <i className="fa-solid fa-wand-magic-sparkles"></i> AI解説
                  </span>
                  <button type="button" onClick={() => triggerQuizAiExplanation(true)} className="text-[10px] text-indigo-300 hover:text-white font-bold flex items-center gap-1 cursor-pointer">
                    <i className="fa-solid fa-rotate-right text-[9px]"></i>
                    <span>再生成</span>
                  </button>
                </div>
                {loadingAi ? (
                  <div className="py-3 text-center text-xs text-indigo-300 font-bold animate-pulse">Geminiが例文と語源を生成中...</div>
                ) : aiError ? (
                  <div className="p-2 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs font-bold text-rose-300">{aiError}</div>
                ) : aiExplainData ? (
                  <div className="space-y-1.5 text-[11px] text-slate-300">
                    {aiExplainData.examples?.[0] && (
                      <div className="space-y-0.5">
                        <p className="font-bold text-white">{aiExplainData.examples[0].en}</p>
                        <p className="text-slate-400">{aiExplainData.examples[0].ja}</p>
                      </div>
                    )}
                    {aiExplainData.etymology && (
                      <p className="pt-1 border-t border-slate-800/80">
                        <span className="text-amber-400 font-black mr-1">語源:</span>
                        {aiExplainData.etymology}
                      </p>
                    )}
                    {aiExplainData.nuance && (
                      <p>
                        <span className="text-emerald-400 font-black mr-1">ニュアンス:</span>
                        {aiExplainData.nuance}
                      </p>
                    )}
                  </div>
                ) : null}
              </div>
            )}
          </div>

          {/* スマホ用 類義語アコーディオン（解答確定後・類義語があるときのみ表示） */}
          {isAnswered && hasSynonyms && (
            <details id="synonyms-container" className="md:hidden rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 p-3">
              <summary className="text-xs font-black text-indigo-400 cursor-pointer select-none flex items-center justify-between">
                <span>
                  <i className="fa-solid fa-diagram-project mr-1.5"></i>類義語・関連語＆辞書リンク
                </span>
                <span className="text-[10px] text-slate-400">タップで開閉</span>
              </summary>
              <div id="synonyms-list" className="mt-2 flex flex-wrap gap-1.5">
                {currentWord.synonyms?.map((syn) => (
                  <span key={syn} className="px-2 py-0.5 rounded-md bg-slate-200 dark:bg-[#23293d] text-[10px] font-bold text-slate-600 dark:text-slate-300">
                    {syn}
                  </span>
                ))}
              </div>
            </details>
          )}
        </div>

        {/* PCワイド用 類義語・関連ニュアンスパネル（回答後のみ表示・幅340pxは常時確保） */}
        <div className="hidden md:block w-[340px] shrink-0">
          {isAnswered && (
            <QuizSidePanel
              currentWord={currentWord}
              aiData={aiExplainData}
              loadingAi={loadingAi}
              onTriggerAi={() => triggerQuizAiExplanation(false)}
              onRegenerateAi={() => triggerQuizAiExplanation(true)}
              onPause={() => setIsPaused(true)}
            />
          )}
        </div>
      </div>

      {showWordDetailModal && <WordDetailModal word={currentWord} isOpen={showWordDetailModal} onClose={() => setShowWordDetailModal(false)} initialShowAi={true} />}
    </section>
  );
}
