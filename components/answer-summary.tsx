import type { StudentReport } from '@/lib/weekly-scores';

function answerCounts(students: StudentReport[], week?: number) {
  let correct = 0;
  let incorrect = 0;
  for (const student of students) {
    const scores = week ? [student.weeklyScores[week]] : Object.values(student.weeklyScores);
    for (const score of scores) {
      // Count the active weekly record once, excluding archived attempts.
      correct += score?.correct ?? 0;
      incorrect += score?.incorrect ?? 0;
    }
  }
  return { correct, incorrect };
}

export function AnswerSummary({ students, week, adjusted = false, compact = false }: {
  students: StudentReport[]; week?: number; adjusted?: boolean; compact?: boolean;
}) {
  const { correct, incorrect } = answerCounts(students, week);
  const total = correct + incorrect;
  if (adjusted) return <ScoreSummary cents={Math.round(correct * 100)} max={Math.round(total)} compact={compact} />;
  const fields = [
    ['คำตอบทั้งหมด', total, 'text-white'],
    ['ตอบถูก', correct, 'text-emerald-300'],
    ['ตอบผิด', incorrect, 'text-rose-300'],
    ['ความแม่นยำ', total ? Math.round(correct / total * 10000) / 100 + '%' : '—', 'text-sky-300'],
  ] as const;
  return <SummaryFields fields={fields.map(([label, value, color]) => [label, total ? value : '—', color] as const)} compact={compact} />;
}

export function ScoreSummary({ cents, max, compact = false }: {
  cents: number; max: number; compact?: boolean;
}) {
  return <SummaryFields compact={compact} fields={[
    ['คะแนนเต็ม', max || '—', 'text-white'],
    ['คะแนนถูก', max ? (cents / 100).toFixed(2) : '—', 'text-emerald-300'],
    ['คะแนนผิด', max ? ((max * 100 - cents) / 100).toFixed(2) : '—', 'text-rose-300'],
    ['ร้อยละคะแนนสุทธิ', max ? (cents / max).toFixed(2) + '%' : '—', 'text-sky-300'],
  ]} />;
}

function SummaryFields({ fields, compact }: {
  fields: readonly (readonly [string, string | number, string])[]; compact: boolean;
}) {
  return <span className={compact
    ? 'col-span-full flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-300'
    : 'my-4 grid grid-cols-2 gap-2 text-sm text-slate-300 sm:grid-cols-4'}>
    {fields.map(([label, value, color]) => <span key={label} className={compact ? '' : 'rounded-xl bg-slate-800 p-3'}>
      {label} <strong className={color + ' tabular-nums' + (compact ? '' : ' block text-xl')}>{value}</strong>
    </span>)}
  </span>;
}
