import { useMemo, useState } from "react";
import { WORDS } from "../data/words";
import { useAppStore } from "../store/useAppStore";

interface AnalyticsViewProps {
  onBack: () => void;
  onSelectRange?: (start: number, end: number) => void;
}

type AnalyticsMode = "mastery" | "accuracy" | "quiz_coverage" | "flash_coverage";

interface BlockStat {
  blockIndex: number;
  startNo: number;
  endNo: number;
  totalWords: number;
  masteredCount: number;
  masteryPercent: number;
  totalAttempts: number;
  correctAttempts: number;
  accuracyPercent: number;
  quizCoveredCount: number;
  quizCoveredPercent: number;
  flashCoveredCount: number;
  flashCoveredPercent: number;
}

export function AnalyticsView({ onBack, onSelectRange }: AnalyticsViewProps) {
  const { wordStats, coveredMap, flashCoveredMap } = useAppStore();

  const [mode, setMode] = useState<AnalyticsMode>("mastery");

  // WORDS 実データから100語単位ブロックの集計を行う
  const { blocks, summary } = useMemo(() => {
    const totalWords = WORDS.length;
    const blockSize = 100;
    const blockCount = Math.ceil(totalWords / blockSize);

    const blockStatsList: BlockStat[] = [];

    let overallMastered = 0;
    let overallAttempts = 0;
    let overallCorrect = 0;

    const quizCoveredSet = new Set<number>();
    for (const rangeList of Object.values(coveredMap)) {
      if (Array.isArray(rangeList)) {
        for (const no of rangeList) {
          quizCoveredSet.add(no);
        }
      }
    }

    const flashCoveredSet = new Set<number>();
    for (const rangeList of Object.values(flashCoveredMap)) {
      if (Array.isArray(rangeList)) {
        for (const no of rangeList) {
          flashCoveredSet.add(no);
        }
      }
    }

    for (let b = 0; b < blockCount; b++) {
      const startNo = b * blockSize + 1;
      const endNo = Math.min(totalWords, (b + 1) * blockSize);
      const blockWords = WORDS.filter((w) => w.no >= startNo && w.no <= endNo);
      const bTotal = blockWords.length;

      let bMastered = 0;
      let bCorrect = 0;
      let bAttempts = 0;
      let bQuizCovered = 0;
      let bFlashCovered = 0;

      for (const w of blockWords) {
        const key = String(w.no);
        const stat = wordStats[key];

        if (stat?.mastered) {
          bMastered++;
          overallMastered++;
        }

        if (stat) {
          const cor = stat.correct || 0;
          const wrg = stat.wrong || 0;
          bCorrect += cor;
          bAttempts += cor + wrg;
          overallCorrect += cor;
          overallAttempts += cor + wrg;
        }

        if (quizCoveredSet.has(w.no)) {
          bQuizCovered++;
        }

        if (flashCoveredSet.has(w.no)) {
          bFlashCovered++;
        }
      }

      const masteryPercent = bTotal > 0 ? Math.round((bMastered / bTotal) * 100) : 0;
      const accuracyPercent = bAttempts > 0 ? Math.round((bCorrect / bAttempts) * 100) : 0;
      const quizCoveredPercent = bTotal > 0 ? Math.round((bQuizCovered / bTotal) * 100) : 0;
      const flashCoveredPercent = bTotal > 0 ? Math.round((bFlashCovered / bTotal) * 100) : 0;

      blockStatsList.push({
        blockIndex: b,
        startNo,
        endNo,
        totalWords: bTotal,
        masteredCount: bMastered,
        masteryPercent,
        totalAttempts: bAttempts,
        correctAttempts: bCorrect,
        accuracyPercent,
        quizCoveredCount: bQuizCovered,
        quizCoveredPercent,
        flashCoveredCount: bFlashCovered,
        flashCoveredPercent,
      });
    }

    const overallMasteryPercent = totalWords > 0 ? Math.round((overallMastered / totalWords) * 100) : 0;
    const overallAccuracyPercent = overallAttempts > 0 ? Math.round((overallCorrect / overallAttempts) * 100) : 0;
    const overallQuizCoveredPercent = totalWords > 0 ? Math.round((quizCoveredSet.size / totalWords) * 100) : 0;
    const overallFlashCoveredPercent = totalWords > 0 ? Math.round((flashCoveredSet.size / totalWords) * 100) : 0;

    return {
      blocks: blockStatsList,
      summary: {
        totalWords,
        overallMastered,
        overallMasteryPercent,
        overallAttempts,
        overallCorrect,
        overallAccuracyPercent,
        overallQuizCovered: quizCoveredSet.size,
        overallQuizCoveredPercent,
        overallFlashCovered: flashCoveredSet.size,
        overallFlashCoveredPercent,
      },
    };
  }, [wordStats, coveredMap, flashCoveredMap]);

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-[#090b10] text-slate-800 dark:text-slate-100 flex flex-col items-center transition-colors duration-200">
      <header className="w-full bg-white/95 dark:bg-[#10131e] border-b border-slate-200 dark:border-slate-800/90 sticky top-0 z-40 backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            ← ホームへ戻る
          </button>
          <h1 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-1.5">
            📊 範囲別アナリティクス
          </h1>
          <div className="w-16" />
        </div>
      </header>

      <main className="w-full max-w-3xl px-3 sm:px-4 py-5 flex-1 space-y-4 screen-animate">
        {/* 全体統計サマリーカード */}
        <div className="bg-white dark:bg-[#121622] rounded-3xl border border-slate-200 dark:border-slate-800/90 shadow-xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between text-xs font-extrabold text-slate-400 uppercase tracking-wider">
            <span>Overall Progress</span>
            <span>全 {summary.totalWords} 語収録</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/60 dark:border-indigo-800/40 text-center">
              <div className="text-[10px] font-black text-indigo-500 uppercase">習得率</div>
              <div className="text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-0.5 tabular-nums">
                {summary.overallMasteryPercent}%
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold tabular-nums">
                {summary.overallMastered} / {summary.totalWords}語
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200/60 dark:border-purple-800/40 text-center">
              <div className="text-[10px] font-black text-purple-500 uppercase">累計正答率</div>
              <div className="text-xl sm:text-2xl font-black text-purple-600 dark:text-purple-400 mt-0.5 tabular-nums">
                {summary.overallAccuracyPercent}%
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold tabular-nums">
                {summary.overallAttempts > 0
                  ? `${summary.overallCorrect}/${summary.overallAttempts}回`
                  : "未回答"}
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200/60 dark:border-sky-800/40 text-center">
              <div className="text-[10px] font-black text-sky-500 uppercase">4択網羅</div>
              <div className="text-xl sm:text-2xl font-black text-sky-600 dark:text-sky-400 mt-0.5 tabular-nums">
                {summary.overallQuizCoveredPercent}%
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold tabular-nums">
                {summary.overallQuizCovered} / {summary.totalWords}語
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/40 text-center">
              <div className="text-[10px] font-black text-emerald-500 uppercase">カード網羅</div>
              <div className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
                {summary.overallFlashCoveredPercent}%
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold tabular-nums">
                {summary.overallFlashCovered} / {summary.totalWords}語
              </div>
            </div>
          </div>
        </div>
        {/* タブ切替セレクター */}
        <div className="bg-white dark:bg-[#121622] rounded-2xl border border-slate-200 dark:border-slate-800/90 p-1.5 flex gap-1 shadow-sm">
          <button
            type="button"
            onClick={() => setMode("mastery")}
            className={`flex-1 py-2 px-2 rounded-xl text-xs font-black transition cursor-pointer text-center ${
              mode === "mastery"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            🌟 習得率
          </button>
          <button
            type="button"
            onClick={() => setMode("accuracy")}
            className={`flex-1 py-2 px-2 rounded-xl text-xs font-black transition cursor-pointer text-center ${
              mode === "accuracy"
                ? "bg-purple-600 text-white shadow-md shadow-purple-600/30"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            🎯 正答率
          </button>
          <button
            type="button"
            onClick={() => setMode("quiz_coverage")}
            className={`flex-1 py-2 px-2 rounded-xl text-xs font-black transition cursor-pointer text-center ${
              mode === "quiz_coverage"
                ? "bg-sky-600 text-white shadow-md shadow-sky-600/30"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            📝 4択網羅
          </button>
          <button
            type="button"
            onClick={() => setMode("flash_coverage")}
            className={`flex-1 py-2 px-2 rounded-xl text-xs font-black transition cursor-pointer text-center ${
              mode === "flash_coverage"
                ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/30"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            🃏 カード網羅
          </button>
        </div>
        {/* 100語ブロック別リスト */}
        <div className="bg-white dark:bg-[#121622] rounded-3xl border border-slate-200 dark:border-slate-800/90 shadow-xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between text-xs font-extrabold text-slate-500 dark:text-slate-400 pb-1 border-b border-slate-100 dark:border-slate-800">
            <span>100語セクション別進捗</span>
            <span className="text-[11px] font-bold text-slate-400">
              {mode === "mastery" && "習得済み語数 / 総語数"}
              {mode === "accuracy" && "正答率 (正解数 / 解答数)"}
              {mode === "quiz_coverage" && "4択クイズ全問制覇状況"}
              {mode === "flash_coverage" && "暗記カード網羅状況"}
            </span>
          </div>

          <div className="space-y-3 pt-1">
            {blocks.map((b) => {
              let percent = 0;
              let labelRight = "";
              let barColorClass = "from-indigo-500 to-purple-500";

              if (mode === "mastery") {
                percent = b.masteryPercent;
                labelRight = `${b.masteredCount} / ${b.totalWords}語 (${percent}%)`;
                barColorClass = "from-indigo-500 to-indigo-600";
              } else if (mode === "accuracy") {
                percent = b.accuracyPercent;
                labelRight =
                  b.totalAttempts > 0
                    ? `${percent}% (${b.correctAttempts}/${b.totalAttempts}回)`
                    : "未挑戦";
                barColorClass = "from-purple-500 to-pink-500";
              } else if (mode === "quiz_coverage") {
                percent = b.quizCoveredPercent;
                labelRight = `${b.quizCoveredCount} / ${b.totalWords}語 (${percent}%)`;
                barColorClass = "from-sky-500 to-indigo-500";
              } else if (mode === "flash_coverage") {
                percent = b.flashCoveredPercent;
                labelRight = `${b.flashCoveredCount} / ${b.totalWords}語 (${percent}%)`;
                barColorClass = "from-emerald-500 to-teal-500";
              }

              return (
                <div
                  key={b.blockIndex}
                  className="p-3 rounded-2xl bg-slate-50/70 dark:bg-[#161a29] border border-slate-200/80 dark:border-slate-800/80 hover:border-indigo-500/50 transition flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-slate-900 dark:text-white tabular-nums">
                        No.{b.startNo}〜{b.endNo}
                      </span>
                      {onSelectRange && (
                        <button
                          type="button"
                          onClick={() => onSelectRange(b.startNo, b.endNo)}
                          className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/20 transition cursor-pointer"
                        >
                          この範囲を出題
                        </button>
                      )}
                    </div>
                    <span className="font-extrabold text-slate-600 dark:text-slate-300 tabular-nums text-[11px]">
                      {labelRight}
                    </span>
                  </div>

                  <div className="w-full bg-slate-200 dark:bg-[#0c0f18] rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-full bg-linear-to-r ${barColorClass} rounded-full transition-all duration-300`}
                      style={{
                        width: `${percent}%`,
                        minWidth: percent > 0 ? "6px" : "0px",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}


