import React from "react";
import type { Word } from "../types/schemas";
import type { WordAiExplanation } from "../services/gemini";
import { WORDS } from "../data/words";

export interface RelatedWordItem {
  word: string;
  meaning: string;
  tag: string;
}

export interface QuizSidePanelProps {
  currentWord: Word;
  aiData: WordAiExplanation | null;
  loadingAi: boolean;
  onTriggerAi: () => void;
  onRegenerateAi: () => void;
  onPause?: () => void;
}

export function extractRelatedWords(word: Word, aiData: WordAiExplanation | null): RelatedWordItem[] {
  const items: RelatedWordItem[] = [];
  const synonymMeaningMap: Record<string, string> = {};

  if (Array.isArray(aiData?.synonyms)) {
    aiData.synonyms.forEach((item) => {
      if (item?.word && item?.description) {
        synonymMeaningMap[item.word.trim().toLowerCase()] = item.description;
      }
    });
  }

  // 1. 単語データ元のsynonyms
  if (Array.isArray(word.synonyms) && word.synonyms.length > 0) {
    word.synonyms.forEach((s) => {
      const wText = String(s).trim();
      if (wText) {
        const aiMeaning = synonymMeaningMap[wText.toLowerCase()];
        items.push({
          word: wText,
          meaning: aiMeaning || "類義語",
          tag: aiMeaning ? "AI補填" : "類義",
        });
      }
    });
  }

  // 2. AI解説から得られたsynonymsを追加
  if (Array.isArray(aiData?.synonyms)) {
    aiData.synonyms.forEach((item) => {
      const wText = String(item?.word || "").trim();
      if (!wText) return;
      const alreadyExists = items.some((i) => i.word.toLowerCase() === wText.toLowerCase());
      if (!alreadyExists) {
        items.push({
          word: wText,
          meaning: item.description || "類義語",
          tag: "AI補填",
        });
      }
    });
  }

  // 3. 3件未満の場合は他の単語から関連語を抽出
  if (items.length < 3) {
    const clean = (word.meaning || "").replace(/[（(][^）)]*[）)]/g, "");
    const kws = clean
      .split(/[、，,・\s]/)
      .map((k) => k.trim())
      .filter((k) => k.length >= 2);

    for (const c of WORDS) {
      if (c.no === word.no || items.some((i) => i.word.toLowerCase() === c.word.toLowerCase())) {
        continue;
      }
      if (kws.some((kw) => (c.meaning || "").includes(kw))) {
        items.push({
          word: c.word,
          meaning: c.meaning,
          tag: `No.${c.no}`,
        });
        if (items.length >= 4) break;
      }
    }
  }

  return items;
}

function AiExamplesBlock({ aiData, onRegenerateAi, playSpeech }: { aiData: WordAiExplanation; onRegenerateAi: () => void; playSpeech: (text: string) => void }) {
  const ex1 = aiData.examples?.[0];
  const ex2 = aiData.examples?.[1];

  return (
    <div className="p-2.5 rounded-xl bg-[#0e121d] border border-indigo-500/30 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-black text-indigo-400 flex items-center">
          <i className="fa-solid fa-quote-left mr-1"></i>
          入試・英検2級レベル例文
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRegenerateAi();
            }}
            className="px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-black cursor-pointer transition flex items-center"
          >
            <i className="fa-solid fa-rotate-right mr-1"></i>再生成
          </button>
          {!ex2 && ex1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                playSpeech(ex1.en);
              }}
              className="shrink-0 px-2 py-0.5 rounded-md bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-300 text-[10px] font-black cursor-pointer flex items-center"
            >
              <i className="fa-solid fa-volume-high mr-1"></i>音声
            </button>
          )}
        </div>
      </div>

      {ex2 ? (
        <div className="space-y-2 pt-0.5">
          <div className="space-y-0.5">
            <div className="flex items-start justify-between gap-2">
              <p className="font-bold text-white text-[11px] leading-snug">
                <span className="text-indigo-400 mr-1">①</span>
                {ex1?.en}
              </p>
              {ex1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    playSpeech(ex1.en);
                  }}
                  className="shrink-0 px-2 py-0.5 rounded-md bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-300 text-[10px] font-black cursor-pointer flex items-center"
                >
                  <i className="fa-solid fa-volume-high mr-1"></i>音声
                </button>
              )}
            </div>
            <p className="text-slate-400 text-[11px]">{ex1?.ja}</p>
          </div>

          <div className="space-y-0.5 pt-1.5 border-t border-slate-800/80">
            <div className="flex items-start justify-between gap-2">
              <p className="font-bold text-white text-[11px] leading-snug">
                <span className="text-indigo-400 mr-1">②</span>
                {ex2.en}
              </p>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  playSpeech(ex2.en);
                }}
                className="shrink-0 px-2 py-0.5 rounded-md bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-300 text-[10px] font-black cursor-pointer flex items-center"
              >
                <i className="fa-solid fa-volume-high mr-1"></i>音声
              </button>
            </div>
            <p className="text-slate-400 text-[11px]">{ex2.ja}</p>
          </div>
        </div>
      ) : ex1 ? (
        <div className="space-y-0.5 pt-0.5">
          <p className="font-bold text-white text-[11px] leading-snug">{ex1.en}</p>
          <p className="text-slate-400 text-[11px]">{ex1.ja}</p>
        </div>
      ) : null}
    </div>
  );
}

