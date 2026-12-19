import { useState, useEffect, useRef, useCallback } from "react";
import { WORDS } from "../data/words";
import { useAppStore, buildChoices } from "../store/useAppStore";
import type { Word } from "../types/schemas";

interface ScoreAttackModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ScoreAttackModal({ isOpen, onClose }: ScoreAttackModalProps) {
  const { saPersonalBest, updateSaPersonalBest } = useAppStore();

  const [phase, setPhase] = useState<"intro" | "playing" | "result">("intro");
  const [timeLeft, setTimeLeft] = useState(60);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [totalAnswered, setTotalAnswered] = useState(0);
  const [isNewRecord, setIsNewRecord] = useState(false);

  const [currentWord, setCurrentWord] = useState<Word | null>(null);
  const [choices, setChoices] = useState<string[]>([]);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [lastAnswerCorrect, setLastAnswerCorrect] = useState<boolean | null>(null);

  const timerRef = useRef<number | null>(null);
  const wordPoolRef = useRef<Word[]>([]);
  if (wordPoolRef.current.length === 0) {
    wordPoolRef.current = WORDS.filter((w) => w.no >= 1 && w.no <= 1900);
    if (wordPoolRef.current.length === 0) {
      wordPoolRef.current = WORDS;
    }
  }

  const nextQuestion = useCallback(() => {
    const pool = wordPoolRef.current;
    const randomWord = pool[Math.floor(Math.random() * pool.length)];
    setCurrentWord(randomWord);
    setChoices(buildChoices(randomWord));
    setSelectedChoice(null);
    setLastAnswerCorrect(null);
  }, []);

