import { useState } from "react";
import { WORDS } from "../data/words";
import { useAppStore } from "../store/useAppStore";

interface WeakWordsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartQuiz?: () => void;
  onStartFlashcard?: () => void;
}

export function WeakWordsModal({
  isOpen,
  onClose,
  onStartQuiz,
  onStartFlashcard,
}: WeakWordsModalProps) {
  const [tab, setTab] = useState<"quiz" | "flash">("quiz");
  const { wordStats, flashWeakMap, startQuiz } = useAppStore();

  if (!isOpen) return null;

  const weakQuizWords = WORDS.filter((w) => {
    const st = wordStats[String(w.no)];
    return st && st.wrong > 0 && !st.mastered;
  });

  const flashWeakList = Object.keys(flashWeakMap || {})
    .map((no) => {
      const num = Number(no);
      const wObj = WORDS.find((item) => item.no === num);
      const info = flashWeakMap[no];
      return wObj ? { no: num, info, wordObj: wObj } : null;
    })
    .filter(Boolean);

  const handleStartReview = () => {
    onClose();
    if (tab === "quiz") {
      if (onStartQuiz) onStartQuiz();
      else startQuiz({ order: "weak", count: 20 });
    } else {
      if (onStartFlashcard) onStartFlashcard();
    }
  };

  return (
    <div
      id="weak-words-modal"
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#121622] border border-slate-800 rounded-3xl p-4 shadow-2xl space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <i className="fa-solid fa-fire text-rose-400 text-sm"></i>
            <h3 className="text-sm font-black text-white">苦手単語一覧</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center text-xs cursor-pointer"
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        <div className="flex rounded-xl bg-slate-900/80 p-1 border border-slate-800 text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab("quiz")}
            className={`flex-1 py-1.5 rounded-lg text-center transition cursor-pointer ${
              tab === "quiz" ? "bg-indigo-600 text-white font-black" : "text-slate-400 hover:text-white"
            }`}
          >
            4択・スペル苦手
          </button>
          <button
            type="button"
            onClick={() => setTab("flash")}
            className={`flex-1 py-1.5 rounded-lg text-center transition cursor-pointer ${
              tab === "flash" ? "bg-indigo-600 text-white font-black" : "text-slate-400 hover:text-white"
            }`}
          >
            フラッシュカード苦手
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
          {tab === "quiz" ? (
            weakQuizWords.length === 0 ? (
              <div className="py-8 text-center text-xs font-bold text-slate-400">現在4択・スペルの苦手単語はありません</div>
            ) : (
              weakQuizWords.map((w) => {
                const st = wordStats[String(w.no)];
                return (
                  <div key={w.no} className="p-2.5 rounded-xl bg-[#181d2c] border border-slate-800 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-black text-indigo-400">No.{w.no}</span>
                        <span className="text-xs font-black text-white truncate">{w.word}</span>
                      </div>
                      <div className="text-[11px] font-bold text-slate-400 truncate mt-0.5">{w.meaning}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="px-2 py-0.5 rounded-lg bg-rose-500/15 text-rose-400 text-[10px] font-black">
                        ミス {st?.wrong || 0}回
                      </span>
                    </div>
                  </div>
                );
              })
            )
          ) : flashWeakList.length === 0 ? (
            <div className="py-8 text-center text-xs font-bold text-slate-400">現在フラッシュカードの苦手単語はありません</div>
          ) : (
            flashWeakList.map((item) => {
              if (!item) return null;
              return (
                <div key={item.no} className="p-2.5 rounded-xl bg-[#181d2c] border border-slate-800 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-black text-indigo-400">No.{item.no}</span>
                      <span className="text-xs font-black text-white truncate">{item.wordObj.word}</span>
                    </div>
                    <div className="text-[11px] font-bold text-slate-400 truncate mt-0.5">{item.wordObj.meaning}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="px-2 py-0.5 rounded-lg bg-rose-500/15 text-rose-400 text-[10px] font-black">ミス {item.info.wrongCount || 1}回</span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {(tab === "quiz" ? weakQuizWords.length > 0 : flashWeakList.length > 0) && (
          <button
            id="weak-words-modal-start-btn"
            type="button"
            onClick={handleStartReview}
            className="w-full py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-md transition cursor-pointer"
          >
            <i className="fa-solid fa-bolt"></i>
            <span>{tab === "quiz" ? "4択・スペルで復習スタート" : "フラッシュカードで復習スタート"}</span>
          </button>
        )}
      </div>
    </div>
  );
}