function AiDetailsBlock({ aiData }: { aiData: WordAiExplanation }) {
  return (
    <>
      {aiData.etymology && (
        <div className="p-2.5 rounded-xl bg-[#0e121d] border border-slate-800 space-y-0.5">
          <div className="text-[10px] font-black text-amber-400 flex items-center">
            <i className="fa-solid fa-lightbulb mr-1"></i>語源・コアイメージ
          </div>
          <p className="text-slate-200 font-bold text-[11px]">{aiData.etymology}</p>
        </div>
      )}

      {aiData.nuance && (
        <div className="p-2.5 rounded-xl bg-[#0e121d] border border-slate-800 space-y-0.5">
          <div className="text-[10px] font-black text-emerald-400 flex items-center">
            <i className="fa-solid fa-scale-balanced mr-1"></i>類義語ニュアンス・使い分け
          </div>
          <p className="text-slate-200 font-bold text-[11px]">{aiData.nuance}</p>
        </div>
      )}

      {aiData.collocations && aiData.collocations.length > 0 && (
        <div className="p-2.5 rounded-xl bg-[#0e121d] border border-slate-800 space-y-1">
          <div className="text-[10px] font-black text-sky-400 flex items-center">
            <i className="fa-solid fa-link mr-1"></i>頻出コロケーション・熟語
          </div>
          <div className="space-y-0.5">
            {aiData.collocations.map((col, idx) => (
              <p key={idx} className="text-slate-200 font-bold text-[11px]">
                ・{col.phrase}（{col.meaning}）
              </p>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

export function QuizSidePanel({ currentWord, aiData, loadingAi, onTriggerAi, onRegenerateAi, onPause }: QuizSidePanelProps) {
  const relatedWords = extractRelatedWords(currentWord, aiData);
  const encoded = encodeURIComponent(currentWord.word || "");
  const weblioUrl = `https://ejje.weblio.jp/content/${encoded}`;

  const playSpeech = (text: string) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  };

  const handleWeblioClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onPause) onPause();
    window.open(weblioUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <aside
      id="synonyms-side-panel"
      className="w-[340px] shrink-0 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 p-3.5 flex flex-col space-y-2.5 max-h-[85vh] overflow-y-auto custom-scrollbar text-left select-text"
    >
      <div className="flex items-center gap-1.5 pb-2 border-b border-slate-200 dark:border-slate-800">
        <i className="fa-solid fa-diagram-project text-indigo-400 text-xs"></i>
        <h3 className="font-black text-xs text-slate-700 dark:text-slate-200">類義語・関連ニュアンス</h3>
      </div>

      <div id="synonyms-side-list" className="space-y-2 text-left">
        {/* 単語サマリーカード */}
        <div className="p-3 rounded-xl bg-[#121622] border border-slate-800">
          <div className="text-[10px] font-black text-indigo-400">
            No.{currentWord.no} ・ {currentWord.pos || ""}
          </div>
          <div className="text-base font-black text-white mt-0.5 tracking-tight">{currentWord.word}</div>
          <div className="text-sm font-bold text-slate-300 mt-0.5">{currentWord.meaning}</div>
        </div>

        {/* AI解説スロット */}
        <div id="quiz-ai-side-slot" className="pt-1">
          {loadingAi ? (
            <div className="p-3 rounded-xl bg-[#0e121d] border border-indigo-500/30 text-center text-[11px] font-bold text-indigo-300">
              <i className="fa-solid fa-spinner fa-spin mr-1.5"></i>
              Geminiが例文と語源を生成中...
            </div>
          ) : aiData ? (
            <div className="ai-word-card-root space-y-2 text-[11px] leading-relaxed">
              <AiExamplesBlock aiData={aiData} onRegenerateAi={onRegenerateAi} playSpeech={playSpeech} />
              <AiDetailsBlock aiData={aiData} />
            </div>
          ) : (
            <button
              type="button"
              onClick={onTriggerAi}
              className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 border border-indigo-500/40 text-white font-black text-sm flex items-center justify-center gap-1.5 cursor-pointer transition shadow-xs"
            >
              <i className="fa-solid fa-wand-magic-sparkles text-[10px]"></i>
              <span>AIで例文・語源を解説</span>
            </button>
          )}
        </div>

        {/* 類義語カードリスト */}
        {relatedWords.map((r, i) => (
          <div key={i} className="p-3 rounded-xl bg-[#121622] border border-slate-800/80 space-y-0.5">
            <div className="flex justify-between items-center">
              <span className="font-black text-sm text-white tracking-tight">{r.word}</span>
              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-sm bg-indigo-950/80 border border-indigo-500/30 text-indigo-400">{r.tag}</span>
            </div>
            <div className="text-xs text-slate-300 leading-tight">{r.meaning}</div>
          </div>
        ))}

        {/* 最下部 Weblioで詳細 リンク */}
        <div className="pt-2 mt-2 border-t border-slate-800 flex gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={handleWeblioClick}
            className="inline-flex items-center px-2.5 py-1 rounded-lg bg-indigo-950 hover:bg-indigo-900 border border-indigo-500/30 text-indigo-300 text-[10px] font-bold cursor-pointer transition"
          >
            <i className="fa-solid fa-arrow-up-right-from-square mr-1"></i>
            Weblioで詳細
          </button>
        </div>
      </div>
    </aside>
  );
}
