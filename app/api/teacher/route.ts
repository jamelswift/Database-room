import { assignedCounts } from '@/lib/weekly-scores';
import { NextRequest, NextResponse } from 'next/server';
import { database } from '@/lib/database';
import { cleanProfile, sessionPlayer } from '@/lib/game-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function GET(request: NextRequest) {
  try {
    const teacher = await sessionPlayer(request.cookies.get('database_city_session')?.value);
    if (!teacher) return json({ error: 'กรุณาเข้าสู่ระบบ' }, 401);
    if (teacher.Role !== 'teacher') return json({ error: 'เฉพาะบัญชีครูเท่านั้น' }, 403);
    const ids: Record<string, string> = JSON.parse(process.env.TEACHER_STUDENT_IDS || '{}');
    const withId = <T extends { username: string }>(student: T) => ({
      ...student, studentId: Object.hasOwn(ids, student.username) ? ids[student.username] : undefined,
    });
    if (process.env.NODE_ENV === 'development' && process.env.LOCAL_REPORT_TEACHER === teacher.Username) {
      const { readFile, stat } = await import('node:fs/promises');
      const file = 'data/render-report.json';
      const { students } = JSON.parse(await readFile(file, 'utf8'));
      return json({ students: students.map(withId), snapshotAt: (await stat(file)).mtime.toISOString() });
    }
    const students = (await database.studentRecords()).map(row => {
      const profile = cleanProfile(JSON.parse(row.ProfileJson), row.Username, row.DisplayName);
      const assigned = assignedCounts(profile.weeklyScores);
      return {
        username: row.Username, name: row.DisplayName, completedLevels: profile.completedLevels,
        answerStats: { correct: row.CorrectAnswers, incorrect: row.IncorrectAnswers },
        weeklyScores: profile.weeklyScores, unassignedAnswers: row.CorrectAnswers + row.IncorrectAnswers - assigned.correct - assigned.incorrect,
        updatedAt: row.UpdatedAt,
      };
    }).sort((a, b) => a.username.localeCompare(b.username));
    return json({ students: students.map(withId) });
  } catch {
    console.error('Teacher report failed');
    return json({ error: 'โหลดข้อมูลนักเรียนไม่ได้ กรุณาลองอีกครั้ง' }, 503);
  }
}
