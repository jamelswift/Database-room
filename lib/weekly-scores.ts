import { QUESTIONS_PER_LEVEL } from '../components/unit-quiz-bank';

type Counts = { correct: number; incorrect: number };
export type WeeklyScore = Counts & { original?: Counts };

function improves(old: Counts, next: Counts) {
  return old.correct + old.incorrect === 0 ||
    (isFullScore(next) && next.correct * (old.correct + old.incorrect) > old.correct * QUESTIONS_PER_LEVEL);
}

export function checkWeeklyUpdate(previous: Record<string, WeeklyScore>, next: Record<string, WeeklyScore>) {
  for (const [week, old] of Object.entries(previous)) {
    const score = next[week];
    if (!score || ((old.correct !== score.correct || old.incorrect !== score.incorrect) && !improves(old, score))) return false;
    const original = old.original ?? (!isFullScore(old) && isFullScore(score) ? old : undefined);
    if (score.original?.correct !== original?.correct || score.original?.incorrect !== original?.incorrect) return false;
  }
  return true;
}

export function assignedCounts(scores: Record<string, WeeklyScore>) {
  return Object.values(scores).reduce((sum, score) => ({
    correct: sum.correct + score.correct + (score.original?.correct ?? 0),
    incorrect: sum.incorrect + score.incorrect + (score.original?.incorrect ?? 0),
  }), { correct: 0, incorrect: 0 });
}

export type StudentReport = {
  studentId?: string; username: string; name: string; completedLevels: number[];
  answerStats: WeeklyScore; weeklyScores: Record<string, WeeklyScore>;
  unassignedAnswers: number; updatedAt: string;
};

export function replaceWeeklyScore(
  player: { answerStats: WeeklyScore; weeklyScores?: Record<string, WeeklyScore> },
  week: number,
  score: WeeklyScore,
) {
  const old = player.weeklyScores?.[week];
  if (old && !improves(old, score)) {
    return { weeklyScores: { ...player.weeklyScores }, answerStats: player.answerStats };
  }
  const original = old?.original ?? (old && !isFullScore(old) ? old : undefined);
  if (original) score = { ...score, original };
  // Keep archived counts in lifetime totals. Only replace an existing single round.
  const replaced = isFullScore(old) ? old : undefined;
  return {
    weeklyScores: { ...player.weeklyScores, [week]: score },
    answerStats: {
      correct: player.answerStats.correct - (replaced?.correct ?? 0) + score.correct,
      incorrect: player.answerStats.incorrect - (replaced?.incorrect ?? 0) + score.incorrect,
    },
  };
}

export function isFullScore(score?: WeeklyScore): boolean {
  return !!score && score.correct + score.incorrect === QUESTIONS_PER_LEVEL;
}

export function weeklyPoints(score?: WeeklyScore) {
  if (!score || score.correct + score.incorrect === 0) return null;
  return QUESTIONS_PER_LEVEL * score.correct / (score.correct + score.incorrect);
}

export function weeklyChartData(students: StudentReport[], count: number) {
  return Array.from({ length: count }, (_, index) => {
    const week = index + 1;
    let correct = 0;
    let recorded = 0;
    let completed = 0;
    let legacy = 0;
    for (const student of students) {
      const score = student.weeklyScores[week];
      const points = weeklyPoints(score);
      if (points !== null) {
        // Give each week equal weight even when old counts span several attempts.
        correct += points;
        recorded += 1;
        if (!isFullScore(score)) legacy += 1;
      }
      if (student.completedLevels.includes(week)) completed += 1;
    }
    const total = recorded * QUESTIONS_PER_LEVEL;
    const incorrect = total - correct;
    return { week, correct, incorrect, recorded, legacy, completed, total, accuracy: total ? Math.round(correct / total * 10000) / 100 : null };
  });
}

export function allWeeksTotals(students: StudentReport[], count: number) {
  return students.map(student => {
    const weeks = weeklyChartData([student], count);
    const correct = weeks.reduce((sum, week) => sum + week.correct, 0);
    const incorrect = weeks.reduce((sum, week) => sum + week.incorrect, 0);
    const total = correct + incorrect;
    return { username: student.username, name: student.name, correct, incorrect, total,
      recorded: weeks.some(week => week.recorded > 0),
      accuracy: total ? Math.round(correct / total * 10000) / 100 : null };
  }).sort((a, b) => b.correct - a.correct || a.incorrect - b.incorrect || a.username.localeCompare(b.username));
}

export function validWeeklyScores(input: unknown, count: number): Record<string, WeeklyScore> {
  if (input === undefined) return {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('INVALID_WEEKLY_SCORES');
  const result: Record<string, WeeklyScore> = {};
  for (const [key, score] of Object.entries(input)) {
    if (!/^\d+$/.test(key) || String(Number(key)) !== key || Number(key) < 1 || Number(key) > count
      || !score || typeof score !== 'object' || Array.isArray(score)
      || !Number.isSafeInteger(score.correct) || score.correct < 0 || score.correct > 1000000
      || !Number.isSafeInteger(score.incorrect) || score.incorrect < 0 || score.incorrect > 1000000) throw new Error('INVALID_WEEKLY_SCORES');
    result[key] = { correct: score.correct, incorrect: score.incorrect };
    const original = score.original;
    if (original && [original.correct, original.incorrect].every(n => Number.isSafeInteger(n) && n >= 0 && n <= 1000000)) {
      result[key].original = { correct: original.correct, incorrect: original.incorrect };
    }
  }
  return result;
}
