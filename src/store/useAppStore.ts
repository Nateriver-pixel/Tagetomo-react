import { create } from "zustand";
import { AppStateSchema, type AppState, type QuizConfig, type Word, type WordStat } from "../types/schemas";
import { WORDS } from "../data/words";

const STORAGE_KEY = "target1900_ultimate_v9_state";
const DAY_MS = 24 * 60 * 60 * 1000;

// 難易度ごとの制限時間とポイント倍率（schemas.ts のキー表記ゆれに安全対応）
export const getDifficultyMeta = (difficulty?: string): { timeLimit: number; multiplier: number; label: string } => {
  switch (difficulty) {
    case "applied":
    case "応用":
    case "normal":
      return { timeLimit: 5, multiplier: 1.5, label: "応用" };
    case "advanced":
    case "発展":
    case "hard":
      return { timeLimit: 2, multiplier: 1.8, label: "発展" };
    case "tenpu":
    case "genius":
    case "天賦":
      return { timeLimit: 2, multiplier: 2.4, label: "天賦" };
    case "kiwami":
    case "extreme":
    case "master":
    case "極":
      return { timeLimit: 2, multiplier: 3.2, label: "極" };
    case "basic":
    case "standard":
    case "基礎":
    default:
      return { timeLimit: 10, multiplier: 1.0, label: "基礎" };
  }
};

// デフォルトの初期ステートを Zod から生成
const createDefaultState = (): AppState => AppStateSchema.parse({});

// 今日の日付（YYYY-MM-DD）
const getTodayKey = (now = new Date()): string => {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

// 昨日の日付（YYYY-MM-DD）
const getYesterdayKey = (): string => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getTodayKey(d);
};

// localStorage から既存データを安全に読み込む
const loadInitialState = (): AppState => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    const result = AppStateSchema.safeParse(parsed);
    if (!result.success) return createDefaultState();

    const data = result.data;
    const today = getTodayKey();
    if (data.dailyKey !== today) {
      const yesterday = getYesterdayKey();
      if (data.lastStudyDate !== yesterday && data.lastStudyDate !== today && data.lastStudyDate !== "") {
        data.streakDays = 0;
      }
      data.dailyKey = today;
      data.dailyCount = 0;
    }
    return data;
  } catch {
    return createDefaultState();
  }
};

// localStorage に保存する
const saveState = (state: AppState) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error("localStorage 保存エラー:", e);
  }
};

// 配列をシャッフル（Fisher-Yates）
const shuffle = <T>(arr: T[]): T[] => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

// 4択の選択肢を作る（正解1 + ダミー3）
export const buildChoices = (target: Word): string[] => {
  const dummies = shuffle(target.wrong).slice(0, 3);
  if (dummies.length < 3) {
    const extras = shuffle(WORDS.filter((w) => w.no !== target.no))
      .map((w) => w.meaning)
      .filter((m) => m !== target.meaning && !dummies.includes(m));
    for (const m of extras) {
      if (dummies.length >= 3) break;
      dummies.push(m);
    }
  }
  return shuffle([target.meaning, ...dummies]);
};

export interface QuizSession {
  questions: Word[];
  currentIndex: number;
  choices: string[];
  selectedChoice: string | null;
  isCorrect: boolean | null;
  correctCount: number;
  combo: number;
  maxCombo: number;
  mistakes: Word[];
  finished: boolean;
  order: string;
  rangeStart: number;
  rangeEnd: number;
}

export interface FlashcardSession {
  questions: Word[];
  currentIndex: number;
  isFlipped: boolean;
  correctCount: number;
  mistakes: Word[];
  finished: boolean;
  order: string;
  rangeStart: number;
  rangeEnd: number;
}

export interface SpellSession {
  questions: Word[];
  currentIndex: number;
  userAnswer: string | null;
  isCorrect: boolean | null;
  correctCount: number;
  combo: number;
  maxCombo: number;
  mistakes: Word[];
  finished: boolean;
  order: string;
  rangeStart: number;
  rangeEnd: number;
}

