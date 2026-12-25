'use client';

import { weeklyDisplay, type Adjustment } from '@/lib/period-report';
import { PeriodReports } from './period-reports';
import { AnswerSummary } from './answer-summary';
import { useCallback, useEffect, useRef, useState } from 'react';
import { gameRequest, teacherReport } from '@/lib/game-client';
import { CURRICULUM_LEVEL_COUNT } from './database-city-data';
import { weeklyPoints, type StudentReport } from '@/lib/weekly-scores';
import { weeklyScoresCsv } from '@/lib/sheets-export';
import { WeeklyScoreChart } from './weekly-score-chart';
import { StudentComparison, ScoreLabel } from './student-comparison';
import { TotalScoreChart } from './total-score-chart';

export function TeacherDashboard() {
  const refreshTask = useRef<Promise<void> | null>(null);
  const refreshAgain = useRef(false);
  const [students, setStudents] = useState<StudentReport[]>([]);
  const [week, setWeek] = useState(0);
  const [detailWeek, setDetailWeek] = useState(1);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [adjust, setAdjust] = useState<Adjustment>('proportional');
  const [snapshotAt, setSnapshotAt] = useState('');
  const [refreshed, setRefreshed] = useState('');
  const refresh = useCallback((signal?: AbortSignal): Promise<void> => {
    if (refreshTask.current) { refreshAgain.current = true; return refreshTask.current; }
    const task = (async () => {
      do {
        refreshAgain.current = false;
        try {
          const data = await teacherReport(signal);
          if (signal?.aborted) return;
          setStudents(data.students);
          setSnapshotAt(data.snapshotAt ?? '');
          setError('');
          setRefreshed(new Date().toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok' }));
        } catch (failure) {
          if (!signal?.aborted) setError(failure instanceof Error ? failure.message : 'โหลดข้อมูลไม่ได้');
        } finally {
          if (!signal?.aborted) setLoading(false);
        }
      } while (refreshAgain.current && !signal?.aborted);
    })();
    refreshTask.current = task;
    void task.finally(() => { if (refreshTask.current === task) refreshTask.current = null; });
    return task;
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const reload = () => { void refresh(controller.signal); };
    reload();
    window.addEventListener('online', reload);
    return () => { controller.abort(); window.removeEventListener('online', reload); };
  }, [refresh]);
  useEffect(() => {
    const controller = new AbortController();
    if (snapshotAt) return;
    const timer = setInterval(() => { void refresh(controller.signal); }, 3000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [refresh, snapshotAt]);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState('');
  const deleteStudent = async ({ username, name, updatedAt }: StudentReport) => {
    const confirmation = window.prompt(
      `ลบบัญชีของ ${name} (${username}) พร้อมคะแนนและความคืบหน้าทั้งหมดอย่างถาวร?\nกู้คืนไม่ได้ กรุณาพิมพ์ ${username} เพื่อยืนยัน`
    );
    if (confirmation === null) return;
    if (confirmation !== username) {
      setNotice('ชื่อบัญชีไม่ตรงกัน ระบบจึงยกเลิกการลบ');
      return;
    }
    setDeleting(true);
    setNotice('');
    try {
      await gameRequest({ action: 'deleteStudent', username, updatedAt });
      setStudents(list => list.filter(student => student.username !== username));
      setSelected(current => current === username ? '' : current);
      setNotice(`ลบบัญชี ${username} และข้อมูลในฐานข้อมูลแล้ว`);
    } catch (failure) {
      setNotice(failure instanceof Error ? failure.message : 'ลบบัญชีไม่สำเร็จ');
    } finally {
      setDeleting(false);
      void refresh();
    }
  };
  const filtered = students.filter(s => `${s.studentId ?? ""} ${s.name} ${s.username}`.toLowerCase().includes(search.toLowerCase()));
  const displayed = weeklyDisplay(filtered, adjust);
  const detail = displayed.find(s => s.username === selected);
  const download = () => {
    const url = URL.createObjectURL(new Blob([weeklyScoresCsv(students, CURRICULUM_LEVEL_COUNT)], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'database-city-weekly-scores.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const detailRef = useRef<HTMLDivElement>(null);
  const selectWeek = (index: number) => {
    setWeek(index);
    setSelected('');
  };
  const openStudent = (username: string) => {
    setDetailWeek(week || 1);
    setSelected(username);
    requestAnimationFrame(() => detailRef.current?.focus());
  };
  return <section className="mx-auto w-full max-w-6xl space-y-5 p-4 md:p-8">
    <div className="rounded-3xl border-4 border-emerald-500 bg-slate-800 p-5 md:p-8">
      <h2 className="text-2xl font-black text-white">ห้องเรียนของครู</h2>
      <p className="mt-2 text-slate-300">นักเรียนทั้งหมด {students.length} คน • คะแนนตามสัปดาห์บทเรียน 1–16</p>
      <p role="status" className="mt-2 text-sm font-bold text-emerald-300">{snapshotAt ? `สำเนาจาก Render เมื่อ ${new Date(snapshotAt).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })} • อ่านอย่างเดียว` : 'ตรวจคะแนนจากเซิร์ฟเวอร์ทุก 3 วินาที'}</p>
      <p className="mt-1 text-sm text-slate-400">กดแท่งกราฟหรือหมายเลขสัปดาห์เพื่อดูตารางคะแนนเฉพาะสัปดาห์นั้น</p>
      <div className="my-5 flex flex-wrap items-end gap-3">
        <label className="text-sm text-slate-200">ค้นหานักเรียน
          <input className="mt-1 block rounded-lg border border-slate-600 bg-slate-950 p-2 text-white" placeholder="รหัส ชื่อ หรือชื่อบัญชี" value={search} onChange={e => setSearch(e.target.value)} />
        </label>
        <button type="button" className="rounded-lg bg-sky-700 px-4 py-2 font-bold" onClick={() => { void refresh(); }}>{snapshotAt ? 'โหลดสำเนาอีกครั้ง' : 'อัปเดตข้อมูล'}</button>
        <button type="button" className="rounded-lg bg-emerald-700 px-4 py-2 font-bold disabled:opacity-50" disabled={loading || !!error || !students.length} onClick={download}>ดาวน์โหลดข้อมูลดิบทุกคนครบ 16 สัปดาห์ (.csv)</button>
      </div>
      {error && <p role="alert" className="mb-3 text-rose-300">{error} {refreshed && 'ตารางด้านล่างเป็นข้อมูลที่โหลดสำเร็จครั้งก่อน'}</p>}
      {loading ? <p role="status">กำลังโหลดข้อมูลนักเรียน…</p> : <>
        {adjust && <p className="text-sm text-slate-300">คะแนนรายสัปดาห์แบ่งจากคะแนนสุทธิรายช่วงตามสัดส่วน ไม่ใช่จำนวนข้อที่ตอบจริง</p>}
        <WeeklyScoreChart students={displayed} week={week} onSelectWeek={selectWeek}
          title={search ? `คะแนนรายสัปดาห์ของนักเรียนที่ค้นหา (${filtered.length} คน)` : 'กราฟคะแนนทั้งห้องรายสัปดาห์'} />
        <nav aria-label="เลือกดูคะแนน" className="mb-4 flex flex-wrap items-center gap-2">
          {Array.from({ length: CURRICULUM_LEVEL_COUNT + 1 }, (_, index) => (
            <button key={index} type="button" aria-pressed={week === index}
              aria-label={index ? `สัปดาห์ ${index}` : 'คะแนนรวม'}
              className="min-w-9 rounded-lg border border-slate-600 px-2 py-2 font-bold hover:border-sky-400 aria-pressed:border-sky-400 aria-pressed:bg-sky-700"
              onClick={() => selectWeek(index)}>
              {index || 'คะแนนรวม'}
            </button>
          ))}
        </nav>
        {week === 0
          ? <TotalScoreChart adjust={adjust} students={filtered} selected={selected} onSelectStudent={openStudent} />
          : <StudentComparison adjusted={!!adjust} students={displayed} week={week} selected={selected} onSelectStudent={openStudent} />}
        <PeriodReports key={snapshotAt} students={students} adjust={adjust} setAdjust={setAdjust} />
        {!filtered.length && <p className="mt-3 text-slate-300">{students.length ? 'ไม่พบนักเรียนที่ค้นหา' : 'ยังไม่มีบัญชีนักเรียน เมื่อเด็กสมัครบัญชีจะแสดงที่นี่'}</p>}
      </>}
      <p className="mt-3 text-sm text-slate-400">{refreshed && `โหลดสำเร็จล่าสุด ${refreshed} (เวลาไทย) • `}คลิกชื่อนักเรียนเพื่อดูครบทุกสัปดาห์</p>
    </div>
    {notice && <p role="status" className="rounded-lg bg-slate-800 p-3 text-amber-200">{notice}</p>}
    {detail && <div ref={detailRef} tabIndex={-1} className="scroll-mt-24 rounded-2xl border border-slate-600 bg-slate-800 p-5">
      <div className="flex items-center justify-between gap-3"><h3 className="text-xl font-bold">{detail.name} • {detail.studentId || detail.username}</h3><button type="button" className="rounded-lg bg-slate-700 px-3 py-2" onClick={() => setSelected('')}>ปิดรายละเอียด</button></div>
      {!snapshotAt && <button type="button" disabled={deleting} onClick={() => void deleteStudent(detail)}
        className="mt-3 rounded-lg bg-red-700 px-4 py-2 font-bold text-white hover:bg-red-800 disabled:opacity-50">
        {deleting ? 'กำลังลบ…' : 'ลบนักเรียน'}
      </button>}
      <WeeklyScoreChart students={[detail]} title={`กราฟรายสัปดาห์ของ ${detail.name}`} week={detailWeek} onSelectWeek={setDetailWeek} />
      <p>สัปดาห์ {detailWeek} • <ScoreLabel points={weeklyPoints(detail.weeklyScores[detailWeek])} /></p>
      <AnswerSummary adjusted={!!adjust} students={[detail]} week={detailWeek} />
    </div>}
  </section>;
}
