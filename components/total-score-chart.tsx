import { ScoreSummary } from './answer-summary';
import { dashboardTotals, type Adjustment } from '@/lib/period-report';
import type { StudentReport } from '@/lib/weekly-scores';
import { CURRICULUM_LEVEL_COUNT } from './database-city-data';
import { QUESTIONS_PER_LEVEL } from './unit-quiz-bank';

export function TotalScoreChart({ students, selected, onSelectStudent, adjust }: {
  students: StudentReport[]; selected: string; onSelectStudent: (username: string) => void; adjust: Adjustment;
}) {
  const totals = dashboardTotals(students, adjust);
  const classCents = totals.reduce((sum, row) => sum + row.cents, 0);
  const classMax = totals.reduce((sum, row) => sum + row.max, 0);
  const maximum = CURRICULUM_LEVEL_COUNT * QUESTIONS_PER_LEVEL;
  return <figure className="rounded-2xl border border-slate-600 bg-slate-950/70 p-4">
    <figcaption className="mb-4 font-bold">คะแนนรวมรายคน • เต็ม {maximum} คะแนน</figcaption>
    <p className="text-sm text-slate-300">{adjust ? 'คะแนนสุทธิหลังปรับ' : 'คะแนนเดิม'} • คิดร้อยละเฉพาะสัปดาห์ที่มีคะแนน</p>
    <ScoreSummary cents={classCents} max={classMax} />
    {totals.map(({student, cents, max}) => <button key={student.username} type="button"
      aria-pressed={selected === student.username} onClick={() => onSelectStudent(student.username)}
      className="grid w-full grid-cols-[1fr_auto] items-center gap-2 rounded-lg p-3 text-left even:bg-slate-800/60 hover:bg-sky-950 aria-pressed:bg-sky-900 sm:grid-cols-[16rem_1fr_5rem]">
      <span>{student.name}<span className="block text-sm tabular-nums text-sky-300">{student.studentId || 'ยังไม่มีรหัส'}</span></span>
      <span className="col-span-2 row-start-2 h-3 rounded-full bg-slate-700 sm:col-span-1 sm:col-start-2 sm:row-start-1">
        <span className="block h-full rounded-full bg-emerald-400" style={{ width: cents / maximum + '%' }} />
      </span>
      <strong className="text-right tabular-nums">{max ? Number((cents / 100).toFixed(2)) : '—'}</strong>
      <ScoreSummary cents={cents} max={max} compact />
    </button>)}
  </figure>;
}
