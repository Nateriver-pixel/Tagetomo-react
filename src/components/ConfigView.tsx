import React, { useEffect, useState } from "react";
import { useAppStore } from "../store/useAppStore";

interface ConfigViewProps {
  initialStyle?: QuizStyle;
  onBack?: () => void;
  onOpenGuideModal?: () => void;
}

type Direction = "en_ja" | "ja_en";
type Order = "random" | "cover_all" | "weak_pool";
type QuizStyle = "choice" | "typing" | "flashcard";
type PosFilter = "all" | "動詞" | "名詞" | "形容詞" | "副詞";
type Difficulty = "basic" | "applied" | "advanced" | "genius" | "extreme";

interface DiffOption {
  key: Difficulty;
  label: string;
  sub: string;
  desc: string;
}

const DIFFICULTIES: DiffOption[] = [
  { key: "basic", label: "基礎", sub: "10秒/1.0倍", desc: "制限時間10秒・ポイント1.0倍（標準出題）" },
  { key: "applied", label: "応用", sub: "5秒/1.5倍", desc: "制限時間5秒・ポイント1.5倍（スピード練習）" },
  { key: "advanced", label: "発展", sub: "2秒/1.8倍", desc: "制限時間2秒・ポイント1.8倍（即答力養成）" },
  { key: "genius", label: "天賦", sub: "2秒/2.4倍", desc: "制限時間2秒・ポイント2.4倍（高難度即答）" },
  { key: "extreme", label: "極", sub: "2秒/3.2倍", desc: "制限時間2秒・ポイント3.2倍（極限チャレンジ）" },
];

