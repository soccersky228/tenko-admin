import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { serviceClient } from '@/lib/supabase-server';
import { hashPin, validPin } from '@/lib/pin';

export const dynamic = 'force-dynamic';

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { data, error } = await serviceClient().from('members')
    .select('id,name,site_id,created_at').is('deleted_at', null).order('created_at');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ members: data });
}

export async function POST(req: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const body = await req.json().catch(() => ({}));
  const name = String(body.name ?? '').trim();
  if (!name) return NextResponse.json({ error: '名前を入力してください' }, { status: 400 });
  if (!validPin(body.pin)) return NextResponse.json({ error: 'PINは4〜8桁の数字で設定してください' }, { status: 400 });
  const { data, error } = await serviceClient().from('members')
    .insert({ name, site_id: body.site_id || null, pin_hash: hashPin(body.pin) })
    .select('id,name,site_id').single();
  if (error) {
    const hint = error.message.includes('pin_hash') ? '（supabase/追加スキーマ.sql をSupabaseで実行してください）' : '';
    return NextResponse.json({ error: error.message + hint }, { status: 500 });
  }
  return NextResponse.json({ member: data }, { status: 201 });
}
