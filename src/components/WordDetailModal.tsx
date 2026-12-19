import { useState, useEffect } from "react";
import type { Word, WordStat } from "../types/schemas";
import { useAppStore } from "../store/useAppStore";
import { fetchWordAiExplanation } from "../services/gemini";

export interface WordDetailModalProps {
  word: Word | null;
  isOpen: boolean;
  onClose: () => void;
  initialShowAi?: boolean;
}

export function WordDetailModal({ word, isOpen, onClose, initialShowAi = false }: WordDetailModalProps) {
  const { wordStats, toggleBookmark } = useAppStore();
  const [aiText, setAiText] = useState("");
  const [loading, setLoading] = useState(false);
  const [showAi, setShowAi] = useState(initialShowAi);

  useEffect(() => {
    setShowAi(initialShowAi);
    setAiText("");
    setLoading(false);
    if (isOpen && word && initialShowAi) loadAi(false);
  }, [word?.no, isOpen, initialShowAi]);

  if (!isOpen || !word) return null;

  const stat: WordStat = wordStats[String(word.no)] ?? {
    correct: 0, wrong: 0, streak: 0, mastered: false,
    lastMistakeAt: 0, nextReviewAt: 0, bookmarked: false,
  };

  const playSpeech = () => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(word.word);
    u.lang = "en-US";
    u.rate = 0.9;
    window.speechSynthesis.speak(u);
  };

  const loadAi = async (force = false) => {
    setShowAi(true);
    setLoading(true);
    try {
      const res = await fetchWordAiExplanation(word, force);
      setAiText(res);
    } catch {
      setAiText("エラーが発生しました。");
    } finally {
      setLoading(false);
    }
  };

  const diff = stat.nextReviewAt > 0 ? Math.ceil((stat.nextReviewAt - Date.now()) / 86400000) : null;
  const reviewText = diff === null ? "未予定" : diff <= 0 ? "今日" : `${diff}日後`;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#121622] rounded-3xl p-5 border border-slate-800 space-y-3 max-h-[90vh] flex flex-col relative text-left shadow-2xl">
        <button type="button" onClick={onClose} className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#1e2436] text-slate-400 hover:text-white flex items-center justify-center cursor-pointer">
          <i className="fa-solid fa-xmark text-xs"></i>
        </button>

        <div className="flex items-center gap-2 pt-1 pr-8">
          <span className="px-2.5 py-0.5 rounded-lg bg-indigo-950/90 border border-indigo-500/30 text-indigo-400 text-xs font-black">No. {word.no}</span>
          <span className="px-2.5 py-0.5 rounded-lg bg-purple-950/90 border border-purple-500/30 text-purple-300 text-[11px] font-black">{word.pos || "品詞"}</span>
          <button type="button" onClick={() => toggleBookmark(word.no)} className="ml-auto flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#1a1f2e] border border-slate-700 text-xs font-bold cursor-pointer">
            <i className={`fa-star ${stat.bookmarked ? "fa-solid text-amber-400" : "fa-regular text-slate-400"}`}></i>
            <span className={stat.bookmarked ? "text-amber-400" : "text-slate-300"}>{stat.bookmarked ? "★解除" : "★追加"}</span>
          </button>
        </div>

        <div className="p-3 rounded-2xl bg-[#161b29] border border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-black text-white">{word.word}</h2>
            <div className="text-xs text-slate-400">[{word.kana || ""}]</div>
            <div className="text-base font-black text-emerald-400 mt-0.5">{word.meaning}</div>
          </div>
          <button type="button" onClick={playSpeech} className="w-10 h-10 rounded-xl bg-indigo-600/20 text-indigo-400 flex items-center justify-center cursor-pointer border border-indigo-500/30">
            <i className="fa-solid fa-volume-high"></i>
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2 text-center text-[10px]">
          <div className="p-1 rounded-xl bg-[#161b29] border border-slate-800"><div className="text-slate-400 font-bold">正解</div><div className="text-xs font-black text-emerald-400">{stat.correct}回</div></div>
          <div className="p-1 rounded-xl bg-[#161b29] border border-slate-800"><div className="text-slate-400 font-bold">誤答</div><div className="text-xs font-black text-rose-400">{stat.wrong}回</div></div>
          <div className="p-1 rounded-xl bg-[#161b29] border border-slate-800"><div className="text-slate-400 font-bold">連続</div><div className="text-xs font-black text-amber-400">{stat.streak}回</div></div>
          <div className="p-1 rounded-xl bg-[#161b29] border border-slate-800"><div className="text-slate-400 font-bold">復習</div><div className="text-xs font-black text-indigo-300">{reviewText}</div></div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar space-y-2 pr-1 min-h-30">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-indigo-400 flex items-center gap-1">
              <i className="fa-solid fa-wand-magic-sparkles"></i> AI解説
            </span>
            {showAi && !loading && (
              <button
                type="button"
                onClick={() => loadAi(true)}
                className="text-[10px] text-slate-400 hover:text-indigo-400 flex items-center gap-1 cursor-pointer"
              >
                <i className="fa-solid fa-rotate"></i> 再生成
              </button>
            )}
          </div>
          {!showAi ? (
            <div className="p-3 rounded-xl bg-[#161b29] text-center space-y-2 border border-slate-800">
              <p className="text-xs text-slate-400">Gemini AIで語源や例文・コロケーションを解説します。</p>
              <button
                type="button"
                onClick={() => loadAi(false)}
                className="py-1.5 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black cursor-pointer"
              >
                AIで詳しく解説
              </button>
            </div>
          ) : loading ? (
            <div className="p-4 rounded-xl bg-[#161b29] text-center text-xs text-indigo-300 animate-pulse border border-indigo-500/30">
              AIが解説を生成中...
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-[#161b2e] border border-indigo-500/40 text-slate-200 text-xs font-medium leading-relaxed whitespace-pre-wrap">
              {aiText}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-2xl bg-[#1e2436] hover:bg-[#283048] text-white font-black text-xs cursor-pointer"
        >
          閉じる
        </button>
      </div>
    </div>
  );
}
