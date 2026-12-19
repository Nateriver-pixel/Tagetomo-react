export interface RankTier {
  id: string;
  name: string;
  min: number;
  max: number;
  classes: number;
  stepLabel: string;
  rangeText: string;
  pillCls: string;
  desc: string;
}

export const RANK_TIERS: RankTier[] = [
  {
    id: "beginner",
    name: "ビギナー",
    min: 0,
    max: 3000,
    classes: 5,
    stepLabel: "600pt刻み",
    rangeText: "0 〜 2,999 pt",
    pillCls: "bg-white text-slate-900",
    desc: "基礎の土台作り。まずは毎日アプリを開く習慣をつけ、基礎単語を確実に固めよう。",
  },
  {
    id: "super",
    name: "スーパー",
    min: 3000,
    max: 10000,
    classes: 5,
    stepLabel: "1,400pt刻み",
    rangeText: "3,000 〜 9,999 pt",
    pillCls: "bg-emerald-950/90 border border-emerald-500/50 text-emerald-400",
    desc: "定着の初期段階。意味を見た瞬間に頭に浮かぶ3秒反射スピードを意識し始めよう。",
  },
  {
    id: "hyper",
    name: "ハイパー",
    min: 10000,
    max: 25000,
    classes: 5,
    stepLabel: "3,000pt刻み",
    rangeText: "10,000 〜 24,999 pt",
    pillCls: "bg-sky-950/90 border border-sky-500/50 text-sky-400",
    desc: "中堅へのステップ。忘却曲線（SRS）を活用し、記憶の定着率を高めるゾーン。",
  },
  {
    id: "elite",
    name: "エリート",
    min: 25000,
    max: 50000,
    classes: 5,
    stepLabel: "5,000pt刻み",
    rangeText: "25,000 〜 49,999 pt",
    pillCls: "bg-indigo-950/90 border border-indigo-500/50 text-indigo-400",
    desc: "本格的な実力者ゾーン。長文読解でも迷わない語彙力を手に入れ、模試の点数に繋げる。",
  },
  {
    id: "expert",
    name: "エキスパート",
    min: 50000,
    max: 100000,
    classes: 5,
    stepLabel: "10,000pt刻み",
    rangeText: "50,000 〜 99,999 pt",
    pillCls: "bg-rose-950/90 border border-rose-500/50 text-rose-400",
    desc: "上級者の壁。派生語や抽象語も網羅し、あらゆる入試問題に対応できる反射神経を養う。",
  },
  {
    id: "master",
    name: "マスター",
    min: 100000,
    max: 220000,
    classes: 5,
    stepLabel: "24,000pt刻み",
    rangeText: "100,000 〜 219,999 pt",
    pillCls: "bg-purple-950/90 border border-purple-500/50 text-purple-300",
    desc: "難関大合格水準の関門。No.1〜1500の全範囲をノーミス・3秒以内で叩き出す最終調整エリア。",
  },
  {
    id: "legend",
    name: "レジェンド",
    min: 220000,
    max: 400000,
    classes: 5,
    stepLabel: "36,000pt刻み",
    rangeText: "220,000 〜 399,999 pt",
    pillCls: "bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950",
    desc: "頂点目前の領域。すべての単語が脳に焼き付いた証。入試本番で英語を武器にする最強の称号。",
  },
  {
    id: "mythic",
    name: "ミシック",
    min: 400000,
    max: Infinity,
    classes: 1,
    stepLabel: "最高位到達",
    rangeText: "400,000 pt 以上",
    pillCls: "bg-gradient-to-r from-rose-500 via-fuchsia-500 to-amber-400 text-white",
    desc: "伝説を超えた最高到達点。圧倒的演習量と神速の反射神経を極めた者のみが辿り着く頂。",
  },
];

export interface RankDetails {
  tierId: string;
  classNum: number | null;
  fullName: string;
  nextPtText: string;
  progressPct: number;
}

export function getRankDetails(score: number): RankDetails {
  const safeScore = Math.max(0, Math.floor(score || 0));
  let tier = RANK_TIERS[0];
  for (const t of RANK_TIERS) {
    if (safeScore >= t.min && safeScore < t.max) {
      tier = t;
      break;
    }
  }
  if (tier.id === "mythic") {
    return {
      tierId: tier.id,
      classNum: null,
      fullName: "ミシック",
      nextPtText: "最高ランク到達！",
      progressPct: 100,
    };
  }
  const span = tier.max - tier.min;
  const classStep = span / tier.classes;
  const offset = safeScore - tier.min;
  const classIndex = Math.min(tier.classes - 1, Math.floor(offset / classStep));
  const classNum = tier.classes - classIndex;
  const currentClassMin = tier.min + classIndex * classStep;
  const nextClassTarget = Math.round(currentClassMin + classStep);
  const remain = Math.max(0, nextClassTarget - safeScore);
  const pct = Math.min(100, Math.max(0, ((safeScore - currentClassMin) / classStep) * 100));
  return {
    tierId: tier.id,
    classNum,
    fullName: `${tier.name} クラス${classNum}`,
    nextPtText: `あと ${remain.toLocaleString()} pt`,
    progressPct: pct,
  };
}

export function getTierInfoByScore(score: number): RankTier {
  const safeScore = Math.max(0, Math.floor(score || 0));
  for (const t of RANK_TIERS) {
    if (safeScore >= t.min && safeScore < t.max) return t;
  }
  return RANK_TIERS[0];
}

export function getSeasonInfo(now = new Date()): { seasonKey: string; startMonth: number; daysLeft: number } {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  let startYear = year;
  let startMonth = month % 2 === 0 ? month : month - 1;
  if (startMonth === 0) {
    startMonth = 12;
    startYear = year - 1;
  }
  let endYear = startYear;
  let endMonth = startMonth + 2;
  if (endMonth > 12) {
    endMonth -= 12;
    endYear += 1;
  }
  const seasonEnd = new Date(endYear, endMonth - 1, 1, 0, 0, 0, 0);
  const DAY_MS = 24 * 60 * 60 * 1000;
  const daysLeft = Math.ceil(Math.max(0, seasonEnd.getTime() - now.getTime()) / DAY_MS);
  return { seasonKey: `${startYear}-${String(startMonth).padStart(2, "0")}`, startMonth, daysLeft };
}
