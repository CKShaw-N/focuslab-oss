// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

/**
 * "你知道吗" facts the coach shows at natural breaks, and the short encouragement lines.
 *
 * Every fact must be a well-established finding with a reference a parent can look up.
 * No invented numbers, and no promises about what a child will achieve.
 */
export interface LearningFact {
  readonly id: string;
  /** Shown to the child. */
  readonly text: string;
  /** Where the finding comes from, for parents and maintainers. */
  readonly source: string;
  /** Only show while one of these modules is open. Omit for any module. */
  readonly modules?: readonly string[];
}

export const LEARNING_FACTS: readonly LearningFact[] = [
  {
    id: "forgetting-curve",
    text: "你知道吗？1885 年，德国心理学家艾宾浩斯发现：刚学会的东西，在最开始的几个小时到一天里忘得最快，之后就忘得慢了。所以学完隔一天再复习一下，能把快要忘掉的捡回来。",
    source:
      "Ebbinghaus, H. (1885). Über das Gedächtnis. Replicated in Murre, J. M. J., & Dros, J. (2015). Replication and analysis of Ebbinghaus' forgetting curve. PLOS ONE, 10(7), e0120644.",
  },
  {
    id: "spacing-effect",
    text: "你知道吗？科学家比较了几百个实验，发现把练习分开、每天练一点，比一口气练很久记得更牢。",
    source:
      "Cepeda, N. J., et al. (2006). Distributed practice in verbal recall tasks: A review and quantitative synthesis. Psychological Bulletin, 132(3), 354–380.",
  },
  {
    id: "retrieval-practice",
    text: "你知道吗？自己努力回想答案，比把答案再读一遍记得更牢。所以你做的每一道题，都是在帮大脑记东西。",
    source:
      "Roediger, H. L., & Karpicke, J. D. (2006). Test-enhanced learning: Taking memory tests improves long-term retention. Psychological Science, 17(3), 249–255.",
  },
  {
    id: "learning-from-errors",
    text: "你知道吗？答错了也有用：只要马上看到正确答案、把它弄明白，下次反而更容易记住。",
    source: "Metcalfe, J. (2017). Learning from errors. Annual Review of Psychology, 68, 465–489.",
  },
  {
    id: "sleep-and-memory",
    text: "你知道吗？睡觉的时候，大脑会把白天学的东西整理好、存起来。所以晚上睡个好觉，也是学习的一部分。",
    source:
      "Diekelmann, S., & Born, J. (2010). The memory function of sleep. Nature Reviews Neuroscience, 11(2), 114–126.",
  },
  {
    id: "wakeful-rest",
    text: "你知道吗？科学家发现，学完新东西后闭上眼睛、安安静静地休息 10 分钟，过了一个星期还能记得更多。",
    source:
      "Dewar, M., Alber, J., Butler, C., Cowan, N., & Della Sala, S. (2012). Brief wakeful resting boosts new memories over the long term. Psychological Science, 23(9), 955–960.",
  },
  {
    id: "working-memory-chunks",
    text: "你知道吗？人一下子能在脑子里同时记住的东西，大约只有 4 块左右。所以把一长串数字分成几小段来记，会轻松很多。",
    source:
      "Cowan, N. (2001). The magical number 4 in short-term memory. Behavioral and Brain Sciences, 24(1), 87–114.",
    modules: ["number-memory", "arithmetic", "schulte-grid"],
  },
  {
    id: "pictures-and-words",
    text: "你知道吗？同一样东西，配上图片来记，往往比只看文字记得更牢。这就是数字编码要配图的原因。",
    source:
      "Paivio, A., & Csapo, K. (1973). Picture superiority in free recall: Imagery or dual coding? Cognitive Psychology, 5(2), 176–206.",
    modules: ["number-memory", "flashcards", "memory-palace"],
  },
  {
    id: "method-of-loci-study",
    text: "你知道吗？在一项研究里，从没学过记忆术的大人用“记忆宫殿”每天练 30 分钟，练了 40 天，一张 72 个单词的表，平均能记住的从 26 个变成了 62 个。",
    source:
      "Dresler, M., et al. (2017). Mnemonic training reshapes brain networks to support superior memory. Neuron, 93(5), 1227–1235.",
    modules: ["memory-palace", "number-memory"],
  },
  {
    id: "method-of-loci-history",
    text: "你知道吗？记忆宫殿是很古老的方法。两千多年前，古罗马的西塞罗就写过它：演讲的人把要讲的内容放进想象中的房间，演讲时在脑子里一间一间走过去。",
    source:
      "Cicero, De Oratore, Book II, §§350–360 (55 BCE); the Simonides story of the method of loci.",
    modules: ["memory-palace"],
  },
  {
    id: "production-effect",
    text: "你知道吗？把要记的词大声读出来，比在心里默读记得更牢。学英语单词时，跟着读一读吧。",
    source:
      "MacLeod, C. M., Gopie, N., Hourihan, K. L., Neary, K. R., & Ozubko, J. D. (2010). The production effect: Delineation of a phenomenon. Journal of Experimental Psychology: Learning, Memory, and Cognition, 36(3), 671–685.",
    modules: ["language-learning", "flashcards"],
  },
  {
    id: "interleaving",
    text: "你知道吗？研究发现，把不同类型的数学题混在一起练，常常比一种题连着练学得更好，因为大脑要先想清楚“这是哪种题”。",
    source:
      "Rohrer, D., Dedrick, R. F., & Stershic, S. (2015). Interleaved practice improves mathematics learning. Journal of Educational Psychology, 107(3), 900–908.",
    modules: ["arithmetic"],
  },
  {
    id: "taxi-drivers",
    text: "你知道吗？伦敦的出租车司机要记住成千上万条街道。科学家发现，他们大脑里帮忙记路的“海马体”，后面那一部分比一般人更大。",
    source:
      "Maguire, E. A., et al. (2000). Navigation-related structural change in the hippocampi of taxi drivers. PNAS, 97(8), 4398–4403.",
    modules: ["memory-palace", "schulte-grid"],
  },
  {
    id: "little-every-day",
    text: "你知道吗？每天练 5 分钟，坚持 90 天，加起来就是 450 分钟，比 7 个小时还多。一点一点，也能攒成很多。",
    source: "Simple arithmetic: 5 × 90 = 450 minutes = 7.5 hours.",
  },
];

