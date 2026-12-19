import { useEffect, useRef, useState } from "react";
import { useAppStore } from "../store/useAppStore";

interface SpellQuizViewProps {
  onRestart: () => void;
}

export function SpellQuizView({ onRestart }: SpellQuizViewProps) {
  const {
    spellSession,
    showKana,
    wordStats,
    answerSpellQuestion,
    nextSpellQuestion,
    exitSpellQuiz,
    toggleBookmark,
    toggleShowKana,
  } = useAppStore();

  const [inputValue, setInputValue] = useState("");
  const [showHint, setShowHint] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // 問題が切り替わったら入力欄をクリアしてフォーカス
  useEffect(() => {
    setInputValue("");
    if (spellSession && !spellSession.finished && spellSession.userAnswer === null) {
      inputRef.current?.focus();
    }
  }, [spellSession?.currentIndex, spellSession?.finished]);

  if (!spellSession) return null;

  // ===== 完了画面 =====
  if (spellSession.finished) {
    const rate = Math.round((spellSession.correctCount / spellSession.questions.length) * 100);
    return (
      <div className="min-h-screen bg-slate-100 dark:bg-[#090b10] text-slate-800 dark:text-slate-100 flex items-center justify-center p-4 transition-colors duration-200">
        <div className="w-full max-w-md bg-white dark:bg-[#121622] border border-slate-200 dark:border-slate-800/90 rounded-3xl shadow-2xl p-6 sm:p-7 text-center space-y-6 screen-animate">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-indigo-500/15 text-indigo-500 text-2xl mx-auto">
            ⌨️
          </div>
          <div className="space-y-1">
            <h2 className="text-2xl font-black text-slate-900 dark:text-white">スペル入力完了！</h2>
            <p className="text-sm font-bold text-slate-500 dark:text-slate-400">お疲れさまでした</p>
          </div>
          <div className="py-4 px-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-1">
            <div className="text-4xl sm:text-5xl font-black tabular-nums text-indigo-600 dark:text-indigo-400">
              {spellSession.correctCount}{" "}
              <span className="text-xl text-slate-400">/ {spellSession.questions.length}</span>
            </div>
            <p className="text-sm font-bold text-slate-500 dark:text-slate-400">正答率: {rate}%</p>
          </div>

          {spellSession.mistakes.length > 0 && (
            <div className="text-left space-y-2">
              <div className="text-xs font-extrabold text-rose-500 dark:text-rose-400 px-1">
                間違えた単語（{spellSession.mistakes.length}語）
              </div>
              <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                {spellSession.mistakes.map((w) => (
                  <div
                    key={w.no}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900/50 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-black text-slate-900 dark:text-white">{w.word}</span>
                      <span className="ml-2 text-slate-500 dark:text-slate-400 font-bold truncate">
                        {w.meaning}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-slate-400 shrink-0">No.{w.no}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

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
              onClick={exitSpellQuiz}
              className="flex-1 py-3 px-4 rounded-2xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-extrabold transition cursor-pointer"
            >
              ホームへ
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===== 出題画面 =====
  const current = spellSession.questions[spellSession.currentIndex];
  const answered = spellSession.userAnswer !== null;
  const isBookmarked = !!wordStats[String(current.no)]?.bookmarked;
  const hintText = `${current.word.slice(0, 1)}${" _".repeat(Math.max(0, current.word.length - 1))} (${current.word.length}文字)`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (answered) {
      nextSpellQuestion();
      return;
    }
    if (!inputValue.trim()) return;
    answerSpellQuestion(inputValue);
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-[#090b10] text-slate-800 dark:text-slate-100 flex flex-col items-center justify-center p-4 transition-colors duration-200">
      <div className="w-full max-w-lg space-y-4 screen-animate">
        {/* ヘッダーバー */}
        <div className="flex items-center justify-between text-sm font-bold text-slate-500 dark:text-slate-400 px-1">
          <button
            type="button"
            onClick={exitSpellQuiz}
            className="px-2.5 py-1 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-200 transition cursor-pointer"
          >
            ← やめる
          </button>
          <span className="tabular-nums">
            {spellSession.currentIndex + 1} / {spellSession.questions.length}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-black">
            🔥 {spellSession.combo} コンボ
          </span>
        </div>

        {/* 問題カード */}
        <div className="bg-white dark:bg-[#121622] border border-slate-200 dark:border-slate-800/90 rounded-3xl shadow-2xl p-6 text-center space-y-3 relative">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={toggleShowKana}
              className={`text-xs font-bold px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                showKana
                  ? "bg-indigo-500/15 border-indigo-500/40 text-indigo-600 dark:text-indigo-300"
                  : "bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400"
              }`}
              title="かな表示切替"
            >
              {showKana ? "読みON" : "読みOFF"}
            </button>
            <div className="text-xs text-indigo-600 dark:text-indigo-400 font-extrabold">
              No.{current.no} ・ {current.pos}
            </div>
            <button
              type="button"
              onClick={() => toggleBookmark(current.no)}
              className={`text-lg leading-none px-2 py-1 rounded-lg transition cursor-pointer ${
                isBookmarked ? "text-amber-400" : "text-slate-400 dark:text-slate-500 hover:text-amber-400"
              }`}
              title="ブックマーク切替"
            >
              {isBookmarked ? "★" : "☆"}
            </button>
          </div>

          <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white pt-1 leading-snug">
            {current.meaning}
          </div>

          {showKana && <div className="text-sm font-bold text-slate-400">{current.kana}</div>}

          {/* ヒント表示トグル */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowHint((prev) => !prev)}
              className="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-400 transition cursor-pointer"
            >
              {showHint ? "💡 ヒントを隠す" : "💡 ヒントを見る"}
            </button>
            {showHint && (
              <div className="mt-2 text-sm font-mono font-black tracking-wider text-indigo-600 dark:text-indigo-400">
                {hintText}
              </div>
            )}
          </div>
        </div>

        {/* 入力フォーム */}
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            disabled={answered}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="英単語スペルを入力..."
            className="w-full px-4 py-3.5 rounded-2xl bg-white dark:bg-[#121622] border-2 border-indigo-500/50 focus:border-indigo-500 outline-none font-black text-center text-lg text-slate-900 dark:text-white disabled:opacity-70 transition"
          />

          {!answered ? (
            <button
              type="submit"
              disabled={!inputValue.trim()}
              className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed text-white font-extrabold shadow-lg shadow-indigo-500/25 transition cursor-pointer"
            >
              回答する
            </button>
          ) : (
            <div className="space-y-3 pt-1">
              <div
                className={`p-4 rounded-2xl border text-center space-y-1.5 ${
                  spellSession.isCorrect
                    ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500/60 text-emerald-700 dark:text-emerald-300"
                    : "bg-rose-50 dark:bg-rose-950/60 border-rose-500/60 text-rose-700 dark:text-rose-300"
                }`}
              >
                <div className="font-black text-lg">
                  {spellSession.isCorrect ? "正解！" : "不正解…"}
                </div>
                <div className="text-xl font-black tracking-wide text-slate-900 dark:text-white">
                  {current.word}
                </div>
                {current.synonyms.length > 0 && (
                  <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    類義語: {current.synonyms.join(", ")}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={nextSpellQuestion}
                className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 active:scale-[0.98] text-white font-extrabold shadow-lg shadow-indigo-500/25 transition cursor-pointer"
              >
                {spellSession.currentIndex + 1 >= spellSession.questions.length ? "結果を見る" : "次の問題 →"}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
