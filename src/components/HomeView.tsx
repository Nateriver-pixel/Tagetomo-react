import { useState, useRef, useId, type ChangeEvent, type ReactNode } from "react";
import { WORDS } from "../data/words";
import { useAppStore } from "../store/useAppStore";
import { getRankDetails, getSeasonInfo, RANK_TIERS } from "../utils/rank";
import { generateAiPassage } from "../services/gemini";

/**
 * 音読リズム強調＆スラッシュ対応テキストレンダラー
 */
function renderPassageText(text: string, showSlash: boolean, showRhythm: boolean): ReactNode[] {
  let processed = text;
  if (!showSlash) {
    processed = processed.replace(/\s*\/\s*/g, " ");
  }

  if (!showRhythm) {
    // マーカーを除去して均一な通常テキストにする（スラッシュON時のみ控えめ表示）
    const cleaned = processed.replace(/\*\*/g, "").replace(/~/g, "").replace(/‿/g, " ");
    if (!showSlash) return [cleaned];
    return cleaned.split(/(\/)/g).map((part, idx) =>
      part === "/" ? (
        <span key={idx} className="text-indigo-400/70 mx-1">
          /
        </span>
      ) : (
        part
      ),
    );
  }

  // **強** / ~弱~ / / をトークン分割
  const parts = processed.split(/(\*\*[^*]+\*\*|~[^~]+~|\/)/g);
  return parts.map((part, idx) => {
    if (part === "/") {
      return (
        <span key={idx} className="text-indigo-400/70 mx-1">
          /
        </span>
      );
    }
    if (part.startsWith("**") && part.endsWith("**")) {
      const inner = part.slice(2, -2);
      const hasLink = inner.includes("‿");
      return (
        <strong key={idx} className={`font-black text-lg text-white${hasLink ? " tracking-tight" : ""}`}>
          {inner}
        </strong>
      );
    }
    if (part.startsWith("~") && part.endsWith("~")) {
      const inner = part.slice(1, -1);
      const hasLink = inner.includes("‿");
      return (
        <span key={idx} className={`font-light text-xs text-slate-400${hasLink ? " tracking-tight" : ""}`}>
          {inner}
        </span>
      );
    }
    if (part.includes("‿")) {
      return (
        <span key={idx} className="tracking-tight">
          {part}
        </span>
      );
    }
    return part;
  });
}

interface HomeViewProps {
  onStartQuiz: () => void;
  onStartFlashcard: () => void;
  onStartSpellQuiz: () => void;
  onOpenScoreAttack?: () => void;
  onOpenWordList: () => void;
  onOpenAnalytics: () => void;
  onOpenConfig: () => void;
  onOpenReviewConfig: () => void;
  onOpenWeakWords?: () => void;
  onOpenAiPassage?: (params: { mode: "weak" | "range"; difficulty: "easy" | "normal" | "hard"; rangeStart: number; rangeEnd: number; rangeCount: number }) => void;
}