/** Short ideas for a break. Advice, not findings, so they say what to do and claim nothing. */
export interface BreakTip {
  readonly text: string;
  readonly source: string;
}

export const BREAK_TIPS: readonly BreakTip[] = [
  {
    text: "休息小妙招：看看 6 米外的东西 20 秒，让眼睛放松一下。",
    source:
      "American Academy of Ophthalmology, the 20-20-20 rule for digital eye strain (every 20 minutes, look 20 feet away for 20 seconds).",
  },
  {
    text: "休息小妙招：站起来伸伸懒腰、喝口水，再闭上眼睛安静一会儿。",
    source:
      "General break advice; quiet rest after learning: Dewar et al. (2012), Psychological Science, 23(9).",
  },
];

/** Shown once when the child starts training in a sitting. */
export const START_LINES: readonly string[] = [
  "准备好了吗？我们开始吧！",
  "今天也来练一练，加油！",
  "慢慢来，认真最重要。",
];

/** Shown when a round ends. Warm, and never about results the child will get. */
export const ROUND_END_LINES: readonly string[] = [
  "这一轮完成啦，给自己点个赞！",
  "坚持练完一轮，真不容易！",
  "认真的样子真棒。",
  "又完成一轮，继续保持！",
];

export function pickLine(lines: readonly string[], seed: number): string {
  return lines[Math.abs(Math.floor(seed)) % lines.length] ?? lines[0] ?? "";
}

/** The next fact for this module that hasn't been shown yet today; starts over when all were. */
export function nextFact(
  moduleId: string,
  shownIds: readonly string[],
  facts: readonly LearningFact[] = LEARNING_FACTS,
): LearningFact | null {
  const fitting = facts.filter((fact) => !fact.modules || fact.modules.includes(moduleId));
  return fitting.find((fact) => !shownIds.includes(fact.id)) ?? fitting[0] ?? null;
}
