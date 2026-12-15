import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { serviceClient } from '@/lib/supabase-server';
import { tokyoToday, tokyoDayRange } from '@/lib/time';

export const dynamic = 'force-dynamic';

// 履歴：指定日の報告一覧（写真は署名付きURLで返す。公開URLは作らない）
export async function GET(req: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const date = req.nextUrl.searchParams.get('date') || tokyoToday();
  const siteId = req.nextUrl.searchParams.get('site_id');
  const { start, end } = tokyoDayRange(date);
  const db = serviceClient();
  let q = db.from('reports').select('*').gte('reported_at', start).lt('reported_at', end).order('reported_at');
  if (siteId) q = q.eq('site_id', siteId);
  const [reports, members, sites] = await Promise.all([
    q,
    db.from('members').select('id,name'), // 削除済みメンバー名も履歴に出す
    db.from('sites').select('id,name'),
  ]);
  const err = reports.error || members.error || sites.error;
  if (err) return NextResponse.json({ error: err.message }, { status: 500 });
  const memberName = new Map((members.data ?? []).map((m: any) => [m.id, m.name]));
  const siteName = new Map((sites.data ?? []).map((s: any) => [s.id, s.name]));
  const rows = await Promise.all((reports.data ?? []).map(async (r: any) => {
    let photo_signed_url: string | null = null;
    if (r.photo_url) {
      const { data } = await db.storage.from('arrival-photos').createSignedUrl(r.photo_url, 3600);
      photo_signed_url = data?.signedUrl ?? null;
    }
    return { ...r, member_name: memberName.get(r.member_id) ?? '（削除済み）', site_name: r.site_id ? siteName.get(r.site_id) ?? '' : '', photo_signed_url };
  }));
  return NextResponse.json({ date, reports: rows });
}
