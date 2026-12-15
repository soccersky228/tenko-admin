import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { serviceClient } from '@/lib/supabase-server';
import { tokyoToday, tokyoDayRange } from '@/lib/time';

export const dynamic = 'force-dynamic';

// 点呼ボード用：現場・メンバー・指定日の報告をまとめて返す
export async function GET(req: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const date = req.nextUrl.searchParams.get('date') || tokyoToday();
  const { start, end } = tokyoDayRange(date);
  const db = serviceClient();
  const [sites, members, reports] = await Promise.all([
    db.from('sites').select('*').is('deleted_at', null).order('created_at'),
    db.from('members').select('id,name,site_id,created_at').is('deleted_at', null).order('created_at'),
    db.from('reports').select('*').gte('reported_at', start).lt('reported_at', end).order('reported_at'),
  ]);
  const err = sites.error || members.error || reports.error;
  if (err) return NextResponse.json({ error: err.message }, { status: 500 });
  return NextResponse.json({ date, sites: sites.data, members: members.data, reports: reports.data });
}