export function ConfigView({ initialStyle = "choice", onBack, onOpenGuideModal }: ConfigViewProps) {
  const {
    savedQuizConfig,
    updateQuizConfig,
    showKana,
    toggleShowKana,
    coveredMap,
    coveredLapMap,
    flashCoveredMap,
    flashCoveredLapMap,
    resetCoverageRange,
    startQuiz,
    startFlashcard,
    startSpellQuiz,
    importBackupState,
  } = useAppStore();

  const [direction, setDirection] = useState<Direction>("en_ja");
  const [autoSpeech, setAutoSpeech] = useState<boolean>(true);
  const [quizStyle, setQuizStyle] = useState<QuizStyle>(initialStyle);
  const [posFilter, setPosFilter] = useState<PosFilter>("all");
  const [difficulty, setDifficulty] = useState<Difficulty>("basic");
  const [backupMsg, setBackupMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const rangeStart = savedQuizConfig.rangeStart ?? 1;
  const rangeEnd = savedQuizConfig.rangeEnd ?? 1900;
  const [rangeStartText, setRangeStartText] = useState<string>(String(rangeStart));
  const [rangeEndText, setRangeEndText] = useState<string>(String(rangeEnd));
  const count = savedQuizConfig.count ?? 10;
  const rawOrder = savedQuizConfig.order ?? "cover_all";
  const order: Order = rawOrder === "weak" ? "weak_pool" : rawOrder === "random" ? "random" : "cover_all";

  useEffect(() => {
    setRangeStartText(String(rangeStart));
  }, [rangeStart]);

  useEffect(() => {
    setRangeEndText(String(rangeEnd));
  }, [rangeEnd]);

  const clampRange = (text: string, fallback: number) => {
    if (text.trim() === "") return fallback;
    const parsed = Number(text);
    if (Number.isNaN(parsed)) return fallback;
    return Math.max(1, Math.min(1900, Math.trunc(parsed)));
  };

  const handleRangeStartBlur = () => {
    const clamped = clampRange(rangeStartText, 1);
    updateQuizConfig({ rangeStart: clamped });
    setRangeStartText(String(clamped));
  };

  const handleRangeEndBlur = () => {
    const clamped = clampRange(rangeEndText, 1900);
    updateQuizConfig({ rangeEnd: clamped });
    setRangeEndText(String(clamped));
  };

  const handleCountChange = (val: number) => {
    const clamped = Math.max(1, Math.min(1900, val));
    updateQuizConfig({ count: clamped });
  };

  const handleOrderChange = (newOrder: Order) => {
    const storeOrder = newOrder === "weak_pool" ? "weak" : newOrder;
    updateQuizConfig({ order: storeOrder });
  };

  const handleStyleChange = (style: QuizStyle) => {
    setQuizStyle(style);
    if (style === "typing" && direction !== "ja_en") {
      setDirection("ja_en");
    }
  };

  const isFlashcard = quizStyle === "flashcard";
  const activeCoveredMap = isFlashcard ? flashCoveredMap : coveredMap;
  const activeLapMap = isFlashcard ? flashCoveredLapMap : coveredLapMap;
  const rangeKey = `${rangeStart}-${rangeEnd}`;
  const coveredCount = (activeCoveredMap[rangeKey] || []).length;
  const currentLap = activeLapMap[rangeKey] || 1;
  const totalRangeCount = Math.max(0, rangeEnd - rangeStart + 1);
  const isLapCompleted = order === "cover_all" && totalRangeCount > 0 && coveredCount >= totalRangeCount;

  const handleResetCoverage = () => {
    if (window.confirm(`No.${rangeStart}〜${rangeEnd} の網羅進捗をリセットしますか？`)) {
      resetCoverageRange(rangeStart, rangeEnd, isFlashcard, false);
    }
  };

  const handleStart = () => {
    if (isLapCompleted) {
      const nextLap = currentLap + 1;
      if (!window.confirm(`この範囲を1周しました。進捗をリセットして次の周（${nextLap}周目）に進みますか？`)) {
        return;
      }
      resetCoverageRange(rangeStart, rangeEnd, isFlashcard, true);
    }

    const configToStart = {
      rangeStart,
      rangeEnd,
      count,
      order: order === "weak_pool" ? "weak" : order,
    };
    if (isFlashcard) {
      startFlashcard(configToStart);
    } else if (quizStyle === "typing") {
      startSpellQuiz(configToStart);
    } else {
      startQuiz(configToStart);
    }
  };

  const handleExportJson = () => {
    try {
      const raw = localStorage.getItem("target1900_ultimate_v9_state");
      if (!raw) {
        setBackupMsg({ type: "error", text: "エクスポートするデータが存在しません。" });
        return;
      }
      const blob = new Blob([raw], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const d = new Date();
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      link.href = url;
      link.download = `target1900_backup_${yyyy}-${mm}-${dd}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setBackupMsg({ type: "success", text: "JSONバックアップをダウンロードしました。" });
    } catch (e) {
      setBackupMsg({ type: "error", text: "エクスポートに失敗しました。" });
    }
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== "object") {
          throw new Error("不正なデータ形式です。");
        }
        importBackupState(parsed);
        setBackupMsg({ type: "success", text: "バックアップデータを正常に復元しました！" });
      } catch (err) {
        setBackupMsg({ type: "error", text: "不正なJSONバックアップファイルです。復元に失敗しました。" });
      } finally {
        e.target.value = "";
      }
    };
    reader.readAsText(file);
  };

  const currentDiff = DIFFICULTIES.find((d) => d.key === difficulty) || DIFFICULTIES[0];

  return (
    <section id="config-screen" className="space-y-3">
      {/* 画面上部ヘッダー */}
      <div className="flex items-center justify-between">
        <button type="button" onClick={onBack} className="text-xs font-bold text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer">
          <i className="fa-solid fa-arrow-left"></i> ホームへ戻る
        </button>
        <h2 className="font-black text-sm text-indigo-400">出題設定</h2>
        <button
          type="button"
          onClick={onOpenGuideModal}
          className="px-2.5 py-1 rounded-full bg-indigo-950/80 border border-indigo-500/40 text-[10px] font-black text-indigo-300 flex items-center gap-1 cursor-pointer"
        >
          <i className="fa-solid fa-circle-question"></i> 推奨設定?
        </button>
      </div>
      {/* 出題モード & 自動音声 */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 space-y-1.5">
          <label className="text-[11px] font-black text-indigo-400 flex items-center gap-1">
            {" "}
            <i className="fa-solid fa-arrows-left-right"></i> 出題モード{" "}
          </label>
          <select
            id="direction-select-home"
            value={direction}
            onChange={(e) => setDirection(e.target.value as Direction)}
            className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-[#121622] border border-slate-300 dark:border-slate-700 font-black text-xs outline-none"
          >
            <option value="en_ja">英単語 ➔ 日本語</option>
            <option value="ja_en">日本語 ➔ 英単語</option>
          </select>
        </div>

        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="text-[11px] font-black text-sky-400 flex items-center gap-1">
            <i className="fa-solid fa-volume-high"></i> 自動音声
          </div>
          <label className="flex items-center justify-between text-[11px] font-bold text-slate-600 dark:text-slate-300 cursor-pointer">
            <span>切替時に発音</span>
            <input type="checkbox" id="auto-speech-toggle" checked={autoSpeech} onChange={(e) => setAutoSpeech(e.target.checked)} className="w-4 h-4 accent-indigo-600 rounded cursor-pointer" />
          </label>
          <label className="flex items-center justify-between text-[11px] font-bold text-slate-600 dark:text-slate-300 cursor-pointer">
            <span>カタカナ読み表示</span>
            <input type="checkbox" id="kana-display-toggle" checked={showKana} onChange={toggleShowKana} className="w-4 h-4 accent-indigo-600 rounded cursor-pointer" />
          </label>
        </div>
      </div>

      {/* 出題順序・対象 */}
      <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-black text-sky-400 flex items-center gap-1">
            {" "}
            <i className="fa-solid fa-shuffle"></i> 出題順序・対象{" "}
          </span>
          <span id="order-progress-badge" className={`${order === "cover_all" ? "" : "hidden"} text-[10px] font-black px-2 py-0.5 rounded-full bg-indigo-950 text-indigo-300`}>
            {currentLap}周目・網羅済: {coveredCount}/{totalRangeCount}語
          </span>
          <button
            type="button"
            id="reset-coverage-btn"
            onClick={handleResetCoverage}
            className={`${order === "cover_all" ? "" : "hidden"} ml-1.5 px-2 py-0.5 rounded-md bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-[10px] font-black cursor-pointer`}
          >
            <i className="fa-solid fa-rotate-left mr-0.5"></i>リセット
          </button>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            id="order-btn-random"
            onClick={() => handleOrderChange("random")}
            className={`py-2 px-1.5 rounded-xl font-black text-[11px] flex items-center justify-center gap-1 cursor-pointer ${order === "random" ? "bg-indigo-600 text-white" : "bg-white dark:bg-[#22283a] text-slate-700 dark:text-slate-200 font-bold"}`}
          >
            <i className="fa-solid fa-dice"></i>
            <span>完全ランダム</span>
          </button>
          <button
            type="button"
            id="order-btn-cover_all"
            onClick={() => handleOrderChange("cover_all")}
            className={`py-2 px-1.5 rounded-xl font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer ${order === "cover_all" ? "bg-indigo-600 text-white font-black" : "bg-white dark:bg-[#22283a] text-slate-700 dark:text-slate-200"}`}
          >
            <i className="fa-solid fa-layer-group"></i>
            <span>網羅(1周)</span>
          </button>
          <button
            type="button"
            id="order-btn-weak_pool"
            onClick={() => handleOrderChange("weak_pool")}
            className={`py-2 px-1.5 rounded-xl font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer ${order === "weak_pool" ? "bg-indigo-600 text-white font-black" : "bg-white dark:bg-[#22283a] text-slate-700 dark:text-slate-200"}`}
          >
            <i className="fa-solid fa-fire text-rose-500"></i>
            <span>苦手単語</span>
          </button>
        </div>
        <p id="order-desc-text" className="text-[10px] font-bold text-slate-400">
          {order === "random" && "毎回範囲内からランダムに抽出します"}
          {order === "cover_all" && "未正解の単語を優先して1周網羅します"}
          {order === "weak_pool" && "誤答歴のある苦手単語を優先して出題します"}
        </p>
      </div>
      {/* 出題スタイル */}
      <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 space-y-2">
        <span className="text-[11px] font-black text-indigo-400 flex items-center gap-1">
          {" "}
          <i className="fa-solid fa-gamepad"></i> 出題スタイル（打ち込みは日→英専用・1.4倍）{" "}
        </span>
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            id="mode-btn-choice"
            onClick={() => handleStyleChange("choice")}
            className={`py-2.5 px-2 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer ${quizStyle === "choice" ? "bg-indigo-600 text-white font-black" : "bg-white dark:bg-[#22283a] text-slate-700 dark:text-slate-200 font-bold"}`}
          >
            <i className="fa-solid fa-list-ul"></i>
            <span>4択選択</span>
          </button>
          <button
            type="button"
            id="mode-btn-typing"
            onClick={() => handleStyleChange("typing")}
            className={`py-2.5 px-2 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer ${quizStyle === "typing" ? "bg-indigo-600 text-white font-black" : "bg-white dark:bg-[#22283a] text-slate-700 dark:text-slate-200 font-bold"}`}
          >
            <i className="fa-solid fa-keyboard"></i>
            <span>スペル打ち込み</span>
          </button>
          <button
            type="button"
            id="mode-btn-flashcard"
            onClick={() => handleStyleChange("flashcard")}
            className={`py-2.5 px-2 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer ${quizStyle === "flashcard" ? "bg-indigo-600 text-white font-black" : "bg-white dark:bg-[#22283a] text-slate-700 dark:text-slate-200 font-bold"}`}
          >
            <i className="fa-solid fa-clone"></i>
            <span>フラッシュ</span>
          </button>
        </div>
      </div>

      {/* 出題範囲 (1〜1900) */}
      <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 space-y-2.5">
        <span className="text-[11px] font-black text-indigo-400 flex items-center gap-1">
          {" "}
          <i className="fa-solid fa-list-ol"></i> 出題範囲 (1〜1900){" "}
        </span>
        <div className="flex items-center gap-2">
          <input
            type="number"
            id="range-start"
            value={rangeStartText}
            min="1"
            max="1900"
            onChange={(e) => setRangeStartText(e.target.value)}
            onBlur={handleRangeStartBlur}
            className="w-full py-2 px-3 rounded-xl bg-white dark:bg-[#121622] border border-slate-300 dark:border-slate-700 font-black text-center text-sm"
          />
          <span className="font-black text-slate-400">〜</span>
          <input
            type="number"
            id="range-end"
            value={rangeEndText}
            min="1"
            max="1900"
            onChange={(e) => setRangeEndText(e.target.value)}
            onBlur={handleRangeEndBlur}
            className="w-full py-2 px-3 rounded-xl bg-white dark:bg-[#121622] border border-slate-300 dark:border-slate-700 font-black text-center text-sm"
          />
        </div>

        <div id="config-pos-block" className="space-y-1.5 pt-1 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-[10px] font-black">
            <span className="text-indigo-400">
              <i className="fa-solid fa-filter mr-1"></i>品詞絞り込み
            </span>
            <span id="pos-filter-label" className="text-indigo-400">
              {posFilter === "all" ? "すべて" : posFilter}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1">
            <button
              type="button"
              id="pos-btn-all"
              onClick={() => setPosFilter("all")}
              className={`py-1.5 rounded-lg text-[10px] cursor-pointer ${posFilter === "all" ? "bg-indigo-600 text-white font-black" : "bg-white dark:bg-[#22283a] text-slate-600 dark:text-slate-300 font-bold"}`}
            >
              全品詞
            </button>
            <button
              type="button"
              id="pos-btn-動詞"
              onClick={() => setPosFilter("動詞")}
              className={`py-1.5 rounded-lg text-[10px] cursor-pointer ${posFilter === "動詞" ? "bg-indigo-600 text-white font-black" : "bg-white dark:bg-[#22283a] text-slate-600 dark:text-slate-300 font-bold"}`}
            >
              動詞
            </button>
            <button
              type="button"
              id="pos-btn-名詞"
              onClick={() => setPosFilter("名詞")}
              className={`py-1.5 rounded-lg text-[10px] cursor-pointer ${posFilter === "名詞" ? "bg-indigo-600 text-white font-black" : "bg-white dark:bg-[#22283a] text-slate-600 dark:text-slate-300 font-bold"}`}
            >
              名詞
            </button>
            <button
              type="button"
              id="pos-btn-形容詞"
              onClick={() => setPosFilter("形容詞")}
              className={`py-1.5 rounded-lg text-[10px] cursor-pointer ${posFilter === "形容詞" ? "bg-indigo-600 text-white font-black" : "bg-white dark:bg-[#22283a] text-slate-600 dark:text-slate-300 font-bold"}`}
            >
              形容詞
            </button>
            <button
              type="button"
              id="pos-btn-副詞"
              onClick={() => setPosFilter("副詞")}
              className={`py-1.5 rounded-lg text-[10px] cursor-pointer ${posFilter === "副詞" ? "bg-indigo-600 text-white font-black" : "bg-white dark:bg-[#22283a] text-slate-600 dark:text-slate-300 font-bold"}`}
            >
              副詞
            </button>
          </div>
        </div>
      </div>
      {/* 出題数 */}
      <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-black text-indigo-400">
            <i className="fa-regular fa-circle-question mr-1"></i>出題数
          </span>
          <div className="flex items-center gap-1">
            <input
              type="number"
              id="question-count-input"
              value={count}
              min="1"
              max="1900"
              onChange={(e) => handleCountChange(Number(e.target.value))}
              className="w-16 py-1 px-2 rounded-lg bg-white dark:bg-[#121622] border border-slate-300 dark:border-slate-700 font-black text-center text-xs"
            />
            <span className="text-xs font-bold text-slate-400">問</span>
          </div>
        </div>
        <input
          type="range"
          id="question-count-slider"
          min="10"
          max="200"
          step="5"
          value={count}
          onChange={(e) => handleCountChange(Number(e.target.value))}
          className="w-full accent-indigo-600 cursor-pointer"
        />
        <div className="grid grid-cols-5 gap-1">
          {[10, 20, 25, 50, 100].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => handleCountChange(num)}
              className={`quick-count-btn py-1.5 rounded-lg text-[10px] cursor-pointer ${count === num ? "bg-indigo-600 text-white font-black" : "bg-white dark:bg-[#22283a] text-slate-500 dark:text-slate-300 font-bold"}`}
            >
              {num}問
            </button>
          ))}
        </div>
      </div>

      {/* 難易度 */}
      {quizStyle !== "flashcard" && (
        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 space-y-2">
          <span className="text-[11px] font-black text-indigo-400 block">
            <i className="fa-solid fa-fire mr-1"></i>難易度（制限時間 / スピードボーナス対象）
          </span>
          <div id="home-diff-container" className="grid grid-cols-5 gap-1">
            {DIFFICULTIES.map((diff) => (
              <button
                key={diff.key}
                type="button"
                onClick={() => setDifficulty(diff.key)}
                className={`py-1.5 px-1 rounded-lg text-center cursor-pointer transition ${difficulty === diff.key ? "bg-indigo-600 text-white font-black" : "bg-white dark:bg-[#22283a] text-slate-600 dark:text-slate-300 font-bold"}`}
              >
                <div className="text-[10px] leading-tight">{diff.label}</div>
                <div className="text-[8px] opacity-80 leading-tight">{diff.sub}</div>
              </button>
            ))}
          </div>
          <p id="home-diff-desc" className="text-[10px] font-bold text-slate-400">
            {currentDiff.desc}
          </p>
        </div>
      )}

      {/* スタートボタン */}
      <button
        type="button"
        onClick={handleStart}
        className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm sm:text-base shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
      >
        <i className="fa-solid fa-play"></i>
        <span>この設定でスタート！</span>
      </button>

      {/* データ管理エリア (JSONエクスポート／インポート) */}
      <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 space-y-2.5">
        <span className="text-[11px] font-black text-indigo-400 flex items-center gap-1">
          <i className="fa-solid fa-database"></i> データ管理（バックアップ / 復元）
        </span>

        {backupMsg && (
          <div
            className={`p-2 rounded-xl text-xs font-bold flex items-center gap-2 ${
              backupMsg.type === "success" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30" : "bg-rose-500/10 text-rose-400 border border-rose-500/30"
            }`}
          >
            <i className={`fa-solid ${backupMsg.type === "success" ? "fa-circle-check" : "fa-circle-exclamation"}`}></i>
            <span>{backupMsg.text}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="py-2.5 px-3 rounded-xl bg-slate-200 dark:bg-[#22283a] hover:bg-indigo-600 hover:text-white text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <i className="fa-solid fa-download text-indigo-400"></i>
            <span>バックアップ保存 (JSON)</span>
          </button>

          <label className="py-2.5 px-3 rounded-xl bg-slate-200 dark:bg-[#22283a] hover:bg-indigo-600 hover:text-white text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer">
            <i className="fa-solid fa-upload text-indigo-400"></i>
            <span>データ復元 (JSON読込)</span>
            <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
          </label>
        </div>
        <p className="text-[10px] font-bold text-slate-400">学習記録や統計データをJSONファイルとして保存・復元できます。</p>
      </div>
    </section>
  );
}