interface AppStore extends AppState {
  session: QuizSession | null;
  flashcardSession: FlashcardSession | null;
  spellSession: SpellSession | null;
  spellEmptyMessage: string | null;
  startQuiz: (config?: Partial<QuizConfig>) => void;
  answerQuestion: (choice: string) => void;
  nextQuestion: () => void;
  exitQuiz: () => void;
  startSpellQuiz: (config?: Partial<QuizConfig>) => void;
  answerSpellQuestion: (answer: string) => void;
  nextSpellQuestion: () => void;
  exitSpellQuiz: () => void;
  clearSpellEmptyMessage: () => void;
  startFlashcard: (config?: Partial<QuizConfig>) => void;
  flipFlashcard: () => void;
  answerFlashcard: (known: boolean) => void;
  exitFlashcard: () => void;
  updateQuizConfig: (config: Partial<QuizConfig>) => void;
  toggleBookmark: (wordNo: number) => void;
  toggleShowKana: () => void;
  toggleDarkMode: () => void;
  toggleSound: () => void;
  resetCoverageRange: (rangeStart: number, rangeEnd: number, isFlashcard: boolean, incrementLap?: boolean) => void;
  resetRankScore: () => void;
  resetTodaySrsReview: () => void;
  resetStatsData: () => void;
  setDeviceViewMode: (mode: "auto" | "desktop" | "mobile") => void;
  setStatsDisplayMode: (mode: "mastery" | "accuracy") => void;
  updateSaPersonalBest: (score: number) => void;
  importBackupState: (imported: Partial<AppState>) => void;
}

const initialState = loadInitialState();

