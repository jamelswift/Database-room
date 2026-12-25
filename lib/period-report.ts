import { weeklyPoints, type StudentReport } from './weekly-scores';
import { QUESTIONS_PER_LEVEL } from '../components/unit-quiz-bank';
import { textCell } from './sheets-export';

export const periods = Array.from({ length: 4 }, (_, i) => ({
  title: `ครั้งที่ ${i + 1} • สัปดาห์ ${4 * i + 1}–${4 * i + 4}`,
  weeks: Array.from({ length: 4 }, (_, j) => 4 * i + j + 1),
}));
export const postTitle = 'แบบทดสอบหลังเรียน 20 ข้อ';
export const columns = ['ลำดับที่', 'รหัสประจำตัว', 'ชื่อ-นามสกุล', 'คะแนนรวม', 'คะแนนเต็ม', 'ร้อยละ', 'สถานะผ่านเกณฑ์ 70%'];
export type Adjustment = boolean | 'proportional';
export type PostScores = Map<string, number>;
const fixed = (n: number) => n.toFixed(2);

function stats(values: number[]) {
  if (!values.length) return ['', '', ''];
  const sum = values.reduce((a, b) => a + b, 0);
  const mean = sum / values.length;
  const squares = values.reduce((s, x) => s + (x - mean) ** 2, 0);
  return [fixed(sum), fixed(mean), values.length > 1 ? fixed(Math.sqrt(squares / (values.length - 1))) : ''];
}

export function periodReport(students: StudentReport[], period: typeof periods[number] | null, post: PostScores = new Map(), adjust: Adjustment = false) {
  const showAdjustment = adjust && period !== null;
  const capped = adjust === 'proportional' && period !== null && period.weeks[0] <= 12;
  const headers = showAdjustment ? [...columns.slice(0, 3), 'คะแนนสุทธิ', ...columns.slice(4), 'คะแนนเดิม', 'คะแนนเพิ่ม', ...(adjust === 'proportional' ? ['ส่วนที่เกินเพดาน'] : [])] : columns;
  const sorted = [...students].sort((a, b) => (a.studentId || '~').localeCompare(b.studentId || '~', 'en', { numeric: true }) || a.name.localeCompare(b.name, 'th'));
  const results = sorted.map(student => {
    let score = 0;
    let max = 0;
    if (period) {
      for (const week of period.weeks) {
        const points = weeklyPoints(student.weeklyScores[week]);
        if (points === null) continue;
        score += points;
        max += QUESTIONS_PER_LEVEL;
      }
    } else {
      const value = post.get(student.username);
      if (value !== undefined) {
        if (!Number.isInteger(value) || value < 0 || value > 20) throw new RangeError('คะแนนหลังเรียนต้องเป็นจำนวนเต็ม 0–20');
        score = value;
        max = 20;
      }
    }
    const original = score;
    if (showAdjustment && period.weeks[0] <= 12 && max && score + 1e-12 < max * 0.7) {
      score = max * 7 / 10;
    }
    if (capped) {
      score = Math.min(max, score + original * 0.05);
    }
    const bonus = score - original;
    const excess = capped ? Math.max(0, score - max * 0.95) : 0;
    score -= excess;
    const percent = max ? score * 100 / max : 0;
    return { student, original, bonus, excess, score, max, percent, passed: max > 0 && score + 1e-12 >= max * 0.7 };
  });
  const graded = results.filter(r => r.max);
  const passed = graded.filter(r => r.passed).length;
  const rows = results.map(({student, original, bonus, excess, score, max, percent, passed}, i) => [
    String(i + 1), student.studentId || '', student.name, max ? fixed(score) : '', max ? String(max) : '',
    max ? fixed(percent) : '', max ? (passed ? 'ผ่าน' : 'ไม่ผ่าน') : '',
    ...(showAdjustment ? [max ? fixed(original) : '', max ? fixed(bonus) : ''] : []),
    ...(showAdjustment && adjust === 'proportional' ? [max ? fixed(excess) : ''] : []),
  ]);
  const metrics = (['score', 'max', 'percent'] as const).map(key => stats(graded.map(r => r[key])));
  const footer = ['ผลรวม (∑)', 'ค่าเฉลี่ย (X̄)', 'ส่วนเบี่ยงเบนมาตรฐาน (S.D.)'].map((label, i) =>
    ['', '', label, ...metrics.map(series => series[i]), '']);
  footer.push(['', '', 'จำนวนผู้ผ่านเกณฑ์', String(passed), '', '', ''],
    ['', '', 'ร้อยละของผู้ผ่านเกณฑ์', '', '', graded.length ? fixed(100 * passed / graded.length) : '', '']);
  if (showAdjustment) {
    const originals = stats(graded.map(r => r.original));
    const bonuses = stats(graded.map(r => r.bonus));
    footer.forEach((row, i) => row.push(originals[i] ?? '', bonuses[i] ?? ''));
  }
  if (showAdjustment && adjust === 'proportional') {
    const excess = stats(graded.map(r => r.excess));
    footer.forEach((row, i) => row.push(excess[i] ?? ''));
  }
  const adjusted = graded.filter(r => r.score !== r.original).length;
  const title = (period?.title ?? postTitle) + (capped ? ' • ขั้นต่ำ 70% แล้วบวก 5% ของคะแนนเดิม • เพดานสุทธิ 95%' : adjusted ? ` • เพิ่มถึง 70% จำนวน ${adjusted} คน` : '');
  return { title, headers, sorted, rows, footer, results, count: graded.length, adjusted };
}

