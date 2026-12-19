import { useState } from "react";
import { WORDS } from "../data/words";
import { useAppStore } from "../store/useAppStore";
import { generateAiPassage } from "../services/gemini";

export interface AiPassageModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultMode?: "weak" | "range";
  defaultRangeStart?: number;
  defaultRangeEnd?: number;
  defaultDifficulty?: "easy" | "normal" | "hard";
  defaultCount?: number;
}

export function AiPassageModal({ isOpen, onClose, defaultMode = "weak", defaultRangeStart = 1, defaultRangeEnd = 200, defaultDifficulty = "normal", defaultCount = 10 }: AiPassageModalProps) {
  const { wordStats } = useAppStore();

  const [mode, setMode] = useState<"weak" | "range">(defaultMode);
  const [rangeStart, setRangeStart] = useState(defaultRangeStart);
  const [rangeEnd, setRangeEnd] = useState(defaultRangeEnd);
  const [wordCount, setWordCount] = useState(defaultCount);
  const [difficulty, setDifficulty] = useState<"easy" | "normal" | "hard">(defaultDifficulty);
  const [lengthType, setLengthType] = useState<"mini" | "long">("mini");
  const [includeSlash, setIncludeSlash] = useState(false);

  const [passageResult, setPassageResult] = useState<string>("");
  const [selectedWords, setSelectedWords] = useState<Array<{ no: number; word: string; meaning: string }>>([]);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleGenerate = async () => {
    let pool: typeof WORDS = [];

    if (mode === "weak") {
      pool = WORDS.filter((w) => {
        const st = wordStats[String(w.no)];
        return st && st.wrong > 0 && !st.mastered;
      });
      if (pool.length === 0) {
        alert("苦手単語が登録されていません。先にクイズを実施するか、範囲指定モードをご利用ください。");
        return;
      }
    } else {
      const s = Math.max(1, rangeStart);
      const e = Math.min(WORDS.length, rangeEnd);
      pool = WORDS.filter((w) => w.no >= s && w.no <= e);
      if (pool.length === 0) {
        alert("指定範囲内に単語がありません。");
        return;
      }
    }

    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const chosen = shuffled.slice(0, Math.min(wordCount, shuffled.length)).map((w) => ({
      no: w.no,
      word: w.word,
      meaning: w.meaning,
    }));

    setSelectedWords(chosen);
    setLoading(true);
    setPassageResult("");

    try {
      const text = await generateAiPassage({
        words: chosen,
        difficulty,
        lengthType,
        includeSlash,
      });
      setPassageResult(text);
    } catch {
      setPassageResult("長文の生成中にエラーが発生しました。");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-[#121622] rounded-3xl p-5 border border-slate-800 space-y-3.5 max-h-[90vh] flex flex-col relative text-left shadow-2xl">
        <button type="button" onClick={onClose} className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#1e2436] text-slate-400 hover:text-white flex items-center justify-center cursor-pointer">
          <i className="fa-solid fa-xmark text-xs"></i>
        </button>

        <div className="flex items-center gap-2 pt-1 pr-8">
          <div className="w-8 h-8 rounded-xl bg-indigo-600/20 border border-indigo-500/40 text-indigo-400 flex items-center justify-center text-sm">
            <i className="fa-solid fa-wand-magic-sparkles"></i>
          </div>
          <div>
            <h3 className="text-base font-black text-white">AI長文問題・コロケーション生成</h3>
            <p className="text-[11px] font-bold text-slate-400">ターゲット1900の英単語を自然に組み込んだ長文を生成</p>
          </div>
        </div>

        <div className="overflow-y-auto custom-scrollbar space-y-3 pr-1 flex-1">
          <div className="p-3 rounded-2xl bg-[#161b29] border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-indigo-400">出題設定</span>
              <div className="flex gap-1 bg-[#10131e] p-0.5 rounded text-[10px]">
                <button type="button" onClick={() => setMode("weak")} className={`px-2 py-0.5 rounded ${mode === "weak" ? "bg-indigo-600 text-white" : "text-slate-400"}`}>
                  苦手から
                </button>
                <button type="button" onClick={() => setMode("range")} className={`px-2 py-0.5 rounded ${mode === "range" ? "bg-indigo-600 text-white" : "text-slate-400"}`}>
                  範囲指定
                </button>
              </div>
            </div>
            {mode === "range" && (
              <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-800">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">範囲 (1〜1900)</label>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      value={rangeStart}
                      onChange={(e) => setRangeStart(Number(e.target.value))}
                      min="1"
                      max="1900"
                      className="w-full py-1 px-1 rounded bg-[#10131e] border border-slate-700 text-center text-xs"
                    />
                    <span className="text-slate-500">〜</span>
                    <input
                      type="number"
                      value={rangeEnd}
                      onChange={(e) => setRangeEnd(Number(e.target.value))}
                      min="1"
                      max="1900"
                      className="w-full py-1 px-1 rounded bg-[#10131e] border border-slate-700 text-center text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">単語数</label>
                  <input
                    type="number"
                    value={wordCount}
                    onChange={(e) => setWordCount(Number(e.target.value))}
                    min="3"
                    max="30"
                    className="w-full py-1 px-2 rounded bg-[#10131e] border border-slate-700 text-center text-xs"
                  />
                </div>
              </div>
            )}
            <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-800 text-[11px]">
              <div>
                <label className="text-[10px] text-slate-400 block mb-0.5">長さ</label>
                <div className="grid grid-cols-2 gap-1 font-bold">
                  <button
                    type="button"
                    onClick={() => setLengthType("mini")}
                    className={`py-1 rounded border ${lengthType === "mini" ? "bg-indigo-600 border-indigo-500 text-white" : "bg-[#10131e] border-slate-700 text-slate-400"}`}
                  >
                    ミニ
                  </button>
                  <button
                    type="button"
                    onClick={() => setLengthType("long")}
                    className={`py-1 rounded border ${lengthType === "long" ? "bg-indigo-600 border-indigo-500 text-white" : "bg-[#10131e] border-slate-700 text-slate-400"}`}
                  >
                    長文
                  </button>
                </div>
              </div>
              <div>
                <label className="text-[10px] text-slate-400 block mb-0.5">難易度</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as "easy" | "normal" | "hard")}
                  className="w-full py-1 px-1 rounded bg-[#10131e] border border-slate-700 text-[11px] font-bold"
                >
                  <option value="easy">易 (準2級)</option>
                  <option value="normal">普 (2級/共テ)</option>
                  <option value="hard">難 (難関)</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] text-slate-400 block mb-0.5">スラッシュ</label>
                <button
                  type="button"
                  onClick={() => setIncludeSlash(!includeSlash)}
                  className={`w-full py-1 rounded border text-[11px] font-bold ${includeSlash ? "bg-emerald-600/30 border-emerald-500 text-emerald-300" : "bg-[#10131e] border-slate-700 text-slate-400"}`}
                >
                  {includeSlash ? "ON" : "OFF"}
                </button>
              </div>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={handleGenerate}
              className="w-full py-2.5 rounded-xl bg-linear-to-r from-indigo-600 to-purple-600 hover:brightness-110 disabled:opacity-50 text-white font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
            >
              <i className="fa-solid fa-wand-magic-sparkles"></i>
              <span>{loading ? "長文を生成中..." : "AI長文を生成する"}</span>
            </button>
          </div>
          {selectedWords.length > 0 && (
            <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto custom-scrollbar p-1">
              {selectedWords.map((w) => (
                <span key={w.no} className="px-1.5 py-0.5 rounded bg-[#161b29] border border-indigo-500/30 text-indigo-300 text-[10px]">
                  No.{w.no} {w.word}
                </span>
              ))}
            </div>
          )}

          {loading ? (
            <div className="p-6 rounded-2xl bg-[#161b29] text-center space-y-2 border border-indigo-500/30">
              <div className="w-8 h-8 border-3 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
              <p className="text-xs font-black text-indigo-300 animate-pulse">Gemini AIが長文を書き下ろし中...</p>
            </div>
          ) : passageResult ? (
            <div className="p-4 rounded-2xl bg-linear-to-br from-[#161b2e] to-[#10131e] border border-indigo-500/40 text-slate-200 text-xs sm:text-sm font-medium leading-relaxed whitespace-pre-wrap select-text">
              {passageResult}
            </div>
          ) : null}
        </div>

        <button type="button" onClick={onClose} className="w-full py-2.5 rounded-2xl bg-[#1e2436] hover:bg-[#283048] text-white font-black text-xs cursor-pointer">
          閉じる
        </button>
      </div>
    </div>
  );
}