export const useAppStore = create<AppStore>((set, get) => ({
  ...initialState,
  session: null,
  flashcardSession: null,
  spellSession: null,
  spellEmptyMessage: null,

  updateQuizConfig: (config) => {
    set((state) => {
      const savedQuizConfig = { ...state.savedQuizConfig, ...config };
      const next: AppState = { ...extractAppState(state), savedQuizConfig };
      saveState(next);
      return { savedQuizConfig };
    });
  },

  startQuiz: (overrideConfig) => {
    const state = get();
    const config: QuizConfig = {
      ...state.savedQuizConfig,
      ...overrideConfig,
    };

    const start = Math.max(1, config.rangeStart);
    const end = Math.min(WORDS.length, config.rangeEnd);
    let pool = WORDS.filter((w) => w.no >= start && w.no <= end);

    let nextCoveredMap = state.coveredMap;
    let nextCoveredLapMap = state.coveredLapMap;

    if (config.order === "weak") {
      const weakPool = pool.filter((w) => {
        const st = state.wordStats[String(w.no)];
        return st && st.wrong > 0 && !st.mastered;
      });
      if (weakPool.length === 0) {
        alert("指定範囲に苦手単語がありません。");
        return;
      }
      pool = weakPool;
    } else if (config.order === "bookmarked") {
      const bmPool = pool.filter((w) => state.wordStats[String(w.no)]?.bookmarked);
      if (bmPool.length === 0) {
        alert("指定範囲にブックマークされた単語がありません。");
        return;
      }
      pool = bmPool;
    } else if (config.order === "review") {
      const now = Date.now();
      const reviewPool = pool.filter((w) => {
        const st = state.wordStats[String(w.no)];
        return st && st.nextReviewAt > 0 && st.nextReviewAt <= now;
      });
      if (reviewPool.length === 0) {
        alert("復習対象の単語がありません。");
        return;
      }
      pool = reviewPool;
    } else if (config.order === "cover_all") {
      const rangeKey = `${start}-${end}`;
      const coveredSet = new Set(state.coveredMap[rangeKey] || []);
      const uncovered = pool.filter((w) => !coveredSet.has(w.no));
      if (uncovered.length === 0 && pool.length > 0) {
        nextCoveredMap = { ...state.coveredMap, [rangeKey]: [] };
        nextCoveredLapMap = {
          ...state.coveredLapMap,
          [rangeKey]: (state.coveredLapMap[rangeKey] || 1) + 1,
        };
      } else {
        pool = uncovered;
      }
    }

    if (config.order !== "sequential") {
      pool = shuffle(pool);
    }

    const questions = pool.slice(0, Math.min(config.count, pool.length));
    if (questions.length === 0) return;

    const updated = {
      ...extractAppState(state),
      savedQuizConfig: config,
      coveredMap: nextCoveredMap,
      coveredLapMap: nextCoveredLapMap,
    };
    saveState(updated);

    set({
      savedQuizConfig: config,
      coveredMap: nextCoveredMap,
      coveredLapMap: nextCoveredLapMap,
      session: {
        questions,
        currentIndex: 0,
        choices: buildChoices(questions[0]),
        selectedChoice: null,
        isCorrect: null,
        correctCount: 0,
        combo: 0,
        maxCombo: 0,
        mistakes: [],
        finished: false,
        order: config.order,
        rangeStart: start,
        rangeEnd: end,
      },
    });
  },

  answerQuestion: (choice) => {
    const state = get();
    const session = state.session;
    if (!session || session.selectedChoice !== null) return;

    const current = session.questions[session.currentIndex];
    const isCorrect = choice === current.meaning;
    const key = String(current.no);

    const prevStat: WordStat = state.wordStats[key] ?? {
      correct: 0,
      wrong: 0,
      streak: 0,
      mastered: false,
      lastMistakeAt: 0,
      nextReviewAt: 0,
      bookmarked: false,
    };

    const now = Date.now();
    const nextStreak = isCorrect ? prevStat.streak + 1 : 0;
    const intervals = state.srsIntervals.length > 0 ? state.srsIntervals : [1, 2, 4, 7, 14];
    const stepDays = intervals[Math.min(intervals.length - 1, Math.max(0, nextStreak - 1))] || 1;
    const nextReviewAt = isCorrect ? now + stepDays * DAY_MS : now;

    const nextStat: WordStat = {
      ...prevStat,
      correct: prevStat.correct + (isCorrect ? 1 : 0),
      wrong: prevStat.wrong + (isCorrect ? 0 : 1),
      streak: nextStreak,
      mastered: isCorrect ? nextStreak >= 2 : false,
      lastMistakeAt: isCorrect ? prevStat.lastMistakeAt : now,
      nextReviewAt,
    };

    const today = getTodayKey();
    const yesterday = getYesterdayKey();
    let nextStreakDays = state.streakDays;
    if (state.lastStudyDate !== today) {
      nextStreakDays = state.lastStudyDate === yesterday ? (state.streakDays || 0) + 1 : 1;
    }

    let nextCoveredMap = state.coveredMap;
    if (isCorrect && session.order === "cover_all") {
      const rangeKey = `${session.rangeStart}-${session.rangeEnd}`;
      const prevCovered = state.coveredMap[rangeKey] || [];
      if (!prevCovered.includes(current.no)) {
        nextCoveredMap = {
          ...state.coveredMap,
          [rangeKey]: [...prevCovered, current.no],
        };
      }
    }

    const dailyCount = state.dailyKey === today ? state.dailyCount + 1 : 1;
    const nextCombo = isCorrect ? session.combo + 1 : 0;
    const nextMaxCombo = Math.max(session.maxCombo, nextCombo);
    const { multiplier } = getDifficultyMeta(state.savedQuizConfig.difficulty);
    const gainedScore = isCorrect ? Math.round((10 + Math.min(nextCombo, 10)) * multiplier) : 0;

    const nextMistakes = isCorrect ? session.mistakes : session.mistakes.some((m) => m.no === current.no) ? session.mistakes : [...session.mistakes, current];

    const nextWordStats = { ...state.wordStats, [key]: nextStat };
    const nextAppState: AppState = {
      ...extractAppState(state),
      wordStats: nextWordStats,
      coveredMap: nextCoveredMap,
      totalScore: state.totalScore + gainedScore,
      weeklyScore: state.weeklyScore + gainedScore,
      totalLearnedCount: state.totalLearnedCount + 1,
      weeklyLearnedCount: state.weeklyLearnedCount + 1,
      dailyKey: today,
      dailyCount,
      streakDays: nextStreakDays,
      lastStudyDate: today,
    };

    saveState(nextAppState);

    set({
      ...nextAppState,
      session: {
        ...session,
        selectedChoice: choice,
        isCorrect,
        correctCount: session.correctCount + (isCorrect ? 1 : 0),
        combo: nextCombo,
        maxCombo: nextMaxCombo,
        mistakes: nextMistakes,
      },
    });
  },

  nextQuestion: () => {
    const session = get().session;
    if (!session) return;

    const nextIdx = session.currentIndex + 1;
    if (nextIdx >= session.questions.length) {
      set({ session: { ...session, finished: true } });
      return;
    }

    set({
      session: {
        ...session,
        currentIndex: nextIdx,
        choices: buildChoices(session.questions[nextIdx]),
        selectedChoice: null,
        isCorrect: null,
      },
    });
  },

  exitQuiz: () => set({ session: null }),

  clearSpellEmptyMessage: () => set({ spellEmptyMessage: null }),

  startSpellQuiz: (overrideConfig) => {
    const state = get();
    const config: QuizConfig = {
      ...state.savedQuizConfig,
      ...overrideConfig,
    };

    const start = Math.max(1, config.rangeStart);
    const end = Math.min(WORDS.length, config.rangeEnd);
    let pool = WORDS.filter((w) => w.no >= start && w.no <= end);

    let nextCoveredMap = state.coveredMap;
    let nextCoveredLapMap = state.coveredLapMap;

    if (config.order === "weak") {
      const weakPool = pool.filter((w) => {
        const st = state.wordStats[String(w.no)];
        return st && st.wrong > 0 && !st.mastered;
      });
      if (weakPool.length === 0) {
        set({ spellEmptyMessage: "指定範囲に苦手単語がありません。" });
        return;
      }
      pool = weakPool;
    } else if (config.order === "bookmarked") {
      const bmPool = pool.filter((w) => state.wordStats[String(w.no)]?.bookmarked);
      if (bmPool.length === 0) {
        set({ spellEmptyMessage: "指定範囲にブックマークされた単語がありません。" });
        return;
      }
      pool = bmPool;
    } else if (config.order === "review") {
      const now = Date.now();
      const reviewPool = pool.filter((w) => {
        const st = state.wordStats[String(w.no)];
        return st && st.nextReviewAt > 0 && st.nextReviewAt <= now;
      });
      if (reviewPool.length === 0) {
        set({ spellEmptyMessage: "現在、復習期限が到来している単語はありません。" });
        return;
      }
      pool = reviewPool;
    } else if (config.order === "cover_all") {
      const rangeKey = `${start}-${end}`;
      const coveredSet = new Set(state.coveredMap[rangeKey] || []);
      const uncovered = pool.filter((w) => !coveredSet.has(w.no));
      if (uncovered.length === 0 && pool.length > 0) {
        nextCoveredMap = { ...state.coveredMap, [rangeKey]: [] };
        nextCoveredLapMap = {
          ...state.coveredLapMap,
          [rangeKey]: (state.coveredLapMap[rangeKey] || 1) + 1,
        };
      } else {
        pool = uncovered;
      }
    }

    if (config.order !== "sequential") {
      pool = shuffle(pool);
    }

    const questions = pool.slice(0, Math.min(config.count, pool.length));
    if (questions.length === 0) {
      set({ spellEmptyMessage: "出題できる単語がありません。" });
      return;
    }

    const updated = {
      ...extractAppState(state),
      savedQuizConfig: config,
      coveredMap: nextCoveredMap,
      coveredLapMap: nextCoveredLapMap,
    };
    saveState(updated);

    set({
      savedQuizConfig: config,
      coveredMap: nextCoveredMap,
      coveredLapMap: nextCoveredLapMap,
      spellEmptyMessage: null,
      spellSession: {
        questions,
        currentIndex: 0,
        userAnswer: null,
        isCorrect: null,
        correctCount: 0,
        combo: 0,
        maxCombo: 0,
        mistakes: [],
        finished: false,
        order: config.order,
        rangeStart: start,
        rangeEnd: end,
      },
    });
  },

  answerSpellQuestion: (answer) => {
    const state = get();
    const spellSession = state.spellSession;
    if (!spellSession || spellSession.userAnswer !== null) return;

    const trimmed = answer.trim();
    const current = spellSession.questions[spellSession.currentIndex];
    // 空文字（タイムアウト含む）は不正解として処理する
    const isCorrect = trimmed.length > 0 && trimmed.toLowerCase() === current.word.trim().toLowerCase();
    const key = String(current.no);

    const prevStat: WordStat = state.wordStats[key] ?? {
      correct: 0,
      wrong: 0,
      streak: 0,
      mastered: false,
      lastMistakeAt: 0,
      nextReviewAt: 0,
      bookmarked: false,
    };

    const now = Date.now();
    const nextStreak = isCorrect ? prevStat.streak + 1 : 0;
    const intervals = state.srsIntervals.length > 0 ? state.srsIntervals : [1, 2, 4, 7, 14];
    const stepDays = intervals[Math.min(intervals.length - 1, Math.max(0, nextStreak - 1))] || 1;
    const nextReviewAt = isCorrect ? now + stepDays * DAY_MS : now;

    const nextStat: WordStat = {
      ...prevStat,
      correct: prevStat.correct + (isCorrect ? 1 : 0),
      wrong: prevStat.wrong + (isCorrect ? 0 : 1),
      streak: nextStreak,
      mastered: isCorrect ? nextStreak >= 2 : false,
      lastMistakeAt: isCorrect ? prevStat.lastMistakeAt : now,
      nextReviewAt,
    };

    const today = getTodayKey();
    const yesterday = getYesterdayKey();
    let nextStreakDays = state.streakDays;
    if (state.lastStudyDate !== today) {
      nextStreakDays = state.lastStudyDate === yesterday ? (state.streakDays || 0) + 1 : 1;
    }

    let nextCoveredMap = state.coveredMap;
    if (isCorrect && spellSession.order === "cover_all") {
      const rangeKey = `${spellSession.rangeStart}-${spellSession.rangeEnd}`;
      const prevCovered = state.coveredMap[rangeKey] || [];
      if (!prevCovered.includes(current.no)) {
        nextCoveredMap = {
          ...state.coveredMap,
          [rangeKey]: [...prevCovered, current.no],
        };
      }
    }

    const dailyCount = state.dailyKey === today ? state.dailyCount + 1 : 1;
    const nextCombo = isCorrect ? spellSession.combo + 1 : 0;
    const nextMaxCombo = Math.max(spellSession.maxCombo, nextCombo);
    const { multiplier } = getDifficultyMeta(state.savedQuizConfig.difficulty);
    // スペル入力は1.4倍ボーナス込み
    const gainedScore = isCorrect ? Math.round((10 + Math.min(nextCombo, 10)) * multiplier * 1.4) : 0;

    const nextWordStats = { ...state.wordStats, [key]: nextStat };
    const nextAppState: AppState = {
      ...extractAppState(state),
      wordStats: nextWordStats,
      coveredMap: nextCoveredMap,
      totalScore: state.totalScore + gainedScore,
      weeklyScore: state.weeklyScore + gainedScore,
      totalLearnedCount: state.totalLearnedCount + 1,
      weeklyLearnedCount: state.weeklyLearnedCount + 1,
      dailyKey: today,
      dailyCount,
      streakDays: nextStreakDays,
      lastStudyDate: today,
    };

    saveState(nextAppState);

    set({
      ...nextAppState,
      spellSession: {
        ...spellSession,
        userAnswer: trimmed || "__TIMEOUT__",
        isCorrect,
        correctCount: spellSession.correctCount + (isCorrect ? 1 : 0),
        combo: nextCombo,
        maxCombo: nextMaxCombo,
        mistakes: isCorrect ? spellSession.mistakes : [...spellSession.mistakes, current],
      },
    });
  },

  nextSpellQuestion: () => {
    const spellSession = get().spellSession;
    if (!spellSession) return;

    const nextIdx = spellSession.currentIndex + 1;
    if (nextIdx >= spellSession.questions.length) {
      set({ spellSession: { ...spellSession, finished: true } });
      return;
    }

    set({
      spellSession: {
        ...spellSession,
        currentIndex: nextIdx,
        userAnswer: null,
        isCorrect: null,
      },
    });
  },

  exitSpellQuiz: () => set({ spellSession: null }),

  startFlashcard: (overrideConfig) => {
    const state = get();
    const config: QuizConfig = {
      ...state.savedQuizConfig,
      ...overrideConfig,
    };

    const start = Math.max(1, config.rangeStart);
    const end = Math.min(WORDS.length, config.rangeEnd);
    let pool = WORDS.filter((w) => w.no >= start && w.no <= end);

    let nextFlashCoveredMap = state.flashCoveredMap;
    let nextFlashCoveredLapMap = state.flashCoveredLapMap;

    if (config.order === "weak") {
      const weakPool = pool.filter((w) => !!state.flashWeakMap[String(w.no)]);
      if (weakPool.length === 0) {
        alert("苦手単語が指定範囲内にありません");
        return;
      }
      pool = weakPool;
    } else if (config.order === "bookmarked") {
      const bmPool = pool.filter((w) => state.wordStats[String(w.no)]?.bookmarked);
      if (bmPool.length === 0) {
        alert("ブックマークされた単語が指定範囲内にありません");
        return;
      }
      pool = bmPool;
    } else if (config.order === "review") {
      const now = Date.now();
      const reviewPool = pool.filter((w) => {
        const st = state.wordStats[String(w.no)];
        return st && st.nextReviewAt > 0 && st.nextReviewAt <= now;
      });
      if (reviewPool.length === 0) {
        alert("復習対象の単語がありません");
        return;
      }
      pool = reviewPool;
    } else if (config.order === "cover_all") {
      const rangeKey = `${start}-${end}`;
      const coveredSet = new Set(state.flashCoveredMap[rangeKey] || []);
      const uncovered = pool.filter((w) => !coveredSet.has(w.no));
      if (uncovered.length === 0 && pool.length > 0) {
        nextFlashCoveredMap = { ...state.flashCoveredMap, [rangeKey]: [] };
        nextFlashCoveredLapMap = {
          ...state.flashCoveredLapMap,
          [rangeKey]: (state.flashCoveredLapMap[rangeKey] || 1) + 1,
        };
      } else {
        pool = uncovered;
      }
    }

    if (config.order !== "sequential") {
      pool = shuffle(pool);
    }

    const questions = pool.slice(0, Math.min(config.count, pool.length));
    if (questions.length === 0) return;

    const updated = {
      ...extractAppState(state),
      savedQuizConfig: config,
      flashCoveredMap: nextFlashCoveredMap,
      flashCoveredLapMap: nextFlashCoveredLapMap,
    };
    saveState(updated);

    set({
      savedQuizConfig: config,
      flashCoveredMap: nextFlashCoveredMap,
      flashCoveredLapMap: nextFlashCoveredLapMap,
      flashcardSession: {
        questions,
        currentIndex: 0,
        isFlipped: false,
        correctCount: 0,
        mistakes: [],
        finished: false,
        order: config.order,
        rangeStart: start,
        rangeEnd: end,
      },
    });
  },

  flipFlashcard: () => {
    set((state) => {
      if (!state.flashcardSession || state.flashcardSession.finished) return state;
      return {
        flashcardSession: {
          ...state.flashcardSession,
          isFlipped: !state.flashcardSession.isFlipped,
        },
      };
    });
  },

  answerFlashcard: (known) => {
    const state = get();
    const fc = state.flashcardSession;
    if (!fc || fc.finished) return;

    const current = fc.questions[fc.currentIndex];
    if (!current) return;

    const key = String(current.no);
    const nextFlashWeakMap = { ...state.flashWeakMap };
    let nextMistakes = fc.mistakes;

    if (known) {
      if (nextFlashWeakMap[key]) {
        const nextStreak = (nextFlashWeakMap[key].streak || 0) + 1;
        if (nextStreak >= 2) {
          delete nextFlashWeakMap[key];
        } else {
          nextFlashWeakMap[key] = { ...nextFlashWeakMap[key], streak: nextStreak };
        }
      }
    } else {
      const prev = nextFlashWeakMap[key];
      nextFlashWeakMap[key] = {
        streak: 0,
        wrongCount: (prev?.wrongCount || 0) + 1,
        lastMistakeAt: Date.now(),
      };
      if (!fc.mistakes.some((m) => m.no === current.no)) {
        nextMistakes = [...fc.mistakes, current];
      }
    }

    let nextFlashCoveredMap = state.flashCoveredMap;
    if (known && fc.order === "cover_all") {
      const rangeKey = `${fc.rangeStart}-${fc.rangeEnd}`;
      const prevCovered = state.flashCoveredMap[rangeKey] || [];
      if (!prevCovered.includes(current.no)) {
        nextFlashCoveredMap = {
          ...state.flashCoveredMap,
          [rangeKey]: [...prevCovered, current.no],
        };
      }
    }

    const today = getTodayKey();
    const yesterday = getYesterdayKey();
    let nextStreakDays = state.streakDays;
    if (state.lastStudyDate !== today) {
      nextStreakDays = state.lastStudyDate === yesterday ? (state.streakDays || 0) + 1 : 1;
    }
    const dailyCount = state.dailyKey === today ? state.dailyCount + 1 : 1;

    const nextAppState: AppState = {
      ...extractAppState(state),
      flashWeakMap: nextFlashWeakMap,
      flashCoveredMap: nextFlashCoveredMap,
      totalLearnedCount: state.totalLearnedCount + 1,
      weeklyLearnedCount: state.weeklyLearnedCount + 1,
      dailyKey: today,
      dailyCount,
      streakDays: nextStreakDays,
      lastStudyDate: today,
    };
    saveState(nextAppState);

    const nextIdx = fc.currentIndex + 1;
    const finished = nextIdx >= fc.questions.length;

    set({
      ...nextAppState,
      flashcardSession: {
        ...fc,
        currentIndex: finished ? fc.currentIndex : nextIdx,
        isFlipped: false,
        correctCount: fc.correctCount + (known ? 1 : 0),
        mistakes: nextMistakes,
        finished,
      },
    });
  },

  exitFlashcard: () => set({ flashcardSession: null }),

  toggleBookmark: (wordNo) => {
    const state = get();
    const key = String(wordNo);
    const prevStat: WordStat = state.wordStats[key] ?? {
      correct: 0,
      wrong: 0,
      streak: 0,
      mastered: false,
      lastMistakeAt: 0,
      nextReviewAt: 0,
      bookmarked: false,
    };
    const nextWordStats = {
      ...state.wordStats,
      [key]: { ...prevStat, bookmarked: !prevStat.bookmarked },
    };
    const nextAppState: AppState = { ...extractAppState(state), wordStats: nextWordStats };
    saveState(nextAppState);
    set({ wordStats: nextWordStats });
  },

  toggleShowKana: () => {
    const state = get();
    const showKana = !state.showKana;
    const nextAppState: AppState = { ...extractAppState(state), showKana };
    saveState(nextAppState);
    set({ showKana });
  },

  toggleDarkMode: () => {
    const state = get();
    const darkMode = !state.darkMode;
    const nextAppState: AppState = { ...extractAppState(state), darkMode };
    saveState(nextAppState);
    set({ darkMode });
  },

  toggleSound: () => {
    const state = get();
    const soundEnabled = !state.soundEnabled;
    const nextAppState: AppState = { ...extractAppState(state), soundEnabled };
    saveState(nextAppState);
    set({ soundEnabled });
  },

  resetCoverageRange: (rangeStart, rangeEnd, isFlashcard, incrementLap = false) => {
    const state = get();
    const rangeKey = `${rangeStart}-${rangeEnd}`;
    if (isFlashcard) {
      const nextFlashCoveredMap = { ...state.flashCoveredMap, [rangeKey]: [] };
      const nextFlashCoveredLapMap = incrementLap
        ? { ...state.flashCoveredLapMap, [rangeKey]: (state.flashCoveredLapMap[rangeKey] || 1) + 1 }
        : state.flashCoveredLapMap;
      const nextAppState: AppState = {
        ...extractAppState(state),
        flashCoveredMap: nextFlashCoveredMap,
        flashCoveredLapMap: nextFlashCoveredLapMap,
      };
      saveState(nextAppState);
      set({
        flashCoveredMap: nextFlashCoveredMap,
        flashCoveredLapMap: nextFlashCoveredLapMap,
      });
    } else {
      const nextCoveredMap = { ...state.coveredMap, [rangeKey]: [] };
      const nextCoveredLapMap = incrementLap
        ? { ...state.coveredLapMap, [rangeKey]: (state.coveredLapMap[rangeKey] || 1) + 1 }
        : state.coveredLapMap;
      const nextAppState: AppState = {
        ...extractAppState(state),
        coveredMap: nextCoveredMap,
        coveredLapMap: nextCoveredLapMap,
      };
      saveState(nextAppState);
      set({
        coveredMap: nextCoveredMap,
        coveredLapMap: nextCoveredLapMap,
      });
    }
  },

  resetRankScore: () => {
    const state = get();
    const nextAppState: AppState = {
      ...extractAppState(state),
      totalScore: 0,
      carriedCombo: 0,
    };
    saveState(nextAppState);
    set({ totalScore: 0, carriedCombo: 0 });
  },

  resetTodaySrsReview: () => {
    const state = get();
    const now = Date.now();
    const nextWordStats = { ...state.wordStats };
    for (const [key, stat] of Object.entries(nextWordStats)) {
      if (stat.nextReviewAt > 0 && stat.nextReviewAt <= now) {
        nextWordStats[key] = { ...stat, nextReviewAt: 0 };
      }
    }
    const nextAppState: AppState = {
      ...extractAppState(state),
      wordStats: nextWordStats,
    };
    saveState(nextAppState);
    set({ wordStats: nextWordStats });
  },

  resetStatsData: () => {
    const state = get();
    const nextAppState: AppState = {
      ...extractAppState(state),
      wordStats: {},
      coveredMap: {},
      coveredLapMap: {},
      flashWeakMap: {},
      flashCoveredMap: {},
      flashCoveredLapMap: {},
    };
    saveState(nextAppState);
    set({
      wordStats: {},
      coveredMap: {},
      coveredLapMap: {},
      flashWeakMap: {},
      flashCoveredMap: {},
      flashCoveredLapMap: {},
    });
  },

  setDeviceViewMode: (mode) => {
    const state = get();
    const nextAppState: AppState = { ...extractAppState(state), deviceViewMode: mode };
    saveState(nextAppState);
    set({ deviceViewMode: mode });
  },

  setStatsDisplayMode: (mode) => {
    const state = get();
    const nextAppState: AppState = { ...extractAppState(state), statsDisplayMode: mode };
    saveState(nextAppState);
    set({ statsDisplayMode: mode });
  },

  updateSaPersonalBest: (score: number) => {
    const state = get();
    if (score > (state.saPersonalBest || 0)) {
      const nextAppState: AppState = { ...extractAppState(state), saPersonalBest: score };
      saveState(nextAppState);
      set({ saPersonalBest: score });
    }
  },

  importBackupState: (imported) => {
    const state = get();
    const merged = AppStateSchema.parse({ ...extractAppState(state), ...imported });
    saveState(merged);
    set({ ...merged });
  },
}));

