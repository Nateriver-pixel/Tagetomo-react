import type { Word } from "../types/schemas";
import rawWords from "./words.json";
import rawKariWords from "./words_1501_1900.json";

// 既存の単語データ（No.1〜1500）と追加データ（No.1501〜1900）を結合
export const WORDS: Word[] = [...(rawWords as Word[]), ...(rawKariWords as Word[])];
