import { callGeminiBackend, cleanCodeFence } from "../utils/geminiClient";

const AI_EXPLANATION_CACHE_PREFIX = "target1900_ai_explain_";

export interface WordAiTarget {
  no: number;
  word: string;
  meaning: string;
  pos?: string;
  synonyms?: string[];
}

/**
 * 単語AI解説を取得する。
 * localStorage にキャッシュし、forceRefresh が真なら強制再生成。
 */
export async function fetchWordAiExplanation(target: WordAiTarget, forceRefresh = false): Promise<string> {
  const cacheKey = `${AI_EXPLANATION_CACHE_PREFIX}${target.no}_${target.word.toLowerCase()}`;

  if (!forceRefresh) {
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        return cached;
      }
    } catch (e) {
      console.warn("localStorage読み込みエラー:", e);
    }
  }

  const prompt = `あなたは大学受験英語・高校英語の指導のプロです。
英単語ターゲット1900の単語「${target.word}」（No.${target.no}、品詞: ${target.pos || "不明"}、主な意味: ${target.meaning}${
    target.synonyms && target.synonyms.length > 0 ? `、類義語: ${target.synonyms.join(", ")}` : ""
  }）について、高校生・受験生が深く理解し記憶に定着できるように、以下の構成でわかりやすく解説してください。

【解説の構成】
1. 💡 コアニュアンス・語源（接頭辞・語根などのイメージ）
2. 🎯 よく使われる重要コロケーション（前置詞や頻出フレーズ2〜3選、日本語訳つき）
3. 📖 実戦例文（入試・共通テストレベルの英文1〜2文と和訳）
4. ⚠️ 注意点・類義語との使い分けのコツ

マークダウン記法を用いて、読みやすく整理して出力してください。`;

  const explanation = await callGeminiBackend(prompt);

  // 正常に取得できた場合（エラーメッセージでなければキャッシュ）
  if (explanation && !explanation.startsWith("【接続エラー】") && !explanation.startsWith("【エラー】")) {
    try {
      localStorage.setItem(cacheKey, explanation);
    } catch (e) {
      console.warn("localStorage保存エラー:", e);
    }
  }

  return explanation;
}

/**
 * AI長文生成用のプロンプト構築と取得関数
 */
export interface PassageGenerateOptions {
  words: Array<{ no: number; word: string; meaning: string }>;
  difficulty: "easy" | "normal" | "hard";
  lengthType: "mini" | "long";
  includeSlash: boolean;
  includeRhythm?: boolean;
}

export async function generateAiPassage(options: PassageGenerateOptions): Promise<string> {
  const { words, difficulty, lengthType, includeSlash, includeRhythm = true } = options;

  const diffLabel =
    difficulty === "easy"
      ? "英検準2級〜高1標準レベル（平易な文構造・基礎文法）"
      : difficulty === "hard"
        ? "共通テスト〜難関大学入試レベル（標準〜やや難度の高い論説・長文）"
        : "共通テスト・英検2級レベル（標準的な入試レベル）";

  const targetLength = lengthType === "mini" ? "約100〜150語のミニ長文" : "約250〜350語のまとまった長文";
  const wordListStr = words.map((w) => `${w.word} (No.${w.no}: ${w.meaning})`).join("、 ");

  const rhythmRule = includeRhythm
    ? `- 音読リズム強調（必須）: 英文本文には以下の独自マーカーを必ず付与してください。
  - 強く読む語（内容語: 名詞・動詞・形容詞・副詞・指定英単語など）: **語** で囲む（例: **important**, **study**）
  - 弱く読む語（機能語: 前置詞・冠詞・代名詞・接続詞・助動詞など）: ~語~ で囲む（例: ~in~, ~the~, ~to~）
  - 速く読む・音が連結する箇所: 語と語の間を ‿ でつなぐ（例: ~look‿at~, ~in‿the~）`
    : "";

  const slashRule = includeSlash ? "- スラッシュリーディング対応（必須）: 英文の文節や意味の区切りごとに半角スラッシュ「 / 」を挿入してください。" : "";

  const prompt = `あなたは大学受験・英語学習の教材作成エキスパートです。
以下の英単語群を自然に組み込んだ英文パッセージ（長文問題）を作成してください。

【指定英単語群（可能な限り文中で自然に使用してください）】
${wordListStr}

【長文の条件】
- 長さ: ${targetLength}
- 難易度: ${diffLabel}
- テーマ: 知的好奇心を刺激する自然科学、社会問題、歴史、または日常的なエピソード
${slashRule}
${rhythmRule}

【出力フォーマット（マークダウン）】
# 英文タイトル

## 1. 英文
（英文本文${includeSlash ? "。意味の区切りに / を挿入。" : ""}${includeRhythm ? "強弱・連結のマーカー(**語**, ~語~, ‿)を付与。" : ""}）

## 2. 全文日本語訳
（自然な日本語訳）

## 3. 使用した重要単語・コロケーションの解説
（指定英単語が文中でどのように使われているか、重要語句やコロケーションのポイント箇条書き）`;

  return await callGeminiBackend(prompt);
}

