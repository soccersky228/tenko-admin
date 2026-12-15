import { NextResponse } from 'next/server';
import { authClient } from '@/lib/auth';

export async function POST() {
  const supabase = await authClient();
  await supabase.auth.signOut();
  return NextResponse.json({ ok: true });
}
