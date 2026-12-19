import { useState, useEffect } from "react";
import { useAppStore } from "../store/useAppStore";
import { isFirebaseConfigured, fetchRankings, type RankingEntry } from "../utils/firebaseClient";

interface RankingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type TabType = "weekly" | "total" | "sa";

export function RankingModal({ isOpen, onClose }: RankingModalProps) {
  const { weeklyScore, totalScore, saPersonalBest, nickname } = useAppStore();
  const [tab, setTab] = useState<TabType>("weekly");
  const [rankings, setRankings] = useState<RankingEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (isFirebaseConfigured) {
      setIsLoading(true);
      fetchRankings(tab)
        .then((data) => setRankings(data))
        .catch(() => setRankings([]))
        .finally(() => setIsLoading(false));
    } else {
      setRankings([]);
    }
  }, [isOpen, tab]);

  if (!isOpen) return null;
  const getMyScore = () => {
    if (tab === "weekly") return `${weeklyScore.toLocaleString()} pt`;
    if (tab === "total") return `${totalScore.toLocaleString()} pt`;
    return `${saPersonalBest || 0} 問`;
  };

  const getTabTitle = () => {
    if (tab === "weekly") return "週間ランキング";
    if (tab === "total") return "累計ランキング";
    return "スコアアタック（60秒）";
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-md bg-white dark:bg-[#151926] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5 relative max-h-[90vh] flex flex-col">
        {/* ヘッダー */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            <i className="fa-solid fa-trophy text-amber-500 text-lg"></i>
            <div>
              <h2 className="text-base font-black text-slate-900 dark:text-white">ランキング</h2>
              <p className="text-[10px] text-slate-400">全国の学習者とスコアを競おう</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            <i className="fa-solid fa-xmark text-sm"></i>
          </button>
        </div>

        {/* タブ切り替え */}
        <div className="flex rounded-xl bg-slate-100 dark:bg-[#1a2030] p-1 mt-3 gap-1 shrink-0 text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab("weekly")}
            className={`flex-1 py-1.5 rounded-lg transition cursor-pointer ${tab === "weekly" ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm" : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"}`}
          >
            週間
          </button>
          <button
            type="button"
            onClick={() => setTab("total")}
            className={`flex-1 py-1.5 rounded-lg transition cursor-pointer ${tab === "total" ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm" : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"}`}
          >
            累計
          </button>
          <button
            type="button"
            onClick={() => setTab("sa")}
            className={`flex-1 py-1.5 rounded-lg transition cursor-pointer ${tab === "sa" ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm" : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"}`}
          >
            スコアアタック
          </button>
        </div>

        {/* 自分のスコアカード */}
        <div className="mt-3 p-3 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50 flex items-center justify-between shrink-0">
          <div>
            <div className="text-[10px] font-bold text-indigo-500">あなたの現在のスコア</div>
            <div className="text-xs font-black text-slate-800 dark:text-white mt-0.5">{nickname || "あなた"}</div>
          </div>
          <div className="text-sm font-black text-indigo-600 dark:text-indigo-400">
            {getMyScore()}
          </div>
        </div>

        {/* ランキング本体 */}
        <div className="flex-1 overflow-y-auto mt-3 space-y-2 min-h-40">
          {isLoading ? (
            <div className="flex items-center justify-center py-10 text-xs text-slate-400">
              <i className="fa-solid fa-spinner animate-spin mr-2"></i> 読み込み中...
            </div>
          ) : !isFirebaseConfigured ? (
            <div className="text-center py-6 px-3 bg-slate-50 dark:bg-[#1a2030] rounded-2xl border border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <i className="fa-solid fa-cloud-arrow-up text-2xl text-slate-400 mb-2 block"></i>
              <p className="font-bold text-slate-700 dark:text-slate-300 mb-1">{getTabTitle()}（ローカル記録中）</p>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Firebase環境変数を設定すると、全国オンラインランキングが表示されます。現在はローカルの自己ベストが端末内に安全に記録されています。
              </p>
            </div>
          ) : rankings.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-400">
              まだランキングデータがありません。
            </div>
          ) : (
            rankings.map((entry) => (
              <div
                key={entry.uid}
                className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-[#1a2030] border border-slate-200 dark:border-slate-800 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span className={`w-6 text-center font-black ${entry.rank === 1 ? "text-amber-500 text-sm" : entry.rank === 2 ? "text-slate-400 text-sm" : entry.rank === 3 ? "text-amber-700 text-sm" : "text-slate-400"}`}>
                    {entry.rank}
                  </span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{entry.nickname}</span>
                </div>
                <span className="font-black text-indigo-500">{entry.score.toLocaleString()}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}