export function periodCsv(reports: ReturnType<typeof periodReport>[]) {
  return '\uFEFF' + reports.map(({title, headers, rows, footer}) =>
    [[title, ...headers.slice(1).map(() => '')], headers, ...rows, ...footer]
      .map(row => row.map(textCell).join(',')).join('\r\n')
  ).join('\r\n\r\n') + '\r\n';
}

// Sum displayed period scores in cents so the overview agrees with the exported totals.
export function dashboardTotals(students: StudentReport[], adjust: Adjustment) {
  const totals = new Map(students.map(student => [student.username, { student, cents: 0, max: 0 }]));
  for (const period of periods) {
    for (const result of periodReport(students, period, undefined, adjust).results) {
      const row = totals.get(result.student.username)!;
      row.cents += Math.round(Number(fixed(result.score)) * 100);
      row.max += result.max;
    }
  }
  return [...totals.values()].sort((a, b) => b.cents - a.cents || b.max - a.max);
}

// Display only. Distribute increases by remaining capacity and reductions by points earned.
// Allocate fractional cents by largest remainder so displayed weeks add up to the exported period score.
export function weeklyDisplay(students: StudentReport[], adjust: Adjustment): StudentReport[] {
  if (!adjust) return students;
  const views = new Map(students.map(s => [s.username, { ...s, weeklyScores: { ...s.weeklyScores } }]));
  for (const period of periods.slice(0, 3)) {
    for (const { student, original, score, max } of periodReport(students, period, undefined, adjust).results) {
      if (!max) continue;
      const view = views.get(student.username)!;
      const increase = score >= original;
      const capacity = increase ? max - original : original;
      const shares = period.weeks.flatMap(week => {
        const points = weeklyPoints(student.weeklyScores[week]);
        if (points === null) return [];
        const weight = increase ? QUESTIONS_PER_LEVEL - points : points;
        const exact = 100 * (points + (capacity ? (score - original) * weight / capacity : 0));
        const cents = Math.floor(exact);
        return [{ week, cents, remainder: exact - cents }];
      }).sort((a, b) => b.remainder - a.remainder);
      const extra = Math.round(Number(fixed(score)) * 100) - shares.reduce((sum, s) => sum + s.cents, 0);
      shares.forEach(({ week, cents }, index) => {
        const allocated = cents + Number(index < extra);
        view.weeklyScores[week] = { correct: allocated / 100, incorrect: (QUESTIONS_PER_LEVEL * 100 - allocated) / 100 };
      });
    }
  }
  return [...views.values()];
}