export interface Example {
  en: string;
  ja: string;
}

export interface Collocation {
  phrase: string;
  meaning: string;
  example: string;
}

export interface Synonym {
  word: string;
  description: string;
}

export interface WordAiExplanation {
  examples: Example[];
  etymology: string;
  nuance: string;
  collocations: Collocation[];
  synonyms: Synonym[];
}

/**
 * /api/gemini（POST, body: { prompt }）を呼び出して単語のAI解説JSONを取得する
 */
export async function fetchWordAiExplanationJson(
  word: string,
  meaning: string,
  partOfSpeech: string
): Promise<WordAiExplanation> {
  const prompt = `あなたは高校生向け英語学習のエキスパートです。
以下の英単語について、学習者が深く理解・定着できるように解説を作成し、指定されたJSONフォーマットのみで出力してください。

【対象単語情報】
- 単語: ${word}
- 品詞: ${partOfSpeech}
- 意味: ${meaning}

【生成条件・ルール】
1. 例文（examples）:
   - 英検2級〜共通テストレベルで、高校生が読んで情景が浮かぶ自然な文を必ず2つ作ること。
   - 論文調・ビジネス報告書調の硬すぎる表現（corporate, previously incurable, implementation 等）は避け、学校生活・部活・SNS・日常会話・旅行・身近な科学や環境を題材にすること。
   - 1文12〜18語程度で主語をシンプルにし、日本語訳も直訳調にしないこと。
2. 語源・コアイメージ（etymology）:
   - 語源や接頭辞・語根、または単語が持つ中心的なコアイメージを高校生にわかりやすく説明すること。
3. 類義語ニュアンス・使い分け（nuance）:
   - 似た意味を持つ単語とのニュアンスの違いや使い分けのポイントを簡潔に解説すること。
4. コロケーション（collocations）:
   - よく使われる自然な連語表現（前置詞との結びつきや頻出フレーズ）を3〜4件作成すること。
   - それぞれ phrase（連語）, meaning（日本語訳）, example（短い例文）を含めること。
5. 類義語（synonyms）:
   - 代表的な類義語を3件挙げ、それぞれ word（単語）と description（使い分けやニュアンスの簡潔な説明）を含めること。

【出力フォーマット】
Markdown記法やコードブロック（\`\`\`json等）は含めず、純粋なJSON文字列のみを出力してください。
キーやフォーマットは以下に厳密に従ってください:
{
  "examples": [
    { "en": "英文1（12〜18語程度）", "ja": "自然な日本語訳1" },
    { "en": "英文2（12〜18語程度）", "ja": "自然な日本語訳2" }
  ],
  "etymology": "語源・コアイメージの説明",
  "nuance": "類義語ニュアンス・使い分けの説明",
  "collocations": [
    { "phrase": "コロケーション1", "meaning": "意味1", "example": "例文1" },
    { "phrase": "コロケーション2", "meaning": "意味2", "example": "例文2" },
    { "phrase": "コロケーション3", "meaning": "意味3", "example": "例文3" }
  ],
  "synonyms": [
    { "word": "類義語1", "description": "ニュアンス説明1" },
    { "word": "類義語2", "description": "ニュアンス説明2" },
    { "word": "類義語3", "description": "ニュアンス説明3" }
  ]
}`;

  const rawText = await callGeminiBackend(prompt);

  if (!rawText || !rawText.trim()) {
    throw new Error("Gemini APIから有効なテキスト応答が得られませんでした。");
  }
  if (rawText.startsWith("【接続エラー】") || rawText.startsWith("【エラー】")) {
    throw new Error(rawText);
  }

  const jsonString = cleanCodeFence(rawText);

  try {
    const parsed: WordAiExplanation = JSON.parse(jsonString);
    return parsed;
  } catch (err) {
    throw new Error(`AIレスポンスのJSONパースに失敗しました: ${err instanceof Error ? err.message : String(err)}\n受取テキスト: ${rawText}`);
  }
}