export function HomeView({ onStartQuiz, onStartFlashcard, onOpenScoreAttack, onOpenWordList, onOpenConfig, onOpenReviewConfig, onOpenWeakWords }: HomeViewProps) {
  const {
    totalScore,
    weeklyScore,
    weeklyLearnedCount,
    totalLearnedCount,
    streakDays,
    dailyCount,
    dailyQuota,
    wordStats,
    flashWeakMap,
    statsDisplayMode,
    resetRankScore,
    resetTodaySrsReview,
    resetStatsData,
    setStatsDisplayMode,
    importBackupState,
    startQuiz,
    srsIntervals,
    saPersonalBest,
  } = useAppStore();

  const backupFileInputId = useId();

  // アコーディオン開閉ステート
  const [showWeeklyDetail, setShowWeeklyDetail] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);

  // モーダル開閉ステート
  const [showRankRulesModal, setShowRankRulesModal] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [showSrsModal, setShowSrsModal] = useState(false);
  const [showWeakModal, setShowWeakModal] = useState(false);
  const [weakModalTab, setWeakModalTab] = useState<"quiz" | "flash">("quiz");
  const [showScoreAttackModal, setShowScoreAttackModal] = useState(false);

  // SRSカスタム入力
  const [srsInput, setSrsInput] = useState((srsIntervals && srsIntervals.length > 0 ? srsIntervals : [1, 3, 7, 14, 30]).join(", "));

  // AI長文アコーディオン用状態
  const [homeAiMode, setHomeAiMode] = useState<"weak" | "range">("weak");
  const [homeAiDifficulty, setHomeAiDifficulty] = useState<"easy" | "normal" | "hard">("normal");
  const [homeAiRangeStart, setHomeAiRangeStart] = useState(1);
  const [homeAiRangeEnd, setHomeAiRangeEnd] = useState(200);
  const [homeAiRangeCount, setHomeAiRangeCount] = useState(10);
  const [homeAiShowSlash, setHomeAiShowSlash] = useState(true);
  const [homeAiShowRhythm, setHomeAiShowRhythm] = useState(true);
  const [homeAiLoading, setHomeAiLoading] = useState(false);
  const [homeAiResult, setHomeAiResult] = useState("");
  const [homeAiSelectedWords, setHomeAiSelectedWords] = useState<Array<{ no: number; word: string; meaning: string }>>([]);

  const handleGenerateHomeAiPassage = async () => {
    let pool: typeof WORDS = [];

    if (homeAiMode === "weak") {
      pool = WORDS.filter((w) => {
        const st = wordStats[String(w.no)];
        return st && st.wrong > 0 && !st.mastered;
      });
      if (pool.length === 0) {
        alert("苦手単語が登録されていません。先にクイズを実施するか、範囲指定モードをご利用ください。");
        return;
      }
    } else {
      const s = Math.max(1, homeAiRangeStart);
      const e = Math.min(WORDS.length, homeAiRangeEnd);
      pool = WORDS.filter((w) => w.no >= s && w.no <= e);
      if (pool.length === 0) {
        alert("指定範囲内に単語がありません。");
        return;
      }
    }

    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const chosen = shuffled.slice(0, Math.min(Math.max(1, homeAiRangeCount), shuffled.length)).map((w) => ({
      no: w.no,
      word: w.word,
      meaning: w.meaning,
    }));

    setHomeAiSelectedWords(chosen);
    setHomeAiLoading(true);
    setHomeAiResult("");

    try {
      // トグルを即座に切り替えられるよう、常にスラッシュ＆音読リズムマーカー付きで生成する
      const text = await generateAiPassage({
        words: chosen,
        difficulty: homeAiDifficulty,
        lengthType: "mini",
        includeSlash: true,
        includeRhythm: true,
      });
      setHomeAiResult(text);
    } catch {
      setHomeAiResult("長文の生成中にエラーが発生しました。");
    } finally {
      setHomeAiLoading(false);
    }
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  // ランク計算
  const rank = getRankDetails(totalScore);
  const { daysLeft } = getSeasonInfo();

  // 復習対象・苦手単語集計
  const now = Date.now();
  const srsDueWords = WORDS.filter((w) => {
    const st = wordStats[String(w.no)];
    return st && st.nextReviewAt > 0 && st.nextReviewAt <= now;
  });
  const bookmarkedWords = WORDS.filter((w) => !!wordStats[String(w.no)]?.bookmarked);
  const weakWords = WORDS.filter((w) => {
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

  const quotaPercent = dailyQuota > 0 ? Math.min(100, Math.round((dailyCount / dailyQuota) * 100)) : 0;

  // バックアップ保存 (JSONエクスポート)
  const handleExportBackup = () => {
    const currentState = useAppStore.getState();
    const today = new Date();
    const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const blob = new Blob([JSON.stringify(currentState, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `target1900_backup_${dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // バックアップ復元 (JSONインポート)
  const handleImportBackup = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const imported = JSON.parse(event.target?.result as string);
        if (imported && typeof imported === "object") {
          importBackupState(imported);
          alert("バックアップデータを復元しました！");
        }
      } catch {
        alert("ファイルの読み込みに失敗しました。正しいJSONファイルを選択してください。");
      }
    };
    reader.readAsText(file);
  };

  // アナリティクスグラフ用ブロック生成 (100語単位)
  const maxNo = WORDS.length > 0 ? Math.max(1900, WORDS[WORDS.length - 1].no) : 1900;
  const blocksCount = Math.ceil(maxNo / 100);
  const graphBlocks = Array.from({ length: blocksCount }, (_, b) => {
    const start = b * 100 + 1;
    const end = Math.min(maxNo, (b + 1) * 100);
    const blockWords = WORDS.filter((w) => w.no >= start && w.no <= end);
    const denom = blockWords.length || 100;

    let pct = 0;
    let labelRight = "";

    if (statsDisplayMode === "mastery") {
      let masteredCount = 0;
      for (const w of blockWords) {
        if (wordStats[String(w.no)]?.mastered) masteredCount++;
      }
      pct = Math.round((masteredCount / denom) * 100);
      labelRight = `${masteredCount}/${denom}語 (${pct}%)`;
    } else {
      let tc = 0;
      let ta = 0;
      for (const w of blockWords) {
        const st = wordStats[String(w.no)];
        if (st) {
          tc += st.correct || 0;
          ta += (st.correct || 0) + (st.wrong || 0);
        }
      }
      pct = ta > 0 ? Math.round((tc / ta) * 100) : 0;
      labelRight = ta > 0 ? `${pct}% (${tc}/${ta})` : "未挑戦";
    }

    return { start, end, pct, labelRight };
  });

  return (
    <section id="dashboard-screen" className="space-y-3">
      {/* ランク＆ポイントカード（モダンHUDデザイン） */}
      <div
        id="rank-card-container"
        className="relative overflow-hidden p-4 rounded-2xl bg-linear-to-br from-slate-50 via-white to-indigo-50/60 dark:from-[#161b2c] dark:via-[#141928] dark:to-[#1b2038] border border-slate-200/90 dark:border-indigo-500/25 shadow-lg space-y-3"
      >
        {/* 背景装飾グロー */}
        <div className="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full bg-indigo-500/10 blur-2xl"></div>

        {/* 上段：ランクバッジ ＆ アクションボタン */}
        <div className="relative flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              id="user-rank-badge"
              onClick={() => setShowRankRulesModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-200/90 dark:bg-[#23293d] text-slate-800 dark:text-white text-xs font-black whitespace-nowrap shrink-0 shadow-sm hover:brightness-110 transition cursor-pointer"
            >
              <i className="fa-solid fa-crown text-[10px]"></i>
              <span id="rank-name-text">{rank.fullName || "ビギナー クラス5"}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowRankRulesModal(true)}
              title="ランク仕様を見る"
              className="w-6 h-6 rounded-full bg-slate-200/80 dark:bg-[#23293d] hover:bg-indigo-600 hover:text-white text-slate-500 dark:text-slate-300 text-[10px] font-black flex items-center justify-center shrink-0 transition cursor-pointer"
            >
              ?
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowGuideModal(true)}
              className="px-2 py-1 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 text-[10px] font-black text-indigo-500 dark:text-indigo-300 flex items-center gap-1 transition cursor-pointer"
            >
              <i className="fa-solid fa-calculator text-[9px]"></i>
              <span>pt計算</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (window.confirm("ポイントを初期化しますか？")) {
                  resetRankScore();
                }
              }}
              className="px-2 py-1 rounded-lg bg-slate-200/80 dark:bg-[#23293d] hover:text-rose-400 text-[10px] font-bold text-slate-500 dark:text-slate-300 flex items-center gap-1 transition cursor-pointer"
            >
              <i className="fa-solid fa-rotate-left text-[9px]"></i>
              <span>初期化</span>
            </button>
          </div>
        </div>

        {/* 中段：メインポイント表示 ＆ 同期ステータス */}
        <div className="relative flex items-end justify-between gap-2 pt-0.5">
          <div>
            <div className="text-[10px] font-extrabold tracking-wider text-slate-400 uppercase">SEASON SCORE</div>
            <div id="total-score-display" className="text-2xl sm:text-3xl font-black tracking-tight tabular-nums text-slate-900 dark:text-white leading-none mt-0.5">
              {totalScore.toLocaleString()} <span className="text-xs font-extrabold text-indigo-500 dark:text-indigo-400">pt</span>
            </div>
          </div>

          <div className="text-right space-y-1">
            <div id="sync-status-badge" className="text-[11px] font-bold text-emerald-500 flex items-center justify-end gap-1.5">
              <i className="fa-solid fa-hard-drive"></i> ローカル保存
            </div>
            <div id="season-days-left" className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
              シーズン残り: {daysLeft != null ? `${daysLeft}日` : "--日"} (12/1起点)
            </div>
          </div>
        </div>

        {/* 下段：次クラスまでの進捗バー */}
        <div className="relative space-y-1.5 pt-0.5">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span id="rank-progress-pct-text" className="text-slate-500 dark:text-slate-400 font-extrabold">
              {rank.tierId === "mythic" ? "最高ランク到達" : `次のクラスまで ${Math.floor(rank.progressPct)}%`}
            </span>
            <span id="next-rank-pt" className="text-indigo-600 dark:text-indigo-400 font-black tabular-nums">
              {rank.nextPtText || "あと 600 pt"}
            </span>
          </div>
          <div className="w-full h-2.5 bg-slate-200 dark:bg-[#0e121d] rounded-full overflow-hidden p-0.5 border border-slate-300/50 dark:border-slate-800">
            <div
              id="rank-progress-bar"
              className="h-full bg-linear-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-full transition-all duration-500 shadow-[0_0_10px_rgba(99,102,241,0.5)]"
              style={{ width: `${rank.progressPct}%` }}
            ></div>
          </div>
        </div>
      </div>

      {/* 今週学んだ総単語数 ＆ 全単語辞書 */}
      <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={() => setShowWeeklyDetail(!showWeeklyDetail)} className="flex items-center gap-1.5 text-xs font-black text-slate-700 dark:text-slate-200 cursor-pointer">
            <i className="fa-regular fa-calendar text-indigo-400"></i>
            <span>学習データ詳細 (週間・累計)</span>
            <i id="weekly-chevron" className={`fa-solid fa-chevron-down text-[10px] text-slate-400 transition-transform ${showWeeklyDetail ? "rotate-180" : ""}`}></i>
          </button>
          <button
            type="button"
            onClick={onOpenWordList}
            className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <i className="fa-solid fa-book-open text-[10px]"></i>
            <span>全単語辞書</span>
          </button>
        </div>
        <div id="weekly-detail-box" className={`${showWeeklyDetail ? "" : "hidden "}pt-2 border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-2 text-center`}>
          <div className="p-2 rounded-xl bg-white dark:bg-[#121622] border border-slate-200/70 dark:border-slate-800">
            <div className="text-[10px] font-bold text-slate-400">今週の単語数</div>
            <strong id="weekly-learned-count" className="text-xs font-black text-slate-800 dark:text-white">
              {(weeklyLearnedCount || 0).toLocaleString()} 語
            </strong>
          </div>
          <div className="p-2 rounded-xl bg-white dark:bg-[#121622] border border-slate-200/70 dark:border-slate-800">
            <div className="text-[10px] font-bold text-slate-400">総合単語数</div>
            <strong id="total-learned-count" className="text-xs font-black text-emerald-400">
              {(totalLearnedCount || 0).toLocaleString()} 語
            </strong>
          </div>
          <div className="p-2 rounded-xl bg-white dark:bg-[#121622] border border-slate-200/70 dark:border-slate-800">
            <div className="text-[10px] font-bold text-slate-400">今週の獲得pt</div>
            <strong id="weekly-score-display" className="text-xs font-black text-indigo-400">
              {(weeklyScore || 0).toLocaleString()} pt
            </strong>
          </div>
        </div>
      </div>

      {/* AI長文生成機能（折りたたみアコーディオン・初期非展開） */}
      <details className="group p-3 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 space-y-2.5">
        <summary className="flex items-center justify-between cursor-pointer select-none list-none">
          <div className="flex items-center gap-1.5 text-xs font-black text-indigo-500 dark:text-indigo-400">
            <i className="fa-solid fa-wand-magic-sparkles"></i>
            <span>AI長文生成・学習</span>
          </div>
          <i className="fa-solid fa-chevron-down text-[10px] text-slate-400 transition-transform group-open:rotate-180"></i>
        </summary>
        <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          {/* ホーム画面の指定範囲・コロケーション対応AI長文生成パネル */}
          <div className="rounded-xl bg-white dark:bg-[#121622] border border-indigo-500/30 overflow-hidden p-3 space-y-3 text-left">
            <div className="flex items-center gap-1.5 text-xs font-black text-indigo-400 dark:text-indigo-300">
              <i className="fa-solid fa-sparkles"></i>
              <span>AIで長文を生成（指定範囲・コロケーション対応）</span>
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-400 block">生成モード選択</label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  id="home-ai-mode-btn-weak"
                  onClick={() => setHomeAiMode("weak")}
                  className={`py-2 px-2 rounded-xl font-black text-[11px] flex items-center justify-center gap-1 cursor-pointer ${
                    homeAiMode === "weak" ? "bg-indigo-600 text-white" : "bg-slate-100 dark:bg-[#181d2c] text-slate-600 dark:text-slate-300"
                  }`}
                >
                  <i className="fa-solid fa-fire text-[10px]"></i>
                  <span>苦手単語から</span>
                </button>
                <button
                  type="button"
                  id="home-ai-mode-btn-range"
                  onClick={() => setHomeAiMode("range")}
                  className={`py-2 px-2 rounded-xl font-black text-[11px] flex items-center justify-center gap-1 cursor-pointer ${
                    homeAiMode === "range" ? "bg-indigo-600 text-white" : "bg-slate-100 dark:bg-[#181d2c] text-slate-600 dark:text-slate-300"
                  }`}
                >
                  <i className="fa-solid fa-list-ol text-[10px]"></i>
                  <span>範囲・単語数指定</span>
                </button>
              </div>
            </div>

            {/* モードB専用設定パネル */}
            <div id="home-ai-range-config-box" className={`${homeAiMode === "range" ? "" : "hidden"} space-y-2.5 pt-1 border-t border-slate-200 dark:border-slate-800`}>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-indigo-400 flex items-center justify-between">
                  <span>出題範囲 (単語No.)</span>
                  <span className="text-slate-400">1 〜 1900</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    id="home-ai-range-start"
                    value={homeAiRangeStart}
                    onChange={(e) => setHomeAiRangeStart(Number(e.target.value))}
                    min="1"
                    max="1900"
                    className="w-full py-1.5 px-2 rounded-lg bg-slate-100 dark:bg-[#181d2c] border border-slate-300 dark:border-slate-700 font-black text-center text-xs"
                  />
                  <span className="font-black text-slate-400">〜</span>
                  <input
                    type="number"
                    id="home-ai-range-end"
                    value={homeAiRangeEnd}
                    onChange={(e) => setHomeAiRangeEnd(Number(e.target.value))}
                    min="1"
                    max="1900"
                    className="w-full py-1.5 px-2 rounded-lg bg-slate-100 dark:bg-[#181d2c] border border-slate-300 dark:border-slate-700 font-black text-center text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black text-indigo-400 flex items-center justify-between">
                  <span>抽出単語数 (1〜1900語)</span>
                  <span className="text-slate-400 font-bold">デフォルト: 10語</span>
                </label>
                <input
                  type="number"
                  id="home-ai-range-count"
                  value={homeAiRangeCount}
                  onChange={(e) => setHomeAiRangeCount(Number(e.target.value))}
                  min="1"
                  max="1900"
                  className="w-full py-1.5 px-2 rounded-lg bg-slate-100 dark:bg-[#181d2c] border border-slate-300 dark:border-slate-700 font-black text-center text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5 pt-1 border-t border-slate-200 dark:border-slate-800">
              <label className="text-[10px] font-black text-slate-400 flex items-center justify-between">
                <span>英文の難易度レベル</span>
                <span id="home-ai-diff-desc" className="text-indigo-400 font-bold">
                  英検2級〜共通テスト寸前
                </span>
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  id="home-ai-diff-btn-easy"
                  onClick={() => setHomeAiDifficulty("easy")}
                  className={`py-2 px-1.5 rounded-xl ${
                    homeAiDifficulty === "easy" ? "bg-indigo-600 text-white font-black" : "bg-slate-100 dark:bg-[#181d2c] text-slate-600 dark:text-slate-300 font-bold"
                  } text-[11px] flex flex-col items-center justify-center leading-tight cursor-pointer`}
                >
                  <span>やさしい</span>
                  <span className="text-[9px] opacity-80 mt-0.5">準2級相当</span>
                </button>
                <button
                  type="button"
                  id="home-ai-diff-btn-normal"
                  onClick={() => setHomeAiDifficulty("normal")}
                  className={`py-2 px-1.5 rounded-xl ${
                    homeAiDifficulty === "normal" ? "bg-indigo-600 text-white font-black" : "bg-slate-100 dark:bg-[#181d2c] text-slate-600 dark:text-slate-300 font-bold"
                  } text-[11px] flex flex-col items-center justify-center leading-tight cursor-pointer`}
                >
                  <span>ふつう</span>
                  <span className="text-[9px] opacity-90 mt-0.5">2級〜共テ寸前</span>
                </button>
                <button
                  type="button"
                  id="home-ai-diff-btn-hard"
                  onClick={() => setHomeAiDifficulty("hard")}
                  className={`py-2 px-1.5 rounded-xl ${
                    homeAiDifficulty === "hard" ? "bg-indigo-600 text-white font-black" : "bg-slate-100 dark:bg-[#181d2c] text-slate-600 dark:text-slate-300 font-bold"
                  } text-[11px] flex flex-col items-center justify-center leading-tight cursor-pointer`}
                >
                  <span>むずかしい</span>
                  <span className="text-[9px] opacity-80 mt-0.5">共テ〜難関私大</span>
                </button>
              </div>
            </div>

            {/* スラッシュ・音読アシストON/OFFトグル */}
            <div className="space-y-1.5 pt-1 border-t border-slate-200 dark:border-slate-800">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 cursor-pointer select-none">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">スラッシュ ( / ) を表示</span>
                  <input type="checkbox" checked={homeAiShowSlash} onChange={(e) => setHomeAiShowSlash(e.target.checked)} className="w-4 h-4 accent-indigo-600 rounded cursor-pointer" />
                </label>
                <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 cursor-pointer select-none">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">音読リズム強調（強弱・連結）</span>
                  <input type="checkbox" checked={homeAiShowRhythm} onChange={(e) => setHomeAiShowRhythm(e.target.checked)} className="w-4 h-4 accent-indigo-600 rounded cursor-pointer" />
                </label>
              </div>
            </div>

            <button
              type="button"
              disabled={homeAiLoading}
              onClick={handleGenerateHomeAiPassage}
              className="w-full py-2.5 rounded-xl bg-linear-to-r from-indigo-600 to-purple-600 hover:brightness-110 disabled:opacity-60 text-white font-black text-xs shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {homeAiLoading ? (
                <>
                  <i className="fa-solid fa-spinner fa-spin text-[11px]"></i>
                  <span>AI長文を生成中...</span>
                </>
              ) : (
                <>
                  <i className="fa-solid fa-wand-magic-sparkles text-[10px]"></i>
                  <span>AI長文生成を実行する</span>
                </>
              )}
            </button>

            {/* 抽出単語バッジ */}
            {homeAiSelectedWords.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {homeAiSelectedWords.map((w) => (
                  <span key={w.no} className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#181d2c] border border-indigo-500/30 text-indigo-500 dark:text-indigo-300 text-[10px] font-bold">
                    No.{w.no} {w.word}
                  </span>
                ))}
              </div>
            )}

            {/* 生成結果エリア（カード内直下に展開） */}
            {homeAiLoading ? (
              <div className="p-6 rounded-xl bg-slate-100 dark:bg-[#161b29] text-center space-y-2 border border-indigo-500/30">
                <div className="w-7 h-7 border-3 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
                <p className="text-xs font-black text-indigo-500 dark:text-indigo-300 animate-pulse">Gemini AIが長文を書き下ろし中...</p>
              </div>
            ) : homeAiResult ? (
              <div className="p-4 rounded-xl bg-linear-to-br from-[#161b2e] to-[#10131e] border border-indigo-500/40 text-slate-200 text-sm font-medium leading-loose whitespace-pre-wrap select-text space-y-1">
                {renderPassageText(homeAiResult, homeAiShowSlash, homeAiShowRhythm)}
              </div>
            ) : null}
          </div>
        </div>
      </details>

      {/* 連続学習 ＆ 本日のノルマ */}
      <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-black text-amber-500 shrink-0">
          <i className="fa-solid fa-fire"></i>
          <span id="streak-days-text">{streakDays || 1}日 連続学習</span>
        </div>
        <div className="flex items-center gap-2 flex-1 justify-end min-w-0">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate">
            {" "}
            本日のノルマ:{" "}
            <strong id="daily-quota-text" className="text-emerald-500">
              {dailyCount || 0}
            </strong>{" "}
            / {dailyQuota || 30}問{" "}
          </span>
          <div className="w-16 sm:w-20 h-2 bg-slate-200 dark:bg-[#23293d] rounded-full overflow-hidden shrink-0">
            <div id="daily-quota-bar" className="h-full bg-emerald-500 rounded-full transition-all duration-300" style={{ width: `${quotaPercent}%` }}></div>
          </div>
        </div>
      </div>

      {/* 中段ボタン群（2行レイアウト・コンパクト） */}
      <div className="space-y-1.5">
        {/* 1行目: 本日の復習 ＆ 苦手特訓 ＆ フラッシュ（3列） */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (srsDueWords.length === 0) {
                alert("現在、復習期限が来ている単語はありません！");
                return;
              }
              startQuiz({ order: "review", count: 30 });
            }}
            className="py-2 px-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-center shadow-sm transition active:scale-[0.98] cursor-pointer whitespace-nowrap"
          >
            <div className="font-black text-[11px] flex items-center justify-center gap-1 whitespace-nowrap">
              <i className="fa-solid fa-brain text-[10px]"></i>
              <span>本日の復習</span>
            </div>
            <div id="srs-due-badge" className="text-[9px] font-extrabold text-emerald-100 mt-0.5 whitespace-nowrap">
              {srsDueWords.length}語 期限
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenReviewConfig}
            className="py-2 px-1 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-center shadow-sm transition active:scale-[0.98] cursor-pointer whitespace-nowrap"
          >
            <div className="font-black text-[11px] flex items-center justify-center gap-1 whitespace-nowrap">
              <i className="fa-solid fa-fire text-[10px]"></i>
              <span>苦手特訓</span>
            </div>
            <div id="weak-candidate-badge" className="text-[9px] font-extrabold text-rose-100 mt-0.5 whitespace-nowrap">
              {weakWords.length}語 候補
            </div>
          </button>

          <button
            type="button"
            onClick={onStartFlashcard}
            className="py-2 px-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-center shadow-sm transition active:scale-[0.98] cursor-pointer whitespace-nowrap"
          >
            <div className="font-black text-[11px] flex items-center justify-center gap-1 whitespace-nowrap">
              <i className="fa-solid fa-clone text-[10px]"></i>
              <span>フラッシュカードモード</span>
            </div>
            <div className="text-[9px] font-extrabold text-indigo-100 mt-0.5 whitespace-nowrap">3秒タイマー</div>
          </button>
        </div>

        {/* 2行目: ★My単語帳 ＆ 弱点即復習 ＆ 今日の復習リセットゴミ箱 */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (bookmarkedWords.length === 0) {
                alert("My単語帳（★）に登録された単語がまだありません。\nクイズ中や辞書で★をタップして登録できます！");
                return;
              }
              startQuiz({ order: "bookmarked", count: bookmarkedWords.length });
            }}
            className="flex-1 py-2 px-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-center shadow-sm transition active:scale-[0.98] cursor-pointer whitespace-nowrap"
          >
            <div className="font-black text-[11px] flex items-center justify-center gap-1 whitespace-nowrap">
              <i className="fa-solid fa-star text-[10px]"></i>
              <span>My単語帳</span>
            </div>
            <div id="bookmark-count-badge" className="text-[9px] font-extrabold text-amber-100 mt-0.5 whitespace-nowrap">
              {bookmarkedWords.length}語 登録
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              if (weakWords.length === 0) {
                alert("現在、弱点候補の単語はありません！");
                return;
              }
              startQuiz({ order: "weak", count: 20 });
            }}
            className="flex-1 py-2 px-2 rounded-xl bg-rose-500/90 hover:bg-rose-600 text-white text-center shadow-sm transition active:scale-[0.98] cursor-pointer whitespace-nowrap"
          >
            <div className="font-black text-[11px] flex items-center justify-center gap-1 whitespace-nowrap">
              <i className="fa-solid fa-bolt text-[10px]"></i>
              <span id="weak-bar-label">弱点即復習 ({weakWords.length}問)</span>
            </div>
            <div className="text-[9px] font-extrabold text-rose-100 mt-0.5 whitespace-nowrap">即座に特訓</div>
          </button>

          <button
            type="button"
            onClick={() => {
              if (window.confirm("本日の復習リストをリセットしますか？")) {
                resetTodaySrsReview();
              }
            }}
            className="w-10.5 h-10.5 shrink-0 rounded-xl bg-emerald-800/80 hover:bg-emerald-900 text-emerald-100 flex items-center justify-center shadow-sm transition active:scale-[0.98] cursor-pointer"
            title="今日の復習リセット"
          >
            <i className="fa-regular fa-trash-can text-sm"></i>
          </button>
        </div>
      </div>

      {/* SRS間隔設定バー */}
      <div className="flex items-center justify-end px-1">
        <button
          type="button"
          onClick={() => setShowSrsModal(true)}
          className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#181d2c] hover:text-indigo-400 border border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-400 flex items-center gap-1 transition cursor-pointer"
        >
          <i className="fa-solid fa-sliders"></i>
          <span>SRS間隔</span>
        </button>
      </div>

      <button
        type="button"
        onClick={() => {
          if (onOpenWeakWords) {
            onOpenWeakWords();
          } else {
            setShowWeakModal(true);
          }
        }}
        className="w-full py-1.5 px-3 rounded-xl bg-slate-100 dark:bg-[#181d2c] hover:bg-slate-200 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center justify-between transition cursor-pointer"
      >
        <span className="flex items-center gap-1.5">
          <i className="fa-solid fa-list-check text-rose-400 text-[11px]"></i>
          <span>
            苦手単語を確認（4択・スペル:{" "}
            <span id="weak-check-count" className="text-rose-400 font-black">
              {weakWords.length}
            </span>
            語 / フラッシュ:{" "}
            <span id="flash-weak-check-count" className="text-indigo-400 font-black">
              {flashWeakList.length}
            </span>
            語）
          </span>
        </span>
        <i className="fa-solid fa-chevron-right text-[10px] text-slate-400"></i>
      </button>

      {/* 通常クイズ */}
      <button
        type="button"
        onClick={onOpenConfig}
        className="w-full py-3.5 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm sm:text-base shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
      >
        <i className="fa-solid fa-sliders"></i>
        <span>通常クイズ（出題設定へ進む）</span>
        <i className="fa-solid fa-arrow-right text-xs"></i>
      </button>

      {/* スコアアタック */}
      <div className="w-full p-2.5 rounded-2xl bg-linear-to-r from-amber-500 via-orange-500 to-rose-500 text-white shadow-lg flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            if (onOpenScoreAttack) {
              onOpenScoreAttack();
            } else {
              setShowScoreAttackModal(true);
            }
          }}
          className="flex-1 flex items-center gap-2.5 text-left pl-1 cursor-pointer"
        >
          <i className="fa-solid fa-bolt text-base shrink-0"></i>
          <span className="font-black text-xs sm:text-sm leading-tight">スコアアタック (公式レギュレーション)</span>
        </button>
        <button
          type="button"
          onClick={() => alert("専用ランキングはログイン後に利用可能です。")}
          className="px-2.5 py-1.5 rounded-xl bg-black/25 hover:bg-black/35 text-[10px] font-black leading-tight text-center shrink-0 cursor-pointer"
        >
          専用ランキ
          <br />
          ング
        </button>
      </div>

      {/* データ保存 / 復元 / このアプリについて */}
      <div className="grid grid-cols-3 gap-2 pt-0.5">
        <button
          type="button"
          onClick={handleExportBackup}
          className="py-2 px-2 rounded-xl bg-slate-100 dark:bg-[#181d2c] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-[11px] font-bold text-sky-500 flex items-center justify-center gap-1 cursor-pointer"
        >
          <i className="fa-solid fa-download"></i>
          <span>データ保存</span>
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="py-2 px-2 rounded-xl bg-slate-100 dark:bg-[#181d2c] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-[11px] font-bold text-emerald-500 flex items-center justify-center gap-1 cursor-pointer"
        >
          <i className="fa-solid fa-upload"></i>
          <span>復元</span>
        </button>
        <button
          type="button"
          onClick={() => setShowAboutModal(true)}
          className="py-2 px-2 rounded-xl bg-slate-100 dark:bg-[#181d2c] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-[11px] font-bold text-indigo-400 flex items-center justify-center gap-1 cursor-pointer"
        >
          <i className="fa-solid fa-circle-info"></i>
          <span>このアプリについて</span>
        </button>
        <input id={backupFileInputId} type="file" ref={fileInputRef} accept=".json" className="hidden" onChange={handleImportBackup} />
      </div>

      {/* 範囲別アナリティクス */}
      <div className="rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAnalytics(!showAnalytics)}
          className="w-full p-3 flex items-center justify-between text-xs font-black text-slate-600 dark:text-slate-300 cursor-pointer"
        >
          <span className="flex items-center gap-1.5">
            <i className="fa-solid fa-chart-column text-indigo-400"></i>
            <span>範囲別アナリティクス（タップで開閉）</span>
          </span>
          <i id="analytics-chevron" className={`fa-solid fa-chevron-down text-[10px] text-slate-400 transition-transform ${showAnalytics ? "rotate-180" : ""}`}></i>
        </button>

        <div id="analytics-body" className={`${showAnalytics ? "" : "hidden"} p-3 pt-0 space-y-2.5 border-t border-slate-200 dark:border-slate-800`}>
          <div className="flex items-center justify-between pt-2">
            <div className="flex gap-1 bg-slate-200 dark:bg-[#10131e] p-0.5 rounded-lg text-[10px] font-black">
              <button
                type="button"
                id="stats-tab-mastery"
                onClick={() => setStatsDisplayMode("mastery")}
                className={`px-2.5 py-1 rounded-md cursor-pointer ${statsDisplayMode === "mastery" ? "bg-indigo-600 text-white" : "text-slate-400"}`}
              >
                習得率
              </button>
              <button
                type="button"
                id="stats-tab-accuracy"
                onClick={() => setStatsDisplayMode("accuracy")}
                className={`px-2.5 py-1 rounded-md cursor-pointer ${statsDisplayMode === "accuracy" ? "bg-indigo-600 text-white" : "text-slate-400"}`}
              >
                正答率
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                if (window.confirm("すべての単語習得履歴・SRS予定・網羅進捗をリセットしますか？")) {
                  resetStatsData();
                }
              }}
              className="text-[10px] font-bold text-slate-400 hover:text-rose-400 cursor-pointer"
            >
              履歴リセット
            </button>
          </div>
          <div id="stats-graph-container" className="max-h-52 overflow-y-auto custom-scrollbar space-y-2 pr-1">
            {graphBlocks.map((b) => (
              <div key={b.start} className="text-[10px]">
                <div className="flex justify-between font-bold text-slate-400 mb-0.5">
                  <span>
                    No.{b.start}〜{b.end}
                  </span>
                  <span className="text-indigo-400 font-black">{b.labelRight}</span>
                </div>
                <div className="w-full bg-[#10131e] rounded-full h-1.5 overflow-hidden">
                  <div
                    className="bg-linear-to-r from-indigo-500 to-purple-500 h-full rounded-full transition-all duration-300"
                    style={{ width: `${b.pct}%`, minWidth: b.pct > 0 ? "4px" : "0px" }}
                  ></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* モーダル群 (legacy/index.html 準拠) */}
      {/* ==================================================================== */}

      {/* 1. ランク仕様モーダル */}
      {showRankRulesModal && (
        <div id="rank-rules-modal" className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#121622] rounded-3xl p-5 border border-slate-800 space-y-3.5 max-h-[88vh] flex flex-col relative">
            <button
              type="button"
              onClick={() => setShowRankRulesModal(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#1e2436] text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <i className="fa-solid fa-xmark text-xs"></i>
            </button>

            <div className="text-center space-y-1.5 pt-1 shrink-0">
              <div className="w-11 h-11 rounded-2xl bg-indigo-950/90 border border-indigo-500/30 text-indigo-400 flex items-center justify-center mx-auto text-lg">
                <i className="fa-solid fa-crown"></i>
              </div>
              <h3 className="font-black text-base sm:text-lg text-white">新・ランク＆クラス仕様（2ヶ月シーズン制）</h3>
              <p className="text-[11px] font-bold text-slate-400">12/1起点で2ヶ月ごとにリセット！クラス5→1を駆け上がろう</p>
            </div>

            <div id="rank-rules-list" className="overflow-y-auto custom-scrollbar space-y-2.5 pr-1">
              {[...RANK_TIERS].reverse().map((t) => {
                const isCurrentTier = t.id === rank.tierId;
                const cardBorder = isCurrentTier
                  ? "border-indigo-500 bg-linear-to-br from-indigo-950/60 via-[#171c2e] to-[#131726] shadow-lg shadow-indigo-500/15"
                  : "border-slate-800/90 bg-[#161b29]";
                const currentBadge = isCurrentTier ? (
                  <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-black whitespace-nowrap shrink-0 shadow-sm">
                    {rank.classNum ? `現在 クラス${rank.classNum}` : "現在到達中"}
                  </span>
                ) : null;
                const stepNote = t.id === "mythic" ? "最高位" : t.stepLabel;

                return (
                  <div key={t.id} className={`p-3.5 rounded-2xl border ${cardBorder} space-y-2 text-left transition`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black whitespace-nowrap shrink-0 shadow-sm ${t.pillCls}`}>
                          <i className="fa-solid fa-crown text-[10px]"></i>
                          <span>{t.name}</span>
                        </span>
                        {currentBadge}
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-black text-white whitespace-nowrap tabular-nums">{t.rangeText}</div>
                        <div className="text-[10px] font-bold text-indigo-400 whitespace-nowrap">{stepNote}</div>
                      </div>
                    </div>
                    <p className="text-[11px] font-bold text-slate-400 leading-relaxed">{t.desc}</p>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShowRankRulesModal(false)}
              className="w-full py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm shrink-0 cursor-pointer"
            >
              閉じる
            </button>
          </div>
        </div>
      )}

      {/* 2. pt計算・ガイドモーダル */}
      {showGuideModal && (
        <div id="guide-modal" className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#121622] rounded-3xl p-5 border border-slate-800 space-y-3.5 max-h-[88vh] flex flex-col relative">
            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#1e2436] text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <i className="fa-solid fa-xmark text-xs"></i>
            </button>

            <div className="text-center space-y-1.5 pt-1 shrink-0">
              <div className="w-11 h-11 rounded-2xl bg-indigo-950/90 border border-indigo-500/30 text-indigo-400 flex items-center justify-center mx-auto text-lg">
                <i className="fa-solid fa-calculator"></i>
              </div>
              <h3 className="font-black text-lg text-white">ポイント計算の仕組み</h3>
              <p className="text-[11px] font-bold text-slate-400">反射スピード × 難易度 × 連続コンボで高得点！</p>
            </div>

            <div className="overflow-y-auto custom-scrollbar space-y-3 text-xs pr-1">
              <div className="p-3.5 rounded-2xl bg-[#181b2e] border border-indigo-500/40 text-center space-y-1">
                <div className="text-[10px] font-bold text-slate-400">1問あたりの獲得ポイント計算式</div>
                <div className="font-black text-xs sm:text-sm text-indigo-300">速度基礎点 × 難易度倍率 × コンボ倍率 × スタイル</div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#181d2c] border border-slate-800 space-y-1.5">
                <div className="font-black text-xs text-amber-400 flex items-center gap-1.5">
                  <i className="fa-solid fa-bolt"></i> ① 解答スピード基礎点
                </div>
                <div className="flex justify-between font-bold text-[11px]">
                  <span className="text-slate-300">・2.0秒以下（神速ボーナス）</span>
                  <span className="text-indigo-400 font-black">25 pt</span>
                </div>
                <div className="flex justify-between font-bold text-[11px]">
                  <span className="text-slate-300">・2.1〜3.0秒（赤線より手前）</span>
                  <span className="text-indigo-400 font-black">15 pt</span>
                </div>
                <div className="flex justify-between font-bold text-[11px]">
                  <span className="text-slate-300">・3.1〜5.0秒（黄線より手前）</span>
                  <span className="text-sky-400 font-black">10 pt</span>
                </div>
                <div className="flex justify-between font-bold text-[11px]">
                  <span className="text-slate-300">・5.1秒以降の正解</span>
                  <span className="text-slate-400 font-black">8 pt</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-2xl bg-[#181d2c] border border-slate-800 space-y-1 text-[11px] font-bold">
                  <div className="font-black text-rose-400 mb-1">② 難易度倍率</div>
                  <div className="flex justify-between">
                    <span className="text-slate-300">基礎 (10秒):</span>
                    <span className="text-white font-black">1.0倍</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-300">応用 (5秒):</span>
                    <span className="text-white font-black">1.5倍</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-300">発展 (2秒):</span>
                    <span className="text-white font-black">1.8倍</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-300">天賦 (2秒):</span>
                    <span className="text-white font-black">2.4倍</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-300">極 (2秒):</span>
                    <span className="text-rose-400 font-black">3.2倍</span>
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-[#181d2c] border border-slate-800 space-y-1 text-[11px] font-bold">
                  <div className="font-black text-amber-400 mb-1">③ コンボ倍率</div>
                  <div className="flex justify-between">
                    <span className="text-slate-300">3連続〜:</span>
                    <span className="text-white font-black">1.1倍</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-300">11連続〜:</span>
                    <span className="text-white font-black">1.5倍</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-300">21連続〜:</span>
                    <span className="text-white font-black">2.0倍</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-300">31連続〜:</span>
                    <span className="text-white font-black">3.0倍</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-300">50連続〜:</span>
                    <span className="text-amber-400 font-black">5.0倍</span>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-emerald-950/35 border border-emerald-500/40 space-y-1.5">
                <div className="font-black text-xs text-emerald-400 flex items-center gap-1.5">
                  <i className="fa-solid fa-lightbulb"></i> 獲得ポイントの具体例
                </div>
                <p className="text-[11px] font-bold text-slate-300 leading-relaxed">難易度「応用 (1.5倍)」で11コンボ中 (1.5倍) に、2秒以下 (25pt) で即答した場合：</p>
                <div className="font-black text-xs text-emerald-400">25 × 1.5 × 1.5 = 56 pt（1問で獲得！）</div>
              </div>
            </div>

            <button type="button" onClick={() => setShowGuideModal(false)} className="w-full py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm shrink-0 cursor-pointer">
              閉じる
            </button>
          </div>
        </div>
      )}

      {/* 3. このアプリについてモーダル */}
      {showAboutModal && (
        <div id="about-modal" className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#121622] rounded-3xl p-5 border border-slate-800 space-y-3.5 max-h-[88vh] flex flex-col relative">
            <button
              type="button"
              onClick={() => setShowAboutModal(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#1e2436] text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <i className="fa-solid fa-xmark text-xs"></i>
            </button>

            <div className="text-center space-y-1.5 pt-1 shrink-0">
              <div className="w-11 h-11 rounded-2xl bg-indigo-950/90 border border-indigo-500/30 text-indigo-400 flex items-center justify-center mx-auto text-lg">
                <i className="fa-solid fa-graduation-cap"></i>
              </div>
              <h3 className="font-black text-lg text-white">このアプリについて</h3>
              <p className="text-[11px] font-bold text-slate-400">入試長文で迷わない「3秒以内の反射語彙力」を鍛える学習ツール</p>
            </div>

            <div className="overflow-y-auto custom-scrollbar space-y-3 text-left pr-1">
              <div className="p-3.5 rounded-2xl bg-[#181b2e] border border-indigo-500/40 space-y-1.5">
                <div className="font-black text-xs text-indigo-300 flex items-center gap-1.5">
                  <i className="fa-solid fa-bolt text-indigo-400"></i> コンセプト：3秒以内の即答トレーニング
                </div>
                <p className="text-[11px] font-bold text-slate-300 leading-relaxed">
                  受験英語で最も重要なのは「単語を見て意味が浮かぶまでのスピード」です。2秒・3秒以内の反射解答にボーナスを与える設計で、実戦的な処理速度を身につけます。
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#181d2c] border border-slate-800 space-y-1.5">
                <div className="font-black text-xs text-sky-400 flex items-center gap-1.5">
                  <i className="fa-solid fa-layer-group"></i> 主な学習モード
                </div>
                <ul className="space-y-1.5 text-[11px] font-bold text-slate-300 leading-relaxed">
                  <li>
                    ・<strong className="text-white">カスタム演習</strong>：範囲・品詞・4択／スペル入力・出題順を自由に設定
                  </li>
                  <li>
                    ・<strong className="text-white">忘却曲線（SRS）復習</strong>：記憶の定着度に合わせて最適なタイミングで自動出題
                  </li>
                  <li>
                    ・<strong className="text-white">スコアアタック</strong>：60秒間・問題数無制限・天賦モードで限界に挑む公式戦
                  </li>
                  <li>
                    ・<strong className="text-white">全単語リファレンス</strong>：全単語の検索・音声再生・My単語帳登録・個別テスト
                  </li>
                </ul>
              </div>
            </div>

            <button type="button" onClick={() => setShowAboutModal(false)} className="w-full py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm shrink-0 cursor-pointer">
              閉じる
            </button>
          </div>
        </div>
      )}

      {/* 4. SRS間隔設定モーダル */}
      {showSrsModal && (
        <div id="srs-config-modal" className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#121622] rounded-3xl p-5 border border-slate-800 space-y-4 relative">
            <button
              type="button"
              onClick={() => setShowSrsModal(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#1e2436] text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <i className="fa-solid fa-xmark text-xs"></i>
            </button>

            <div className="text-center space-y-1.5 pt-1">
              <div className="w-11 h-11 rounded-2xl bg-emerald-950/90 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto text-lg">
                <i className="fa-solid fa-calendar-check"></i>
              </div>
              <h3 className="font-black text-base sm:text-lg text-white">忘却曲線（SRS）間隔設定</h3>
              <p className="text-[11px] font-bold text-slate-400">連続正解したときの次回復習までの日数を設定します</p>
            </div>

            <div className="space-y-2 text-left">
              <label className="text-[11px] font-black text-slate-400 block">おすすめプリセット</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setSrsInput("1, 3, 7, 14, 30")}
                  className="p-2.5 rounded-2xl bg-[#181d2c] hover:border-emerald-500 border border-slate-800 text-center transition cursor-pointer"
                >
                  <div className="font-black text-xs text-white">標準</div>
                  <div className="text-[10px] font-bold text-slate-400 mt-0.5">1→3→7→14→30</div>
                </button>
                <button
                  type="button"
                  onClick={() => setSrsInput("1, 2, 4, 7, 14")}
                  className="p-2.5 rounded-2xl bg-[#181d2c] hover:border-emerald-500 border border-slate-800 text-center transition cursor-pointer"
                >
                  <div className="font-black text-xs text-white">短期</div>
                  <div className="text-[10px] font-bold text-slate-400 mt-0.5">1→2→4→7→14</div>
                </button>
                <button
                  type="button"
                  onClick={() => setSrsInput("1, 4, 10, 25, 60")}
                  className="p-2.5 rounded-2xl bg-[#181d2c] hover:border-emerald-500 border border-slate-800 text-center transition cursor-pointer"
                >
                  <div className="font-black text-xs text-white">長期</div>
                  <div className="text-[10px] font-bold text-slate-400 mt-0.5">1→4→10→25→60</div>
                </button>
              </div>
            </div>

            <div className="space-y-1.5 text-left">
              <label htmlFor="srs-custom-input" className="text-[11px] font-black text-slate-400 block">
                カスタム日数（半角カンマ区切り）
              </label>
              <input
                type="text"
                id="srs-custom-input"
                value={srsInput}
                onChange={(e) => setSrsInput(e.target.value)}
                placeholder="例: 1, 3, 7, 14, 30"
                className="w-full px-3.5 py-3 rounded-2xl bg-[#1e2436] border border-slate-700 focus:border-emerald-500 outline-none font-black text-sm text-white"
              />
              <p className="text-[10px] font-bold text-slate-400">※間違えた単語はステージ0（当日中に再復習）に戻ります。</p>
            </div>

            <button
              type="button"
              onClick={() => {
                const parsed = srsInput
                  .split(",")
                  .map((s) => parseInt(s.trim(), 10))
                  .filter((n) => !isNaN(n) && n > 0);
                if (parsed.length > 0) {
                  useAppStore.setState({ srsIntervals: parsed });
                  setShowSrsModal(false);
                  alert("SRS間隔を保存しました！");
                }
              }}
              className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm shadow-lg transition cursor-pointer"
            >
              この間隔で保存する
            </button>
          </div>
        </div>
      )}

      {/* 5. 苦手単語一覧モーダル */}
      {showWeakModal && (
        <div id="weak-words-modal" className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setShowWeakModal(false)}>
          <div className="w-full max-w-md bg-[#121622] border border-slate-800 rounded-3xl p-4 shadow-2xl space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <i className="fa-solid fa-fire text-rose-400 text-sm"></i>
                <h3 className="text-sm font-black text-white">苦手単語一覧</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowWeakModal(false)}
                className="w-7 h-7 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center text-xs cursor-pointer"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
            <div className="flex rounded-xl bg-slate-900/80 p-1 border border-slate-800 text-xs font-bold">
              <button
                type="button"
                id="weak-modal-tab-quiz"
                onClick={() => setWeakModalTab("quiz")}
                className={`flex-1 py-1.5 rounded-lg text-center transition cursor-pointer ${weakModalTab === "quiz" ? "bg-indigo-600 text-white font-black" : "text-slate-400 hover:text-white"}`}
              >
                4択・スペル
              </button>
              <button
                type="button"
                id="weak-modal-tab-flash"
                onClick={() => setWeakModalTab("flash")}
                className={`flex-1 py-1.5 rounded-lg text-center transition cursor-pointer ${weakModalTab === "flash" ? "bg-indigo-600 text-white font-black" : "text-slate-400 hover:text-white"}`}
              >
                フラッシュカード
              </button>
            </div>
            <div id="weak-words-modal-list" className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
              {weakModalTab === "quiz" ? (
                weakWords.length === 0 ? (
                  <div className="py-8 text-center text-xs font-bold text-slate-400">現在4択・スペルの苦手単語はありません</div>
                ) : (
                  weakWords.map((w) => {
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
                          <span className="px-2 py-0.5 rounded-lg bg-rose-500/15 text-rose-400 text-[10px] font-black">ミス {st?.wrong || 0}回</span>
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
                  const wrongCount = item.info.wrongCount || 1;
                  const streak = item.info.streak || 0;
                  const remaining = Math.max(1, 2 - streak);
                  return (
                    <div key={item.no} className="p-2.5 rounded-xl bg-[#181d2c] border border-slate-800 flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-black text-indigo-400">No.{item.no}</span>
                          <span className="text-xs font-black text-white truncate">{item.wordObj.word}</span>
                        </div>
                        <div className="text-[11px] font-bold text-slate-400 truncate mt-0.5">{item.wordObj.meaning}</div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="px-2 py-0.5 rounded-lg bg-rose-500/15 text-rose-400 text-[10px] font-black">ミス {wrongCount}回</span>
                        <span className="px-2 py-0.5 rounded-lg bg-indigo-500/15 text-indigo-400 text-[10px] font-black">あと{remaining}回で解除</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            {(weakModalTab === "quiz" ? weakWords.length > 0 : flashWeakList.length > 0) && (
              <button
                id="weak-words-modal-start-btn"
                type="button"
                onClick={() => {
                  setShowWeakModal(false);
                  if (weakModalTab === "quiz") {
                    startQuiz({ order: "weak", count: 20 });
                  } else {
                    onStartFlashcard();
                  }
                }}
                className="w-full py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-md transition cursor-pointer"
              >
                <i className="fa-solid fa-bolt"></i>
                <span id="weak-words-modal-start-btn-text">{weakModalTab === "quiz" ? "4択・スペルで復習スタート" : "フラッシュカードで復習スタート"}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* 6. スコアアタックモーダル */}
      {showScoreAttackModal && (
        <div id="score-attack-modal" className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#121622] rounded-3xl p-5 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 text-[10px] font-black">60 SECONDS OFFICIAL</span>
              <button type="button" onClick={() => setShowScoreAttackModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
            <div className="text-center space-y-1">
              <h3 className="font-black text-lg text-white">スコアアタック公式戦</h3>
              <p className="text-xs font-bold text-slate-400">No.1〜1900全範囲・60秒制限・4択・天賦(2.4倍)固定</p>
            </div>
            <div className="p-3 rounded-2xl bg-[#181d2c] border border-slate-800 flex justify-between text-xs font-black">
              <span className="text-amber-400">あなたの自己ベスト:</span>
              <span id="sa-personal-best" className="text-amber-400">
                {(saPersonalBest || 0).toLocaleString()} pt
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowScoreAttackModal(false);
                onStartQuiz();
              }}
              className="w-full py-3.5 rounded-2xl bg-linear-to-r from-amber-500 to-rose-500 text-white font-black text-sm cursor-pointer"
            >
              <i className="fa-solid fa-bolt mr-1"></i>60秒チャレンジ開始！
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
