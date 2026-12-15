import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { serviceClient } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (body.name !== undefined) {
    const name = String(body.name).trim();
    if (!name) return NextResponse.json({ error: '現場名を入力してください' }, { status: 400 });
    update.name = name;
  }
  if (body.meeting_time !== undefined) update.meeting_time = body.meeting_time || null;
  if (body.wakeup_time !== undefined) update.wakeup_time = body.wakeup_time || null;
  if (body.memo !== undefined) update.memo = body.memo ? String(body.memo) : null;
  const { data, error } = await serviceClient().from('sites').update(update).eq('id', id).select('*').single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ site: data });
}

// 論理削除。紐付くメンバーの紐付けは解除し、過去の報告履歴は残す。
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await params;
  const db = serviceClient();
  await db.from('members').update({ site_id: null }).eq('site_id', id);
  const { error } = await db.from('sites').update({ deleted_at: new Date().toISOString() }).eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