// AppState 部分だけを安全に抜き出すヘルパー
function extractAppState(store: AppStore): AppState {
  return {
    totalScore: store.totalScore,
    carriedCombo: store.carriedCombo,
    seasonKey: store.seasonKey,
    weeklyKey: store.weeklyKey,
    weeklyScore: store.weeklyScore,
    weeklyLearnedCount: store.weeklyLearnedCount,
    totalLearnedCount: store.totalLearnedCount,
    dailyKey: store.dailyKey,
    dailyCount: store.dailyCount,
    dailyQuota: store.dailyQuota,
    streakDays: store.streakDays,
    lastStudyDate: store.lastStudyDate,
    saPersonalBest: store.saPersonalBest,
    nickname: store.nickname,
    darkMode: store.darkMode,
    soundEnabled: store.soundEnabled,
    showKana: store.showKana,
    deviceViewMode: store.deviceViewMode,
    statsDisplayMode: store.statsDisplayMode,
    srsIntervals: store.srsIntervals,
    wordStats: store.wordStats,
    coveredMap: store.coveredMap,
    coveredLapMap: store.coveredLapMap,
    flashWeakMap: store.flashWeakMap,
    flashCoveredMap: store.flashCoveredMap,
    flashCoveredLapMap: store.flashCoveredLapMap,
    savedQuizConfig: store.savedQuizConfig,
    ownerUid: store.ownerUid,
    lastKnownLoginAt: store.lastKnownLoginAt,
  };
}
