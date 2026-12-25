import { AnswerSummary } from './answer-summary';
import { CURRICULUM_MAP_NODES } from './database-city-data';
import { weeklyPoints, type StudentReport } from '@/lib/weekly-scores';

export function scoreStatus(points: number | null) {
  if (points === null) return { label: 'ยังไม่ได้ทำ', color: 'text-slate-300' };
  if (points >= 8) return { label: 'ดีมาก', color: 'text-emerald-400' };
  if (points >= 5) return { label: 'ผ่าน', color: 'text-yellow-300' };
  return { label: 'ควรฝึกเพิ่มเติม', color: 'text-red-400' };
}

const format = (value: number | null) => value === null ? '—' : Number(value.toFixed(2));

export function ScoreLabel({ points }: { points: number | null }) {
  const status = scoreStatus(points);
  return <span className={status.color}>
    <strong className="inline-block min-w-12 tabular-nums">{format(points)}</strong>
    <span className="text-sm">{status.label}</span>
  </span>;
}

export function StudentComparison({ adjusted, students, week, selected, onSelectStudent }: {
  adjusted: boolean; students: StudentReport[]; week: number; selected: string; onSelectStudent: (username: string) => void;
}) {
  const rows = students.map(student => ({ ...student, points: weeklyPoints(student.weeklyScores[week]) }))
    .sort((a, b) => (b.points ?? -1) - (a.points ?? -1));
  const scores = rows.map(row => row.points).filter(value => value !== null);
  const average = scores.length ? scores.reduce((sum, value) => sum + value, 0) / scores.length : null;
  return <figure className="my-5 scroll-mt-24 rounded-2xl border border-slate-600 bg-slate-950/70 p-4">
    <figcaption className="font-bold">สัปดาห์ {week} • {CURRICULUM_MAP_NODES[week - 1]?.subtitle}</figcaption>
    <p className="mt-1 text-sm text-slate-300">คิดจากนักเรียนที่มีคะแนน {scores.length}/{rows.length} คน • เลือกชื่อเพื่อดูครบ 16 สัปดาห์</p>
    <dl aria-live="polite" className="my-4 grid grid-cols-3 gap-2">
      {(['เฉลี่ย', 'สูงสุด', 'ต่ำสุด']).map((label, i) => <div key={label} className="rounded-xl bg-slate-800 p-3">
        <dt className="text-sm text-slate-300">{label}</dt>
        <dd className="text-xl font-bold tabular-nums text-sky-300">{format([average, scores[0], scores[scores.length - 1]][i] ?? null)}</dd>
      </div>)}
    </dl>
    <AnswerSummary adjusted={adjusted} students={students} week={week} />
    <div className="overflow-x-auto">
      <table className="w-full min-w-[790px] text-left">
        <thead className="bg-slate-800 text-slate-300"><tr>
          <th className="p-3">รหัสนักเรียน</th><th className="p-3">ชื่อ–สกุล</th><th className="p-3">{adjusted ? 'คะแนนสุทธิ (เต็ม 10)' : 'คะแนนดีที่สุด (เต็ม 10)'}</th><th className="p-3">{adjusted ? 'คะแนนเต็ม' : 'คำตอบทั้งหมด'}</th><th className="p-3 text-emerald-300">{adjusted ? 'คะแนนถูก' : 'ตอบถูก'}</th><th className="p-3 text-rose-300">{adjusted ? 'คะแนนผิด' : 'ตอบผิด'}</th><th className="p-3">ร้อยละ</th>
        </tr></thead>
        <tbody>{rows.map(({ name, username, studentId, points, weeklyScores }) => <tr key={username}
          className={selected === username ? 'bg-sky-950' : 'border-t border-slate-700'}>
          <td className="p-3 tabular-nums">{studentId || '—'}</td>
          <th scope="row" className="p-3"><button type="button" className="text-left text-sky-300 underline"
            onClick={() => onSelectStudent(username)}>{name}</button></th>
          <td className="p-3"><ScoreLabel points={points} /></td>
          <td className="p-3">{points === null ? '—' : weeklyScores[week].correct + weeklyScores[week].incorrect}</td>
          <td className="p-3 text-emerald-300">{points === null ? '—' : weeklyScores[week].correct}</td>
          <td className="p-3 text-rose-300">{points === null ? '—' : weeklyScores[week].incorrect}</td>
          <td className="p-3">{points === null ? '—' : format(points * 10) + '%'}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </figure>;
}
