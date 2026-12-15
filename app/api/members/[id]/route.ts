import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { serviceClient } from '@/lib/supabase-server';
import { hashPin, validPin } from '@/lib/pin';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (body.name !== undefined) {
    const name = String(body.name).trim();
    if (!name) return NextResponse.json({ error: '名前を入力してください' }, { status: 400 });
    update.name = name;
  }
  if (body.site_id !== undefined) update.site_id = body.site_id || null;
  if (body.pin) {
    if (!validPin(body.pin)) return NextResponse.json({ error: 'PINは4〜8桁の数字で設定してください' }, { status: 400 });
    update.pin_hash = hashPin(body.pin); // PIN再発行
  }
  const { data, error } = await serviceClient().from('members').update(update).eq('id', id)
    .select('id,name,site_id').single();
  if (error) {
    const hint = error.message.includes('pin_hash') ? '（supabase/追加スキーマ.sql をSupabaseで実行してください）' : '';
    return NextResponse.json({ error: error.message + hint }, { status: 500 });
  }
  return NextResponse.json({ member: data });
}

// 論理削除（過去の報告履歴は残る）
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await params;
  const { error } = await serviceClient().from('members')
    .update({ deleted_at: new Date().toISOString() }).eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
