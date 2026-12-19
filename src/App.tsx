import { useEffect, useState } from "react";
import { useAppStore } from "./store/useAppStore";
import { AnalyticsView } from "./components/AnalyticsView";
import { ConfigView } from "./components/ConfigView";
import { ReviewConfigView } from "./components/ReviewConfigView";
import { FlashcardView } from "./components/FlashcardView";
import { HomeView } from "./components/HomeView";
import { QuizView } from "./components/QuizView";
import { WordListView } from "./components/WordListView";
import { ResultView } from "./components/ResultView";
import { WeakWordsModal } from "./components/WeakWordsModal";
import { ReferenceModal } from "./components/ReferenceModal";
import { ScoreAttackModal } from "./components/ScoreAttackModal";
import { AiPassageModal } from "./components/AiPassageModal";
import { AuthModal } from "./components/AuthModal";
import { RankingModal } from "./components/RankingModal";

export default function App() {
  const {
    savedQuizConfig,
    darkMode,
    toggleDarkMode,
    soundEnabled,
    toggleSound,
    session,
    flashcardSession,
    spellSession,
    ownerUid,
    nickname,
    startQuiz,
    startFlashcard,
    startSpellQuiz,
    exitQuiz,
    exitSpellQuiz,
    exitFlashcard,
  } = useAppStore();

  const [rangeStart, setRangeStart] = useState(savedQuizConfig.rangeStart);
  const [rangeEnd, setRangeEnd] = useState(savedQuizConfig.rangeEnd);
  const count = savedQuizConfig.count;
  const order = savedQuizConfig.order;
  const [showWordList, setShowWordList] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [configStyle, setConfigStyle] = useState<"choice" | "typing" | "flashcard">("choice");
  const [showReviewConfig, setShowReviewConfig] = useState(false);
  const [showWeakWords, setShowWeakWords] = useState(false);
  const [showReferenceModal, setShowReferenceModal] = useState(false);
  const [showScoreAttackModal, setShowScoreAttackModal] = useState(false);
  const [showAiPassageModal, setShowAiPassageModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showRankingModal, setShowRankingModal] = useState(false);
  const [aiPassageParams, setAiPassageParams] = useState<{
    mode: "weak" | "range";
    difficulty: "easy" | "normal" | "hard";
    rangeStart: number;
    rangeEnd: number;
    rangeCount: number;
  }>({
    mode: "weak",
    difficulty: "normal",
    rangeStart: 1,
    rangeEnd: 200,
    rangeCount: 10,
  });

  // 表示モード切替: auto -> mobile -> pc -> auto
  const [viewMode, setViewMode] = useState<"auto" | "mobile" | "pc">(() => {
    const saved = localStorage.getItem("target1900_layout_mode");
    if (saved === "auto" || saved === "mobile" || saved === "pc") {
      return saved;
    }
    return "auto";
  });

  useEffect(() => {
    localStorage.setItem("target1900_layout_mode", viewMode);
  }, [viewMode]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  const handleToggleViewMode = () => {
    setViewMode((prev) => {
      if (prev === "auto") return "mobile";
      if (prev === "mobile") return "pc";
      return "auto";
    });
  };

  const handleGoHome = () => {
    setShowWordList(false);
    setShowAnalytics(false);
    setShowConfig(false);
    setConfigStyle("choice");
    setShowReviewConfig(false);
    setShowWeakWords(false);
    setShowReferenceModal(false);
    setShowScoreAttackModal(false);
    setShowAiPassageModal(false);
    setShowAuthModal(false);
    setShowRankingModal(false);
    if (session) exitQuiz();
    if (spellSession) exitSpellQuiz();
    if (flashcardSession) exitFlashcard();
  };

  const containerMaxWidthClass = viewMode === "mobile" ? "w-full max-w-md mx-auto px-3" : "w-full max-w-5xl mx-auto px-3";

  // 中身（画面分岐）
  const renderContent = () => {
    // フラッシュカード結果
    if (flashcardSession?.finished) {
      return (
        <ResultView
          mode="flashcard"
          onRestart={() => startFlashcard({ rangeStart, rangeEnd, count, order })}
          onOpenConfig={() => {
            exitFlashcard();
            setConfigStyle("flashcard");
            setShowConfig(true);
          }}
          onHome={exitFlashcard}
          onReviewMistakes={() => {
            exitFlashcard();
            startFlashcard({ rangeStart, rangeEnd, order: "weak" });
          }}
        />
      );
    }

    // フラッシュカード中
    if (flashcardSession) {
      return <FlashcardView onRestart={() => startFlashcard({ rangeStart, rangeEnd, count, order })} />;
    }

    // スペル入力結果
    if (spellSession?.finished) {
      return (
        <ResultView
          mode="spell"
          onRestart={() => startSpellQuiz({ rangeStart, rangeEnd, count, order })}
          onOpenConfig={() => {
            exitSpellQuiz();
            setConfigStyle("typing");
            setShowConfig(true);
          }}
          onHome={exitSpellQuiz}
          onReviewMistakes={() => {
            exitSpellQuiz();
            startSpellQuiz({ rangeStart, rangeEnd, order: "weak" });
          }}
        />
      );
    }

    // スペル入力中
    if (spellSession) {
      return (
        <QuizView
          onBackToConfig={() => {
            setConfigStyle("typing");
            setShowConfig(true);
          }}
          onBackToHome={() => {}}
        />
      );
    }

    // クイズ結果
    if (session?.finished) {
      return (
        <ResultView
          mode="quiz"
          onRestart={() => startQuiz({ rangeStart, rangeEnd, count, order })}
          onOpenConfig={() => {
            exitQuiz();
            setConfigStyle("choice");
            setShowConfig(true);
          }}
          onHome={exitQuiz}
          onReviewMistakes={() => {
            exitQuiz();
            startQuiz({ rangeStart, rangeEnd, order: "weak" });
          }}
        />
      );
    }

    // クイズ中
    if (session) {
      return (
        <QuizView
          onBackToConfig={() => {
            setConfigStyle("choice");
            setShowConfig(true);
          }}
          onBackToHome={() => {}}
        />
      );
    }

    // 単語一覧
    if (showWordList) {
      return <WordListView onBack={() => setShowWordList(false)} />;
    }

    // 範囲別アナリティクス
    if (showAnalytics) {
      return (
        <AnalyticsView
          onBack={() => setShowAnalytics(false)}
          onSelectRange={(start, end) => {
            setRangeStart(start);
            setRangeEnd(end);
            setShowAnalytics(false);
          }}
        />
      );
    }

    // 復習専用設定
    if (showReviewConfig) {
      return <ReviewConfigView onBack={() => setShowReviewConfig(false)} />;
    }

    // 出題設定
    if (showConfig) {
      return <ConfigView initialStyle={configStyle} onBack={() => setShowConfig(false)} />;
    }

    // ホーム
    return (
      <HomeView
        onStartQuiz={() => startQuiz({ rangeStart, rangeEnd, count, order })}
        onStartFlashcard={() => {
          setConfigStyle("flashcard");
          setShowConfig(true);
        }}
        onStartSpellQuiz={() => startSpellQuiz({ rangeStart, rangeEnd, count, order })}
        onOpenScoreAttack={() => setShowScoreAttackModal(true)}
        onOpenWordList={() => setShowReferenceModal(true)}
        onOpenAnalytics={() => setShowAnalytics(true)}
        onOpenConfig={() => {
          setConfigStyle("choice");
          setShowConfig(true);
        }}
        onOpenReviewConfig={() => setShowReviewConfig(true)}
        onOpenWeakWords={() => setShowWeakWords(true)}
        onOpenAiPassage={(params) => {
          setAiPassageParams(params);
          setShowAiPassageModal(true);
        }}
      />
    );
  };

  return (
    <div className="w-full min-h-screen bg-slate-100 dark:bg-[#090b10] text-slate-800 dark:text-slate-100 flex flex-col items-center transition-colors duration-200">
      {/* 共通ヘッダー */}
      <header className="w-full bg-white/95 dark:bg-[#10131e] border-b border-slate-200 dark:border-slate-800/90 sticky top-0 z-40 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-3 py-2 flex items-center justify-between gap-1.5 w-full">
          <button type="button" onClick={handleGoHome} className="flex items-center gap-2 text-left cursor-pointer hover:opacity-80 transition">
            <div className="w-8 h-8 rounded-lg bg-indigo-600/20 border border-indigo-500/40 text-indigo-400 flex items-center justify-center shrink-0">
              <i className="fa-solid fa-book-bookmark text-sm"></i>
            </div>
            <div className="leading-tight">
              <h1 className="text-sm font-black text-slate-900 dark:text-white">ターゲット1900</h1>
              <p className="text-[10px] font-extrabold text-indigo-500">Ultimate v9.0</p>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowRankingModal(true)}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-[#181d2c] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-[11px] font-bold text-amber-500 flex items-center gap-1 transition cursor-pointer"
              title="ランキング"
            >
              <i className="fa-solid fa-trophy text-xs"></i>
              <span className="hidden sm:inline">順位</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-[#181d2c] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1 transition cursor-pointer"
            >
              <i className="fa-solid fa-user text-xs"></i>
              <span>{ownerUid ? nickname || "ユーザー" : "ログイン"}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleViewMode}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-[#181d2c] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5 transition cursor-pointer"
              title="表示幅切替（自動 / スマホ / PC）"
            >
              {viewMode === "auto" ? (
                <>
                  <i className="fa-solid fa-mobile-screen md:hidden text-xs"></i>
                  <i className="fa-solid fa-desktop hidden md:inline text-xs"></i>
                </>
              ) : (
                <i className={`fa-solid ${viewMode === "pc" ? "fa-desktop" : "fa-mobile-screen"} text-xs`}></i>
              )}
              <span>{viewMode === "auto" ? "自動" : viewMode === "mobile" ? "スマホ" : "PC"}</span>
            </button>

            <button
              type="button"
              onClick={toggleSound}
              className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-[#181d2c] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center transition cursor-pointer"
              title={soundEnabled ? "音声をオフにする" : "音声をオンにする"}
            >
              <i className={`fa-solid ${soundEnabled ? "fa-volume-high text-indigo-400" : "fa-volume-xmark text-slate-400"} text-xs`}></i>
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-[#181d2c] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center transition cursor-pointer"
              title="テーマ切替"
            >
              <i className={`fa-solid ${darkMode ? "fa-sun text-amber-400" : "fa-moon text-indigo-400"} text-xs`}></i>
            </button>
          </div>
        </div>
      </header>

      {/* メインコンテナ */}
      <main id="main-container" className={`${containerMaxWidthClass} flex-1 flex flex-col justify-center py-3 sm:py-4`}>
        <div className="bg-white dark:bg-[#121622] rounded-3xl border border-slate-200 dark:border-slate-800/90 shadow-2xl p-4 sm:p-5 space-y-3.5 relative">{renderContent()}</div>
      </main>

      <footer className="w-full text-center py-4 text-[11px] font-bold text-slate-500">英単語ターゲット1900（6訂版） 学習サポート</footer>

      <WeakWordsModal
        isOpen={showWeakWords}
        onClose={() => setShowWeakWords(false)}
        onStartQuiz={() => startQuiz({ rangeStart, rangeEnd, order: "weak", count: 20 })}
        onStartFlashcard={() => startFlashcard({ rangeStart, rangeEnd, order: "weak" })}
      />

      <ReferenceModal isOpen={showReferenceModal} onClose={() => setShowReferenceModal(false)} />

      <ScoreAttackModal isOpen={showScoreAttackModal} onClose={() => setShowScoreAttackModal(false)} />

      <AiPassageModal
        isOpen={showAiPassageModal}
        onClose={() => setShowAiPassageModal(false)}
        defaultMode={aiPassageParams.mode}
        defaultRangeStart={aiPassageParams.rangeStart}
        defaultRangeEnd={aiPassageParams.rangeEnd}
        defaultDifficulty={aiPassageParams.difficulty}
        defaultCount={aiPassageParams.rangeCount}
      />

      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />

      <RankingModal isOpen={showRankingModal} onClose={() => setShowRankingModal(false)} />
    </div>
  );
}