  const finishGame = useCallback(
    (finalScore: number) => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      const prevBest = saPersonalBest || 0;
      const newRec = finalScore > prevBest;
      if (newRec) {
        setIsNewRecord(true);
        updateSaPersonalBest(finalScore);
      } else {
        setIsNewRecord(false);
      }
      setPhase("result");
    },
    [saPersonalBest, updateSaPersonalBest],
  );

  const startGame = useCallback(() => {
    setTimeLeft(60);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setCorrectCount(0);
    setTotalAnswered(0);
    setIsNewRecord(false);
    setPhase("playing");
    nextQuestion();
  }, [nextQuestion]);

  useEffect(() => {
    if (phase === "playing") {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => (prev <= 1 ? 0 : prev - 1));
      }, 1000);
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [phase]);

  useEffect(() => {
    if (phase === "playing" && timeLeft === 0) {
      finishGame(score);
    }
  }, [timeLeft, phase, score, maxCombo, correctCount, finishGame]);

  useEffect(() => {
    if (!isOpen) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setPhase("intro");
    }
  }, [isOpen]);

  const handleAnswer = (choice: string) => {
    if (phase !== "playing" || !currentWord) return;
    const isCorrect = choice === currentWord.meaning;
    setSelectedChoice(choice);
    setLastAnswerCorrect(isCorrect);
    setTotalAnswered((prev) => prev + 1);

    if (isCorrect) {
      const nextCombo = combo + 1;
      const gained = 10 + Math.min(nextCombo, 10);
      setCombo(nextCombo);
      setMaxCombo((prev) => Math.max(prev, nextCombo));
      setScore((prev) => prev + gained);
      setCorrectCount((prev) => prev + 1);
    } else {
      setCombo(0);
    }

    setTimeout(() => {
      nextQuestion();
    }, 70);
  };

  const handleAbort = () => {
    finishGame(score);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm">
      <div className="w-full max-w-md bg-white dark:bg-[#121622] rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-2xl relative overflow-hidden flex flex-col max-h-[92vh]">
        {phase === "intro" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-500 dark:text-amber-400 text-xs font-black tracking-wide">
                <i className="fa-solid fa-stopwatch mr-1.5"></i>60 SECONDS OFFICIAL
              </span>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center transition cursor-pointer"
              >
                <i className="fa-solid fa-xmark text-sm"></i>
              </button>
            </div>

            <div className="text-center space-y-1 pt-1">
              <div className="w-14 h-14 rounded-2xl bg-linear-to-tr from-amber-500 to-rose-500 text-white flex items-center justify-center mx-auto text-2xl shadow-lg shadow-orange-500/30">
                <i className="fa-solid fa-bolt"></i>
              </div>
              <h3 className="font-black text-xl text-slate-900 dark:text-white pt-2">スコアアタック公式戦</h3>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">60秒間で何問正解できるか限界に挑むハイスピードバトル！</p>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div className="font-black text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <i className="fa-solid fa-scroll text-amber-500"></i>
                <span>公式レギュレーション</span>
              </div>
              <ul className="space-y-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                <li className="flex items-center justify-between">
                  <span>⏱ 制限時間</span>
                  <span className="text-slate-900 dark:text-white font-black">60秒（0秒で自動終了）</span>
                </li>
                <li className="flex items-center justify-between">
                  <span>📚 出題範囲</span>
                  <span className="text-slate-900 dark:text-white font-black">全単語（No.1〜1900）</span>
                </li>
                <li className="flex items-center justify-between">
                  <span>🎯 得点計算</span>
                  <span className="text-indigo-600 dark:text-indigo-400 font-black">+10pt ＋ コンボボーナス（最大+10pt）</span>
                </li>
                <li className="flex items-center justify-between">
                  <span>⚡ 不正解</span>
                  <span className="text-rose-500 font-black">減点なし・即次の問題へ（コンボ0リセット）</span>
                </li>
              </ul>
            </div>

            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <i className="fa-solid fa-trophy text-amber-500 text-base"></i>
                <span className="text-xs font-black text-amber-800 dark:text-amber-300">現在の自己ベスト</span>
              </div>
              <div className="text-base sm:text-lg font-black text-amber-600 dark:text-amber-400 tabular-nums">
                {(saPersonalBest || 0).toLocaleString()} <span className="text-xs">pt</span>
              </div>
            </div>

            <button
              type="button"
              onClick={startGame}
              className="w-full py-3.5 rounded-2xl bg-linear-to-r from-amber-500 via-orange-500 to-rose-500 hover:brightness-110 text-white font-black text-base shadow-lg shadow-orange-500/30 flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
            >
              <i className="fa-solid fa-play text-sm"></i>
              <span>60秒スタート！</span>
            </button>
          </div>
        )}
        {/* ================= 2. プレイ中画面 (playing) ================= */}
        {phase === "playing" && (
          <div className="space-y-3.5 flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col">
                <span className="text-[10px] font-black text-slate-400 uppercase">SCORE</span>
                <span className="text-xl font-black text-amber-500 tabular-nums leading-none">
                  {score.toLocaleString()} <span className="text-[10px]">pt</span>
                </span>
              </div>

              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800">
                <i className={`fa-solid fa-stopwatch text-xs ${timeLeft <= 10 ? "text-rose-500 animate-pulse" : "text-amber-500"}`}></i>
                <span className={`text-base font-black tabular-nums ${timeLeft <= 10 ? "text-rose-500 animate-pulse" : "text-slate-800 dark:text-white"}`}>
                  {timeLeft}
                  <span className="text-[10px] ml-0.5 font-bold">s</span>
                </span>
              </div>

              <div className="flex flex-col items-end">
                <span className="text-[10px] font-black text-slate-400 uppercase">COMBO</span>
                <span className={`text-xl font-black tabular-nums leading-none ${combo > 0 ? "text-indigo-500 dark:text-indigo-400" : "text-slate-400"}`}>
                  {combo} <span className="text-[10px]">連</span>
                </span>
              </div>

              <button
                type="button"
                onClick={handleAbort}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:text-rose-400 text-slate-400 flex items-center justify-center transition cursor-pointer"
                title="途中終了"
              >
                <i className="fa-solid fa-flag-checkered text-xs"></i>
              </button>
            </div>

            <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${timeLeft <= 10 ? "bg-rose-500" : "bg-linear-to-r from-amber-500 to-rose-500"}`}
                style={{ width: `${(timeLeft / 60) * 100}%` }}
              ></div>
            </div>

            {currentWord && (
              <div className="p-4 sm:p-5 rounded-2xl bg-linear-to-b from-slate-50 to-white dark:from-[#181d2c] dark:to-[#121622] border border-slate-200 dark:border-slate-800 text-center shadow-inner space-y-1">
                <div className="text-[10px] font-black text-indigo-500 dark:text-indigo-400">No.{currentWord.no}</div>
                <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-wide">{currentWord.word}</div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 pt-1">
              {choices.map((choice, idx) => {
                const isSelected = selectedChoice === choice;
                const isCorrect = currentWord && choice === currentWord.meaning;
                let btnStyle = "bg-slate-100 dark:bg-[#181d2c] text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-indigo-500";

                if (selectedChoice !== null) {
                  if (isSelected) {
                    btnStyle = lastAnswerCorrect ? "bg-emerald-500 text-white border-emerald-500" : "bg-rose-500 text-white border-rose-500";
                  } else if (isCorrect) {
                    btnStyle = "bg-emerald-500/20 text-emerald-500 border-emerald-500/40";
                  }
                }

                return (
                  <button
                    key={`${choice}-${idx}`}
                    type="button"
                    disabled={selectedChoice !== null}
                    onClick={() => handleAnswer(choice)}
                    className={`w-full py-3 px-3.5 rounded-xl border font-black text-xs sm:text-sm text-left flex items-center justify-between transition-all duration-75 active:scale-[0.99] cursor-pointer ${btnStyle}`}
                  >
                    <span className="truncate">{choice}</span>
                    <span className="text-[10px] opacity-60 ml-1 shrink-0">{idx + 1}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {/* ================= 3. 結果画面 (result) ================= */}
        {phase === "result" && (
          <div className="space-y-4 text-center">
            {isNewRecord && (
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-linear-to-r from-amber-500 to-rose-500 text-white text-xs font-black shadow-md animate-pulse">
                <i className="fa-solid fa-crown text-[11px]"></i> NEW RECORD! 自己ベスト更新！
              </div>
            )}

            <div className="space-y-1">
              <h3 className="font-black text-xl text-slate-900 dark:text-white">タイムアップ！</h3>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">60秒間のスコアアタック結果</p>
            </div>

            <div className="p-4 rounded-2xl bg-linear-to-br from-amber-500/10 via-orange-500/5 to-rose-500/10 dark:from-[#181d2c] dark:to-[#141928] border border-amber-500/30 space-y-1">
              <div className="text-[11px] font-black text-slate-400 uppercase">FINAL SCORE</div>
              <div className="text-3xl sm:text-4xl font-black text-amber-500 tabular-nums">
                {score.toLocaleString()} <span className="text-sm">pt</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] font-bold text-slate-400">正解数</div>
                <div className="text-sm font-black text-emerald-500 dark:text-emerald-400 tabular-nums mt-0.5">
                  {correctCount} <span className="text-[10px] text-slate-400">/ {totalAnswered}</span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] font-bold text-slate-400">最大コンボ</div>
                <div className="text-sm font-black text-indigo-500 dark:text-indigo-400 tabular-nums mt-0.5">
                  {maxCombo} <span className="text-[10px] text-slate-400">連</span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] font-bold text-slate-400">自己ベスト</div>
                <div className="text-sm font-black text-amber-500 tabular-nums mt-0.5">
                  {(saPersonalBest || 0).toLocaleString()} <span className="text-[10px] text-slate-400">pt</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={startGame}
                className="flex-1 py-3.5 rounded-2xl bg-linear-to-r from-amber-500 to-rose-500 hover:brightness-110 text-white font-black text-sm shadow-md transition cursor-pointer"
              >
                <i className="fa-solid fa-rotate-right mr-1.5"></i>もう一度挑戦
              </button>
              <button
                type="button"
                onClick={onClose}
                className="py-3.5 px-5 rounded-2xl bg-slate-100 dark:bg-[#181d2c] hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-black text-sm border border-slate-200 dark:border-slate-800 transition cursor-pointer"
              >
                閉じる
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
