import { useState } from 'react';
import { periodCsv, periodReport, periods, postTitle, type Adjustment, type PostScores } from '@/lib/period-report';
import type { StudentReport } from '@/lib/weekly-scores';

function download(reports: ReturnType<typeof periodReport>[], name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([periodCsv(reports)], { type: 'text/csv;charset=utf-8' }));
  link.download = name + '.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function PeriodReports({ students, adjust, setAdjust }: {
  students: StudentReport[]; adjust: Adjustment; setAdjust: (value: Adjustment) => void;
}) {
  const [index, setIndex] = useState(0);
  const [inputs, setInputs] = useState(new Map<string, string>());
  const post = index === periods.length;
  const scores: PostScores = new Map();
  const invalid = new Set<string>();
  for (const {username} of students) {
    const value = inputs.get(username)?.trim();
    if (!value) continue;
    if (/^\d{1,2}$/.test(value) && Number(value) <= 20) scores.set(username, Number(value));
    else invalid.add(username);
  }
  const report = periodReport(students, periods[index] ?? null, scores, adjust);
  const button = 'rounded-lg bg-sky-700 px-3 py-2 text-sm font-bold hover:bg-sky-600 disabled:opacity-50';
  return <section className="my-5 rounded-2xl border border-slate-600 bg-slate-950/70 p-4">
    <h3 className="text-lg font-bold">สรุปคะแนนรายช่วง • ทั้งห้อง</h3>
    <div className="my-3 flex flex-wrap gap-2">
      {[...periods.map(p => p.title), postTitle].map((title, i) =>
        <button type="button" key={title} aria-pressed={index === i} onClick={() => setIndex(i)}
          className="rounded-lg bg-slate-800 p-2 text-sm aria-pressed:bg-sky-700">{title}</button>)}
    </div>
    {!post && <label className="mb-3 flex items-center gap-2 rounded-lg bg-slate-800 p-3">
      ปรับรายงานครั้งที่ 1–3
      <select className="min-w-0 rounded bg-slate-900 p-2" value={String(adjust)}
        onChange={e => setAdjust(e.target.value === 'proportional' ? 'proportional' : e.target.value === 'true')}>
        <option value="false">คะแนนเดิม</option>
        <option value="true">ปรับขั้นต่ำ 70%</option>
        <option value="proportional">ขั้นต่ำ 70% แล้วบวก 5% ของคะแนนเดิม • ไม่เกิน 95%</option>
      </select>
    </label>}
    <p className="text-sm text-slate-300">{post
      ? 'กรอกคะแนนจริง 0–20 ในช่องคะแนนรวม • ผ่านตั้งแต่ 14 ข้อ • เก็บชั่วคราวในหน้านี้ โปรดส่งออกก่อนปิดหรือรีเฟรช'
      : 'นับเฉพาะสัปดาห์ที่แต่ละคนมีคะแนน สัปดาห์ละ 10 คะแนน • ผ่านตั้งแต่ 70%'}</p>
    <p className="my-2 text-sm text-slate-300">มีผลคะแนน {report.count}/{students.length} คน • ไม่นับช่องว่างในสถิติ • S.D. แบบกลุ่มตัวอย่าง</p>
    <div className="mb-3 flex flex-wrap gap-2">
      {post ? <button type="button" className={button} disabled={!!invalid.size || !report.count}
        onClick={() => download([report], 'post-test')}>ส่งออกคะแนนหลังเรียน CSV</button> : <>
        <button type="button" className={button} onClick={() => download([report], 'period-' + (index + 1))}>ส่งออกครั้งที่ {index + 1} CSV</button>
        <button type="button" className={button} onClick={() => download(periods.map(p => periodReport(students, p, scores, adjust)), 'periods-1-4')}>ส่งออกรวม 4 ครั้ง CSV</button>
      </>}
    </div>
    {post && invalid.size > 0 && <p role="alert" className="text-rose-300">กรุณากรอกจำนวนเต็ม 0–20 ในช่องสีแดง</p>}
    <div className="overflow-auto rounded-lg border border-slate-700">
      <table className="w-full min-w-[820px] text-center text-sm tabular-nums">
        <caption className="bg-slate-900 p-3 text-left font-bold text-sky-300">{report.title}</caption>
        <thead className="bg-slate-800"><tr>{report.headers.map(label => <th className="p-2" key={label}>{label}</th>)}</tr></thead>
        <tbody>{report.rows.map((row, i) => {
          const { username, name } = report.sorted[i];
          return <tr key={username} className="border-t border-slate-700 even:bg-slate-800/40">
            {row.map((value, j) => <td key={j} className={'p-2 ' + (j === 2 ? 'text-left' : j === 6 && value ? (value === 'ผ่าน' ? 'text-emerald-300' : 'text-rose-300') : '')}>
              {post && j === 3 ? <input aria-label={`คะแนนหลังเรียน ${name}`} inputMode="numeric"
                className="w-16 rounded border border-slate-500 bg-slate-900 p-1 text-center aria-invalid:border-red-400"
                aria-invalid={invalid.has(username)} value={inputs.get(username) ?? ''}
                onChange={e => setInputs(new Map(inputs).set(username, e.target.value))} /> : value || '—'}
            </td>)}
          </tr>;
        })}</tbody>
        <tfoot className="bg-slate-800 text-sky-200">{report.footer.map(row => <tr key={row[2]} className="border-t border-slate-600">
          <th colSpan={3} className="p-2 text-right">{row[2]}</th>
          {row.slice(3).map((value, j) => <td key={j}>{value}</td>)}
        </tr>)}</tfoot>
      </table>
    </div>
  </section>;
}
