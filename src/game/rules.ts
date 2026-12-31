export interface Rules {
  jokers: 0 | 1 | 2;
  revolution: boolean;
  stairs: boolean;
  stairRevolution: boolean;
  suitLock: boolean;
  numberLock: boolean;
  eightCut: boolean;
  elevenBack: boolean;
  spade3: boolean;
  fiveSkip: boolean;
  sevenGive: boolean;
  nineReverse: boolean;
  tenDiscard: boolean;
  miyakoOchi: boolean;
  gekokujo: boolean;
  exchange: boolean;
  forbiddenFinish: boolean;
  passLock: boolean;
}

export type RuleFlag = Exclude<keyof Rules, "jokers">;

export const DEFAULT_RULES: Rules = {
  jokers: 2,
  revolution: true,
  stairs: true,
  stairRevolution: true,
  suitLock: true,
  numberLock: false,
  eightCut: true,
  elevenBack: false,
  spade3: true,
  fiveSkip: false,
  sevenGive: false,
  nineReverse: false,
  tenDiscard: false,
  miyakoOchi: true,
  gekokujo: true,
  exchange: true,
  forbiddenFinish: false,
  passLock: true,
};

export interface RuleInfo {
  key: RuleFlag;
  name: string;
  description: string;
  /** The rule does nothing unless this holds. */
  needs?: (rules: Rules) => boolean;
}

export const RULE_GROUPS: { title: string; rules: RuleInfo[] }[] = [
  {
    title: "定番",
    rules: [
      { key: "revolution", name: "革命", description: "同じ数字4枚以上で強さが逆転" },
      { key: "stairs", name: "階段", description: "同じマークの連番3枚以上をまとめて出せる" },
      {
        key: "stairRevolution",
        name: "階段革命",
        description: "4枚以上の階段でも革命",
        needs: (r) => r.stairs && r.revolution,
      },
      { key: "eightCut", name: "8切り", description: "8を出すと場が流れて、続けて出せる" },
      { key: "suitLock", name: "しばり", description: "同じマークが続いたら、流れるまでそのマークだけ" },
      {
        key: "spade3",
        name: "スペ3返し",
        description: "1枚出しのジョーカーに ♠3 で勝てる",
        needs: (r) => r.jokers > 0,
      },
    ],
  },
  {
    title: "カードの特殊効果",
    rules: [
      { key: "elevenBack", name: "11バック", description: "Jを出すと、場が流れるまで強さが逆転" },
      { key: "numberLock", name: "数しばり", description: "連番が続いたら、次も連番だけ" },
      { key: "fiveSkip", name: "5飛ばし", description: "5の枚数だけ次の人を飛ばす" },
      { key: "sevenGive", name: "7渡し", description: "7の枚数まで次の人にカードを渡せる" },
      { key: "nineReverse", name: "9リバース", description: "9を出すと順番が逆回りに" },
      { key: "tenDiscard", name: "10捨て", description: "10の枚数まで手札を捨てられる" },
    ],
  },
  {
    title: "勝敗と進行",
    rules: [
      {
        key: "miyakoOchi",
        name: "都落ち",
        description: "大富豪が1位を逃すと、その場で大貧民(3人以上)",
      },
      {
        key: "gekokujo",
        name: "下剋上",
        description: "大貧民が1位になると即決着。前回の順位が全員ひっくり返る(3人以上)",
      },
      { key: "exchange", name: "カード交換", description: "2戦目から、貧民は強いカードを富豪に渡す" },
      {
        key: "forbiddenFinish",
        name: "反則上がり",
        description: "ジョーカー・8・一番強い数字で上がると最下位",
      },
      { key: "passLock", name: "パスしたらお休み", description: "一度パスすると、場が流れるまで出せない" },
    ],
  },
];

const FLAGS = RULE_GROUPS.flatMap((g) => g.rules.map((r) => r.key));

/** Applies an untrusted patch, keeping only known keys with valid values. */
export function mergeRules(rules: Rules, patch: unknown): Rules {
  if (typeof patch !== "object" || patch === null) return rules;
  const input = patch as Record<string, unknown>;
  const next = { ...rules };
  for (const key of FLAGS) {
    const value = input[key];
    if (typeof value === "boolean") next[key] = value;
  }
  const { jokers } = input;
  if (jokers === 0 || jokers === 1 || jokers === 2) next.jokers = jokers;
  return next;
}
