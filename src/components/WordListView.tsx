import { useMemo, useState } from "react";
import { WORDS } from "../data/words";
import { useAppStore } from "../store/useAppStore";

interface WordListViewProps {
  onBack: () => void;
}

type FilterTab = "all" | "weak" | "bookmarked" | "review";

const PAGE_SIZE = 100;

export function WordListView({ onBack }: WordListViewProps) {
  const { wordStats, flashWeakMap, showKana, toggleBookmark, toggleShowKana } = useAppStore();

  const [tab, setTab] = useState<FilterTab>("all");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);

  const now = Date.now();

  // 各タブの件数とフィルタリング済みリストを算出
  const { counts, filteredWords } = useMemo(() => {
    const q = query.trim().toLowerCase();
    let weakCount = 0;
    let bookmarkedCount = 0;
    let reviewCount = 0;

    const isWeak = (no: number) => {
      const key = String(no);
      const stat = wordStats[key];
      return Boolean(flashWeakMap[key]) || Boolean(stat && stat.wrong > stat.correct);
    };

    const isBookmarked = (no: number) => {
      return Boolean(wordStats[String(no)]?.bookmarked);
    };

    const isReviewDue = (no: number) => {
      const stat = wordStats[String(no)];
      return Boolean(stat && stat.nextReviewAt > 0 && stat.nextReviewAt <= now);
    };

    for (const w of WORDS) {
      if (isWeak(w.no)) weakCount++;
      if (isBookmarked(w.no)) bookmarkedCount++;
      if (isReviewDue(w.no)) reviewCount++;
    }

    const list = WORDS.filter((w) => {
      if (tab === "weak" && !isWeak(w.no)) return false;
      if (tab === "bookmarked" && !isBookmarked(w.no)) return false;
      if (tab === "review" && !isReviewDue(w.no)) return false;

      if (q) {
        const matchWord = w.word.toLowerCase().includes(q);
        const matchMeaning = w.meaning.toLowerCase().includes(q);
        const matchKana = w.kana.toLowerCase().includes(q);
        if (!matchWord && !matchMeaning && !matchKana) return false;
      }
      return true;
    });

    return {
      counts: {
        all: WORDS.length,
        weak: weakCount,
        bookmarked: bookmarkedCount,
        review: reviewCount,
      },
      filteredWords: list,
    };
  }, [wordStats, flashWeakMap, tab, query, now]);

  const visibleWords = filteredWords.slice(0, limit);
  const hasMore = filteredWords.length > visibleWords.length;

  const handleTabChange = (nextTab: FilterTab) => {
    setTab(nextTab);
    setLimit(PAGE_SIZE);
  };

  const handleQueryChange = (val: string) => {
    setQuery(val);
    setLimit(PAGE_SIZE);
  };

  const tabs: { id: FilterTab; label: string; count: number }[] = [
    { id: "all", label: "すべて", count: counts.all },
    { id: "weak", label: "苦手", count: counts.weak },
    { id: "bookmarked", label: "ブックマーク", count: counts.bookmarked },
    { id: "review", label: "復習期限到来", count: counts.review },
  ];

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-[#090b10] text-slate-800 dark:text-slate-100 flex flex-col items-center transition-colors duration-200">
      {/* ヘッダー */}
      <header className="w-full bg-white/95 dark:bg-[#10131e] border-b border-slate-200 dark:border-slate-800/90 sticky top-0 z-40 backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#1a1f2e] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 text-xs font-extrabold text-slate-700 dark:text-slate-200 transition cursor-pointer"
          >
            ← ホームへ
          </button>

          <h1 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
            単語一覧・苦手管理
          </h1>

          <button
            type="button"
            onClick={toggleShowKana}
            className={`px-2.5 py-1.5 rounded-full border text-[11px] font-bold transition cursor-pointer ${
              showKana
                ? "bg-indigo-500/15 border-indigo-500/40 text-indigo-600 dark:text-indigo-300"
                : "bg-slate-100 dark:bg-[#1a1f2e] border-slate-200 dark:border-slate-700/80 text-slate-500 dark:text-slate-400"
            }`}
            title="かな表示切替"
          >
            {showKana ? "読み ON" : "読み OFF"}
          </button>
        </div>
      </header>
      {/* メイン */}
      <main className="w-full max-w-3xl px-3 sm:px-4 py-4 space-y-3.5 flex-1">
        {/* 検索バー */}
        <div className="relative">
          <input
            type="text"
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder="英単語・意味・読みで検索..."
            className="w-full px-4 py-2.5 rounded-2xl bg-white dark:bg-[#121622] border border-slate-200 dark:border-slate-800 text-sm font-bold text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 shadow-sm transition"
          />
          {query && (
            <button
              type="button"
              onClick={() => handleQueryChange("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 px-1.5 py-0.5 cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>

        {/* 絞り込みタブ */}
        <div className="flex flex-wrap gap-1.5">
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleTabChange(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                  active
                    ? "bg-indigo-600 border-indigo-600 text-white shadow-sm"
                    : "bg-white dark:bg-[#121622] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-400"
                }`}
              >
                <span>{t.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* 件数表示 */}
        <div className="text-xs font-bold text-slate-500 dark:text-slate-400 px-1">
          該当: <span className="tabular-nums text-slate-800 dark:text-slate-200">{filteredWords.length}</span> 語
          {filteredWords.length > visibleWords.length && (
            <span className="ml-1.5">（{visibleWords.length} 件表示中）</span>
          )}
        </div>

        {/* 単語リスト */}
        {visibleWords.length === 0 ? (
          <div className="bg-white dark:bg-[#121622] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-sm font-bold text-slate-400">
            該当する単語がありません
          </div>
        ) : (
          <div className="space-y-2">
            {visibleWords.map((w) => {
              const key = String(w.no);
              const stat = wordStats[key];
              const bookmarked = Boolean(stat?.bookmarked);
              const weak = Boolean(flashWeakMap[key]) || Boolean(stat && stat.wrong > stat.correct);
              const reviewDue = Boolean(stat && stat.nextReviewAt > 0 && stat.nextReviewAt <= now);

              return (
                <div
                  key={w.no}
                  className="bg-white dark:bg-[#121622] border border-slate-200 dark:border-slate-800/90 rounded-2xl px-3.5 py-3 flex items-start justify-between gap-3 shadow-sm"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-extrabold text-indigo-600 dark:text-indigo-400 tabular-nums">
                        No.{w.no}
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                        {w.pos}
                      </span>
                      {weak && (
                        <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                          苦手
                        </span>
                      )}
                      {reviewDue && (
                        <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                          復習
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                        {w.word}
                      </span>
                      {showKana && (
                        <span className="text-xs font-bold text-slate-400 dark:text-slate-500">{w.kana}</span>
                      )}
                    </div>

                    <div className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300">
                      {w.meaning}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleBookmark(w.no)}
                    className={`shrink-0 text-xl leading-none p-1.5 rounded-xl transition cursor-pointer ${
                      bookmarked
                        ? "text-amber-400 bg-amber-500/10"
                        : "text-slate-300 dark:text-slate-600 hover:text-amber-400"
                    }`}
                    title="ブックマーク切替"
                  >
                    {bookmarked ? "★" : "☆"}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* もっと見るボタン */}
        {hasMore && (
          <div className="pt-1 pb-4">
            <button
              type="button"
              onClick={() => setLimit((prev) => prev + PAGE_SIZE)}
              className="w-full py-3 rounded-2xl bg-white dark:bg-[#121622] hover:bg-slate-50 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm font-extrabold text-indigo-600 dark:text-indigo-400 shadow-sm transition cursor-pointer"
            >
              もっと見る（残り {filteredWords.length - visibleWords.length} 語）
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
