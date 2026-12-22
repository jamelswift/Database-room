'use client';

import { weeklyChartData, type StudentReport } from '@/lib/weekly-scores';
import { CURRICULUM_LEVEL_COUNT } from './database-city-data';
import { QUESTIONS_PER_LEVEL } from './unit-quiz-bank';

export function WeeklyScoreChart({ students, title, week, onSelectWeek }: {
  students: StudentReport[]; title: string; week: number; onSelectWeek: (week: number) => void;
}) {
  const points = weeklyChartData(students, CURRICULUM_LEVEL_COUNT);
  const columns = 'grid grid-cols-[1fr_1fr_1fr_1fr_1.2fr] sm:grid-cols-[5rem_5rem_1fr_5rem_5rem_6rem] items-center gap-1 px-1 py-2 text-center';
  return <figure className="my-5 rounded-2xl border border-slate-600 bg-slate-950/70 p-3 sm:p-5">
    <figcaption className="font-bold text-white">{title}</figcaption>
    <p className="my-2 text-sm text-slate-300">นับคนละ {QUESTIONS_PER_LEVEL} ข้อต่อสัปดาห์ • แถบสีแสดงสัดส่วนถูกและผิดจากคนที่นับคะแนน • เลือกสัปดาห์เพื่อดูรายคน</p>
    <div className={columns + ' text-xs text-slate-300 sm:text-sm'}>
      <span>สัปดาห์</span><span>นับ (คน)</span><span className="hidden sm:block">สัดส่วนคำตอบ</span>
      <span className="text-emerald-300">ถูก (ข้อ)</span><span className="text-rose-300">ผิด (ข้อ)</span><span>ถูก (%)</span>
    </div>
    {points.map(point => {
      const active = point.week === week;
      return <button type="button" key={point.week} aria-pressed={active} onClick={() => onSelectWeek(point.week)}
        aria-label={`สัปดาห์ ${point.week} นับ ${point.recorded} คน ${point.total ? 'ถูก ' + point.correct + ' ผิด ' + point.incorrect + ' ข้อ ถูก ' + point.accuracy + '%' : 'ไม่มีคะแนนที่นับได้'} ไม่นับข้อมูลเดิม ${point.excluded} คน`}
        className={columns + ' w-full rounded-lg border text-sm tabular-nums focus-visible:outline-sky-300 ' + (active ? 'border-sky-400 bg-sky-900/50' : 'border-transparent even:bg-slate-800/40 hover:border-slate-500')}>
        <span className="font-bold text-white">{point.week}</span>
        <span className="text-slate-300">{point.recorded}/{students.length}</span>
        <span className="col-span-full row-start-2 flex h-2 overflow-hidden rounded-full bg-slate-700 sm:col-span-1 sm:col-start-3 sm:row-start-1 sm:h-3">
          {point.total > 0 && <>
            <span className="bg-emerald-400" style={{ flex: point.correct }} />
            <span className="bg-rose-400" style={{ flex: point.incorrect }} />
          </>}
        </span>
        <span className="font-bold text-emerald-300">{point.total ? point.correct : '—'}</span>
        <span className="font-bold text-rose-300">{point.total ? point.incorrect : '—'}</span>
        <span className="text-white">{point.accuracy === null ? '—' : point.accuracy + '%'}</span>
        {point.excluded > 0 && <span className="col-span-full text-left text-xs text-amber-200">ไม่นับข้อมูลเดิม {point.excluded} คน เพราะจำนวนคำตอบไม่ตรงกับ {QUESTIONS_PER_LEVEL} ข้อ</span>}
      </button>;
    })}
    <p className="mt-3 text-xs text-slate-400">— ยังไม่มีคะแนนที่นับได้ • ข้อมูลเก่าที่รวมหลายรอบแยกคะแนนล่าสุดไม่ได้ เมื่อทำครบอีกครั้งระบบจะแทนที่ยอดเดิม</p>
  </figure>;
}
