import { useState, useMemo } from "react";
import { WORDS } from "../data/words";
import { useAppStore } from "../store/useAppStore";

interface ReviewConfigViewProps {
  onBack: () => void;
}

type FilterType = "weak_unmastered" | "recent_mistake" | "low_accuracy";
type OrderRule = "mistake_count" | "cover_all" | "random";
type AnswerStyle = "choice" | "spell";

export function ReviewConfigView({ onBack }: ReviewConfigViewProps) {
  const { wordStats, startQuiz, startSpellQuiz, savedQuizConfig } = useAppStore();

  const [filterType, setFilterType] = useState<FilterType>("weak_unmastered");
  const [orderRule, setOrderRule] = useState<OrderRule>("mistake_count");
  const [direction, setDirection] = useState<string>("en_to_ja");
  const [answerStyle, setAnswerStyle] = useState<AnswerStyle>("choice");
  const [rangeStart, setRangeStart] = useState<number>(savedQuizConfig?.rangeStart ?? 1);
  const [rangeEnd, setRangeEnd] = useState<number>(savedQuizConfig?.rangeEnd ?? WORDS.length);
  const [maxCount, setMaxCount] = useState<number>(20);
  const [difficulty, setDifficulty] = useState<string>(savedQuizConfig?.difficulty ?? "basic");

  const minNo = Math.min(rangeStart, rangeEnd);
  const maxNo = Math.max(rangeStart, rangeEnd);

  const filteredWords = useMemo(() => {
    return WORDS.filter((w) => {
      if (w.no < minNo || w.no > maxNo) return false;
      const st = wordStats[String(w.no)];
      if (!st) return false;

      if (filterType === "weak_unmastered") {
        return st.wrong > 0 && !st.mastered;
      } else if (filterType === "recent_mistake") {
        return (st.lastMistakeAt ?? 0) > 0;
      } else if (filterType === "low_accuracy") {
        const total = st.correct + st.wrong;
        if (total === 0) return false;
        return st.correct / total <= 0.5;
      }
      return false;
    });
  }, [wordStats, minNo, maxNo, filterType]);

  const poolCount = filteredWords.length;

  const handleStart = () => {
    if (poolCount === 0) {
      alert("条件に合致する対象単語がありません。");
      return;
    }

    const quizOrder = orderRule === "mistake_count" ? "weak" : orderRule === "cover_all" ? "cover_all" : "random";

    const quizConfig = {
      rangeStart: minNo,
      rangeEnd: maxNo,
      order: quizOrder,
      count: Math.max(1, maxCount),
      difficulty,
    };

    if (answerStyle === "spell") {
      startSpellQuiz(quizConfig);
    } else {
      startQuiz(quizConfig);
    }
  };

  const getDiffDescription = (key: string) => {
    switch (key) {
      case "applied":
        return "制限時間5秒・ポイント1.5倍（スピード重視）";
      case "advanced":
        return "制限時間2秒・ポイント1.8倍（超即答・上級者向け）";
      case "tenpu":
        return "制限時間2秒・ポイント2.4倍（極限集中・達人向け）";
      case "kiwami":
        return "制限時間2秒・ポイント3.2倍（極限限界・最高難度）";
      case "basic":
      default:
        return "制限時間10秒・ポイント1.0倍（標準出題）";
    }
  };

  return (
    <section className="space-y-4">
      {/* 1. ヘッダー行 */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={onBack}
          className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#181d2c] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5 transition cursor-pointer"
        >
          <i className="fa-solid fa-chevron-left text-[10px]"></i>
          <span>← ホームへ戻る</span>
        </button>
        <h2 className="text-sm sm:text-base font-black text-rose-600 dark:text-rose-500 flex items-center gap-1.5">
          <i className="fa-solid fa-fire text-rose-600 dark:text-rose-500"></i>
          <span>苦手特訓・復習設定</span>
        </h2>
        <div className="px-2.5 py-1 rounded-full bg-rose-600/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-black">対象: {poolCount}語</div>
      </div>
      {/* 2. 抽出フィルター */}
      <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 space-y-2">
        <label className="text-xs font-black text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
          <i className="fa-solid fa-filter text-rose-500"></i>
          <span>抽出フィルター</span>
        </label>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setFilterType("weak_unmastered")}
            className={`py-2.5 px-2 rounded-xl border text-center transition cursor-pointer font-bold text-xs ${
              filterType === "weak_unmastered"
                ? "bg-rose-600 text-white border-rose-500 shadow-md shadow-rose-600/20 font-black"
                : "bg-white dark:bg-[#121622] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
            }`}
          >
            苦手・未定着
          </button>
          <button
            type="button"
            onClick={() => setFilterType("recent_mistake")}
            className={`py-2.5 px-2 rounded-xl border text-center transition cursor-pointer font-bold text-xs ${
              filterType === "recent_mistake"
                ? "bg-rose-600 text-white border-rose-500 shadow-md shadow-rose-600/20 font-black"
                : "bg-white dark:bg-[#121622] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
            }`}
          >
            直近ミス優先
          </button>
          <button
            type="button"
            onClick={() => setFilterType("low_accuracy")}
            className={`py-2.5 px-2 rounded-xl border text-center transition cursor-pointer font-bold text-xs ${
              filterType === "low_accuracy"
                ? "bg-rose-600 text-white border-rose-500 shadow-md shadow-rose-600/20 font-black"
                : "bg-white dark:bg-[#121622] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
            }`}
          >
            正答率50%以下
          </button>
        </div>
        <div className="text-[11px] text-slate-500 dark:text-slate-400 pl-1 pt-0.5">
          {filterType === "weak_unmastered" && "ミス履歴がある未定着単語をすべて対象にします"}
          {filterType === "recent_mistake" && "直近で間違えた記録がある単語を対象にします"}
          {filterType === "low_accuracy" && "正答率が半分以下の苦手単語を絞り込みます"}
        </div>
      </div>

      {/* 3. 周回ルール */}
      <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 space-y-2">
        <label className="text-xs font-black text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
          <i className="fa-solid fa-arrows-rotate text-rose-500"></i>
          <span>周回ルール</span>
        </label>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setOrderRule("mistake_count")}
            className={`py-2.5 px-2 rounded-xl border text-center transition cursor-pointer font-bold text-xs ${
              orderRule === "mistake_count"
                ? "bg-rose-600 text-white border-rose-500 shadow-md shadow-rose-600/20 font-black"
                : "bg-white dark:bg-[#121622] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
            }`}
          >
            弱点優先順
          </button>
          <button
            type="button"
            onClick={() => setOrderRule("cover_all")}
            className={`py-2.5 px-2 rounded-xl border text-center transition cursor-pointer font-bold text-xs ${
              orderRule === "cover_all"
                ? "bg-rose-600 text-white border-rose-500 shadow-md shadow-rose-600/20 font-black"
                : "bg-white dark:bg-[#121622] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
            }`}
          >
            完璧周回
          </button>
          <button
            type="button"
            onClick={() => setOrderRule("random")}
            className={`py-2.5 px-2 rounded-xl border text-center transition cursor-pointer font-bold text-xs ${
              orderRule === "random"
                ? "bg-rose-600 text-white border-rose-500 shadow-md shadow-rose-600/20 font-black"
                : "bg-white dark:bg-[#121622] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
            }`}
          >
            ランダム
          </button>
        </div>
        <div className="text-[11px] text-slate-500 dark:text-slate-400 pl-1 pt-0.5">
          {orderRule === "mistake_count" && "ミス回数が多い単語から優先して出題します"}
          {orderRule === "cover_all" && "未正解の単語を網羅するまで順番に周回します"}
          {orderRule === "random" && "対象単語を完全ランダムに出題します"}
        </div>
      </div>
      {/* 4. 出題方向 ＆ 解答スタイル（2カラム横並び） */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* 出題方向 */}
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 space-y-2">
          <label className="text-xs font-black text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <i className="fa-solid fa-right-left text-rose-500"></i>
            <span>出題方向</span>
          </label>
          <div className="relative">
            <select
              value={direction}
              onChange={(e) => setDirection(e.target.value)}
              className="w-full py-2.5 px-3 rounded-xl bg-white dark:bg-[#121622] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold focus:outline-none focus:border-rose-500 transition cursor-pointer appearance-none"
            >
              <option value="en_to_ja">英単語 → 日本語</option>
              <option value="ja_to_en">日本語 → 英単語</option>
            </select>
            <div className="absolute inset-y-0 right-0 flex items-center px-3 pointer-events-none text-slate-400 text-xs">
              <i className="fa-solid fa-chevron-down"></i>
            </div>
          </div>
        </div>

        {/* 解答スタイル */}
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 space-y-2">
          <label className="text-xs font-black text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <i className="fa-solid fa-gamepad text-rose-500"></i>
            <span>解答スタイル</span>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setAnswerStyle("choice")}
              className={`py-2.5 px-2 rounded-xl border text-center transition cursor-pointer ${
                answerStyle === "choice"
                  ? "bg-rose-600 text-white border-rose-500 shadow-md shadow-rose-600/20 font-black"
                  : "bg-white dark:bg-[#121622] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 font-bold hover:border-slate-300 dark:hover:border-slate-700"
              } text-xs flex items-center justify-center gap-1.5`}
            >
              <i className="fa-solid fa-list-check"></i>
              <span>4択</span>
            </button>
            <button
              type="button"
              onClick={() => setAnswerStyle("spell")}
              className={`py-2.5 px-2 rounded-xl border text-center transition cursor-pointer ${
                answerStyle === "spell"
                  ? "bg-rose-600 text-white border-rose-500 shadow-md shadow-rose-600/20 font-black"
                  : "bg-white dark:bg-[#121622] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 font-bold hover:border-slate-300 dark:hover:border-slate-700"
              } text-xs flex items-center justify-center gap-1.5`}
            >
              <i className="fa-solid fa-keyboard"></i>
              <span>打ち込み</span>
            </button>
          </div>
        </div>
      </div>

      {/* 5. 範囲 (No.) ＆ 最大出題数（2カラム横並び） */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* 範囲 (No.) */}
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 space-y-2">
          <label className="text-xs font-black text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <i className="fa-solid fa-sliders text-rose-500"></i>
            <span>範囲 (No.)</span>
          </label>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={WORDS.length}
              value={rangeStart}
              onChange={(e) => setRangeStart(Math.max(1, parseInt(e.target.value) || 1))}
              className="w-full py-2 px-3 rounded-xl bg-white dark:bg-[#121622] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold text-center focus:outline-none focus:border-rose-500"
            />
            <span className="text-xs font-bold text-slate-400">〜</span>
            <input
              type="number"
              min={1}
              max={WORDS.length}
              value={rangeEnd}
              onChange={(e) => setRangeEnd(Math.max(1, parseInt(e.target.value) || WORDS.length))}
              className="w-full py-2 px-3 rounded-xl bg-white dark:bg-[#121622] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold text-center focus:outline-none focus:border-rose-500"
            />
          </div>
        </div>

        {/* 最大出題数 */}
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 space-y-2">
          <label className="text-xs font-black text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <i className="fa-solid fa-hashtag text-rose-500"></i>
            <span>最大出題数</span>
          </label>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              value={maxCount}
              onChange={(e) => setMaxCount(Math.max(1, parseInt(e.target.value) || 1))}
              className="w-full py-2 px-3 rounded-xl bg-white dark:bg-[#121622] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold text-center focus:outline-none focus:border-rose-500"
            />
            <button
              type="button"
              onClick={() => setMaxCount(poolCount > 0 ? poolCount : WORDS.length)}
              className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold whitespace-nowrap transition cursor-pointer"
            >
              全問
            </button>
          </div>
        </div>
      </div>

      {/* 6. 難易度（5択ボタン・横並び＋下に制限時間と倍率の説明文） */}
      <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#181d2c] border border-slate-200 dark:border-slate-800 space-y-2">
        <label className="text-xs font-black text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
          <i className="fa-solid fa-gauge-high text-rose-500"></i>
          <span>難易度</span>
        </label>
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {(
            [
              { id: "basic", label: "基礎", time: "10秒" },
              { id: "applied", label: "応用", time: "5秒" },
              { id: "advanced", label: "発展", time: "2秒" },
              { id: "tenpu", label: "天賦", time: "2秒" },
              { id: "kiwami", label: "極", time: "2秒" },
            ] as const
          ).map((item) => {
            const isSelected = difficulty === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setDifficulty(item.id)}
                className={`py-2 px-1 rounded-xl border text-center transition cursor-pointer flex flex-col items-center justify-center ${
                  isSelected
                    ? "bg-rose-600 text-white border-rose-500 shadow-md shadow-rose-600/20 font-black"
                    : "bg-white dark:bg-[#121622] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 font-bold hover:border-slate-300 dark:hover:border-slate-700"
                }`}
              >
                <span className="text-xs font-black">{item.label}</span>
                <span className={`text-[10px] mt-0.5 ${isSelected ? "text-rose-100" : "text-slate-400 dark:text-slate-500"}`}>{item.time}</span>
              </button>
            );
          })}
        </div>
        <div className="text-[11px] text-slate-500 dark:text-slate-400 pl-1 pt-0.5">{getDiffDescription(difficulty)}</div>
      </div>

      {/* 7. 最下部の開始ボタン */}
      <button
        type="button"
        onClick={handleStart}
        disabled={poolCount === 0}
        className={`w-full py-4 px-4 rounded-2xl font-black text-sm sm:text-base shadow-lg flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer ${
          poolCount === 0 ? "bg-slate-300 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed shadow-none" : "bg-rose-600 hover:bg-rose-500 text-white shadow-rose-600/30"
        }`}
      >
        <span>🔥 苦手特訓を開始する！</span>
      </button>
    </section>
  );
}
