import { z } from "zod";

// ===== 単語データ =====
export const WordSchema = z.object({
  no: z.number().int().positive(),
  word: z.string().min(1),
  pos: z.string(),
  kana: z.string(),
  meaning: z.string(),
  synonyms: z.array(z.string()).default([]),
  wrong: z.array(z.string()).default([]),
});
export type Word = z.infer<typeof WordSchema>;

// ===== 単語ごとの学習統計 =====
export const WordStatSchema = z.object({
  correct: z.number().int().nonnegative().default(0),
  wrong: z.number().int().nonnegative().default(0),
  streak: z.number().int().nonnegative().default(0),
  mastered: z.boolean().default(false),
  lastMistakeAt: z.number().nonnegative().default(0),
  nextReviewAt: z.number().nonnegative().default(0),
  bookmarked: z.boolean().default(false),
});
export type WordStat = z.infer<typeof WordStatSchema>;

// ===== フラッシュカード苦手記録 =====
export const FlashWeakEntrySchema = z.object({
  streak: z.number().int().nonnegative().default(0),
  wrongCount: z.number().int().nonnegative().default(0),
  lastMistakeAt: z.number().nonnegative().default(0),
});
export type FlashWeakEntry = z.infer<typeof FlashWeakEntrySchema>;

// ===== クイズ設定 =====
export const QuizOrderSchema = z.enum(["sequential", "random", "cover_all", "weak", "review", "bookmarked"]);
export type QuizOrder = z.infer<typeof QuizOrderSchema>;

export const QuizConfigSchema = z.object({
  rangeStart: z.number().int().positive().default(1),
  rangeEnd: z.number().int().positive().default(100),
  order: z.string().default("cover_all"),
  count: z.number().int().positive().default(10),
  difficulty: z.string().default("basic"),
});
export type QuizConfig = z.infer<typeof QuizConfigSchema>;

// ===== アプリ本体ステート（target1900_ultimate_v9_state 互換） =====
export const AppStateSchema = z.object({
  totalScore: z.number().int().nonnegative().default(0),
  carriedCombo: z.number().int().nonnegative().default(0),
  seasonKey: z.string().default(""),
  weeklyKey: z.string().default(""),
  weeklyScore: z.number().int().nonnegative().default(0),
  weeklyLearnedCount: z.number().int().nonnegative().default(0),
  totalLearnedCount: z.number().int().nonnegative().default(0),
  dailyKey: z.string().default(""),
  dailyCount: z.number().int().nonnegative().default(0),
  dailyQuota: z.number().int().positive().default(30),
  streakDays: z.number().int().nonnegative().default(0),
  lastStudyDate: z.string().default(""),
  saPersonalBest: z.number().int().nonnegative().default(0),
  nickname: z.string().default("ゲスト"),
  darkMode: z.boolean().default(true),
  soundEnabled: z.boolean().default(false),
  showKana: z.boolean().default(true),
  deviceViewMode: z.string().default("auto"),
  statsDisplayMode: z.string().default("mastery"),
  srsIntervals: z.array(z.number().int().positive()).default([1, 2, 4, 7, 14]),
  wordStats: z.record(z.string(), WordStatSchema).default({}),
  coveredMap: z.record(z.string(), z.array(z.number())).default({}),
  coveredLapMap: z.record(z.string(), z.number()).default({}),
  flashWeakMap: z.record(z.string(), FlashWeakEntrySchema).default({}),
  flashCoveredMap: z.record(z.string(), z.array(z.number())).default({}),
  flashCoveredLapMap: z.record(z.string(), z.number()).default({}),
  savedQuizConfig: QuizConfigSchema.default({
    rangeStart: 1,
    rangeEnd: 100,
    order: "cover_all",
    count: 10,
    difficulty: "basic",
  }),
  ownerUid: z.string().optional(),
  lastKnownLoginAt: z.number().optional(),
});
export type AppState = z.infer<typeof AppStateSchema>;
