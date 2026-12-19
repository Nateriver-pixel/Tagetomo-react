import { useState, useMemo, useRef } from "react";
import { WORDS } from "../data/words";
import { useAppStore } from "../store/useAppStore";

interface ReferenceModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type WordItem = (typeof WORDS)[number];

export function ReferenceModal({ isOpen, onClose }: ReferenceModalProps) {
  const { wordStats, toggleBookmark } = useAppStore();

  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<"all" | "bookmarked" | "weak">("all");
  const [displayLimit, setDisplayLimit] = useState(100);
  const [selectedWord, setSelectedWord] = useState<WordItem | null>(null);

  const listContainerRef = useRef<HTMLDivElement>(null);

  const resetListState = () => {
    setDisplayLimit(100);
    if (listContainerRef.current) {
      listContainerRef.current.scrollTop = 0;
    }
  };

  const handleSpeak = (text: string) => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "en-US";
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  };

  const filteredWords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return WORDS.filter((w) => {
      const st = wordStats[String(w.no)];
      if (filterType === "bookmarked") {
        if (!st?.bookmarked) return false;
      } else if (filterType === "weak") {
        const isWeak = st && st.wrong > 0 && !st.mastered;
        if (!isWeak) return false;
      }

      if (!q) return true;
      const noMatch = String(w.no).includes(q);
      const wordMatch = w.word.toLowerCase().includes(q);
      const meaningMatch = w.meaning.toLowerCase().includes(q);
      return noMatch || wordMatch || meaningMatch;
    });
  }, [searchQuery, filterType, wordStats]);

  if (!isOpen) return null;

  const currentDisplayWords = filteredWords.slice(0, displayLimit);
  const selectedWordBookmarked = selectedWord ? !!wordStats[String(selectedWord.no)]?.bookmarked : false;
  const selectedWordStats = selectedWord ? wordStats[String(selectedWord.no)] : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl h-[85vh] max-h-190 bg-white dark:bg-[#121622] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col relative overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-500/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-sm font-black">
              <i className="fa-solid fa-book-open"></i>
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900 dark:text-white leading-tight">全単語辞書</h2>
              <p className="text-[10px] font-bold text-slate-400">全{WORDS.length}語（該当 {filteredWords.length}語）</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-[#1e2436] text-slate-400 hover:text-slate-800 dark:hover:text-white flex items-center justify-center transition cursor-pointer"
            aria-label="閉じる"
          >
            <i className="fa-solid fa-xmark text-sm"></i>
          </button>
        </div>

        <div className="p-3 sm:p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#151926]/50 space-y-2.5 shrink-0">
          <div className="relative">
            <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                resetListState();
              }}
              placeholder="No.、英単語、日本語意味で検索..."
              className="w-full pl-9 pr-9 py-2 rounded-xl bg-white dark:bg-[#1b2030] border border-slate-200 dark:border-slate-700/80 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 font-bold focus:outline-none focus:border-indigo-500 transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  resetListState();
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs cursor-pointer"
              >
                <i className="fa-solid fa-circle-xmark"></i>
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-200/70 dark:bg-[#10131e] text-[11px] font-bold">
            <button
              type="button"
              onClick={() => {
                setFilterType("all");
                resetListState();
              }}
              className={`h-11 flex items-center justify-center gap-1.5 rounded-lg border transition cursor-pointer ${
                filterType === "all"
                  ? "bg-indigo-600 border-indigo-600 text-white font-black shadow-xs"
                  : "border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <i className="fa-solid fa-list text-[10px]"></i>
              <span>すべて</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFilterType("bookmarked");
                resetListState();
              }}
              className={`h-11 flex items-center justify-center gap-1.5 rounded-lg border transition cursor-pointer ${
                filterType === "bookmarked"
                  ? "bg-amber-500 border-amber-500 text-white font-black shadow-xs"
                  : "border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <i className="fa-solid fa-star text-[10px]"></i>
              <span>My単語帳</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFilterType("weak");
                resetListState();
              }}
              className={`h-11 flex items-center justify-center gap-1.5 rounded-lg border transition cursor-pointer ${
                filterType === "weak"
                  ? "bg-rose-600 border-rose-600 text-white font-black shadow-xs"
                  : "border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <i className="fa-solid fa-fire text-[10px]"></i>
              <span>苦手</span>
            </button>
          </div>
        </div>

        {/* 単語リスト部（flex-1 overflow-y-auto min-h-0） */}
        <div ref={listContainerRef} className="flex-1 overflow-y-auto min-h-0 custom-scrollbar p-3 sm:p-4 space-y-2">
          {filteredWords.length === 0 ? (
            <div className="py-12 text-center text-xs font-bold text-slate-400">該当する単語が見つかりませんでした</div>
          ) : (
            <>
              {currentDisplayWords.map((w) => {
                const isBookmarked = !!wordStats[String(w.no)]?.bookmarked;
                return (
                  <div
                    key={w.no}
                    onClick={() => setSelectedWord(w)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedWord(w);
                      }
                    }}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between gap-3 hover:border-indigo-400/50 hover:bg-indigo-50/20 dark:hover:bg-indigo-950/20 transition cursor-pointer text-left"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-black text-indigo-500 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-1.5 py-0.5 rounded-md border border-indigo-200 dark:border-indigo-500/30">
                          No.{w.no}
                        </span>
                        <span className="text-sm font-black text-slate-900 dark:text-white tracking-tight">{w.word}</span>
                        {w.pos && (
                          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 bg-slate-200/60 dark:bg-slate-800 px-1.5 py-0.5 rounded-md">
                            {w.pos}
                          </span>
                        )}
                        {"kana" in w && (w as { kana?: string }).kana && (
                          <span className="text-[10px] font-medium text-slate-400">
                            {(w as { kana?: string }).kana}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-bold text-slate-600 dark:text-slate-300 leading-snug">{w.meaning}</p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => handleSpeak(w.word)}
                        className="w-8 h-8 rounded-xl bg-white dark:bg-[#121622] border border-slate-200 dark:border-slate-700/80 text-slate-500 dark:text-slate-300 hover:text-indigo-500 dark:hover:text-indigo-400 hover:border-indigo-400 flex items-center justify-center transition cursor-pointer"
                        title="発音を再生"
                      >
                        <i className="fa-solid fa-volume-high text-xs"></i>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleBookmark(w.no)}
                        className={`w-8 h-8 rounded-xl border flex items-center justify-center transition cursor-pointer ${
                          isBookmarked
                            ? "bg-amber-500/15 border-amber-500 text-amber-500"
                            : "bg-white dark:bg-[#121622] border-slate-200 dark:border-slate-700/80 text-slate-400 hover:text-amber-500 hover:border-amber-400"
                        }`}
                        title={isBookmarked ? "My単語帳から削除" : "My単語帳に追加"}
                      >
                        <i className={`${isBookmarked ? "fa-solid" : "fa-regular"} fa-star text-xs`}></i>
                      </button>
                    </div>
                  </div>
                );
              })}

              {displayLimit < filteredWords.length && (
                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => setDisplayLimit((prev) => prev + 100)}
                    className="w-full py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 border border-indigo-200 dark:border-indigo-500/30 text-indigo-600 dark:text-indigo-300 font-black text-xs transition cursor-pointer"
                  >
                    さらに表示（残り {filteredWords.length - displayLimit} 語）
                  </button>
                </div>
              )}
            </>
          )}
        </div>
        {/* 単語詳細オーバーレイ */}
        {selectedWord && (
          <div
            className="absolute inset-0 z-20 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setSelectedWord(null)}
          >
            <div
              className="w-full max-w-md bg-white dark:bg-[#151926] rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl p-5 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-black text-indigo-500 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-md border border-indigo-200 dark:border-indigo-500/30">
                      No.{selectedWord.no}
                    </span>
                    {selectedWord.pos && (
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-200/60 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                        {selectedWord.pos}
                      </span>
                    )}
                    {"kana" in selectedWord && (selectedWord as { kana?: string }).kana && (
                      <span className="text-xs font-bold text-slate-400">
                        {(selectedWord as { kana?: string }).kana}
                      </span>
                    )}
                  </div>
                  <h3 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                    {selectedWord.word}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedWord(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 dark:bg-[#1e2436] text-slate-400 hover:text-slate-800 dark:hover:text-white flex items-center justify-center transition cursor-pointer shrink-0"
                  aria-label="閉じる"
                >
                  <i className="fa-solid fa-xmark text-sm"></i>
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#10131e] border border-slate-200/70 dark:border-slate-800/80">
                <div className="text-[11px] font-bold text-slate-400 mb-1">意味</div>
                <div className="text-sm font-bold text-slate-800 dark:text-slate-100 leading-relaxed">
                  {selectedWord.meaning}
                </div>
              </div>

              {selectedWordStats && (
                <div className="grid grid-cols-2 gap-2 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#10131e] border border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between">
                    <span>正解数</span>
                    <span className="text-emerald-500 font-black">{selectedWordStats.correct ?? 0} 回</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#10131e] border border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between">
                    <span>ミス数</span>
                    <span className="text-rose-500 font-black">{selectedWordStats.wrong ?? 0} 回</span>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleSpeak(selectedWord.word)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer shadow-xs"
                >
                  <i className="fa-solid fa-volume-high"></i>
                  <span>発音を再生</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleBookmark(selectedWord.no)}
                  className={`py-2.5 px-4 rounded-xl border font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer ${
                    selectedWordBookmarked
                      ? "bg-amber-500/15 border-amber-500 text-amber-500"
                      : "bg-white dark:bg-[#121622] border-slate-200 dark:border-slate-700/80 text-slate-500 dark:text-slate-300 hover:border-amber-400 hover:text-amber-500"
                  }`}
                >
                  <i className={`${selectedWordBookmarked ? "fa-solid" : "fa-regular"} fa-star`}></i>
                  <span>{selectedWordBookmarked ? "My単語帳解除" : "My単語帳に追加"}</span>
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
