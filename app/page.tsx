'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { tokyoToday, tokyoNowHHMM, fmtTime, fmtDateTime, shiftDate } from '@/lib/time';

type Site = { id: string; name: string; meeting_time: string | null; wakeup_time: string | null; memo: string | null };
type Member = { id: string; name: string; site_id: string | null };
type Report = { id: string; member_id: string; site_id: string | null; report_type: 'wakeup' | 'arrival'; reported_at: string; photo_url: string | null; latitude: number | null; longitude: number | null; location_status: string; member_name?: string; site_name?: string; photo_signed_url?: string | null };

async function api(path: string, init?: RequestInit) {
  const res = await fetch(path, { ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) } });
  if (res.status === 401) { window.location.href = '/login'; throw new Error('ログインが必要です'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `エラー (${res.status})`);
  return data;
}
const hhmm = (t: string | null) => (t ? t.slice(0, 5) : '—');

export default function AdminPage() {
  const [tab, setTab] = useState<'board' | 'missing' | 'history' | 'manage'>('board');
  const [date, setDate] = useState(tokyoToday());
  const [sites, setSites] = useState<Site[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [history, setHistory] = useState<Report[]>([]);
  const [historySite, setHistorySite] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [photo, setPhoto] = useState<string | null>(null);
  const [showPw, setShowPw] = useState(false);
  const [newPw, setNewPw] = useState('');
  const [newPw2, setNewPw2] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [mustChange, setMustChange] = useState<boolean | null>(null); // null=確認中
  const [myEmail, setMyEmail] = useState('');
  const [nonce, setNonce] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);

  async function sendCode() {
    setPwMsg(''); setPwBusy(true);
    try {
      const d = await api('/api/password/reauth', { method: 'POST' });
      setCodeSent(true);
      setPwMsg(`認証コードを ${d.email ?? myEmail} へ送りました。メールを確認してコードを入力してください。`);
    } catch (e: any) { setPwMsg(e.message); }
    setPwBusy(false);
  }

  async function changePassword() {
    setPwMsg('');
    if (newPw.length < 8) { setPwMsg('パスワードは8文字以上にしてください'); return; }
    if (newPw !== newPw2) { setPwMsg('確認用パスワードが一致しません'); return; }
    if (!mustChange && !nonce.trim()) { setPwMsg('メールで届いた認証コードを入力してください。まだの場合は「認証コードをメールで送る」を押してください'); return; }
    setPwBusy(true);
    try {
      await api('/api/password', { method: 'POST', body: JSON.stringify({ password: newPw, nonce: nonce.trim() || undefined }) });
      setNewPw(''); setNewPw2(''); setNonce(''); setCodeSent(false); setShowPw(false);
      if (mustChange) {
        setMustChange(false);
        setPwMsg('パスワードを変更しました。管理画面を使えるようになりました。');
        load();
      } else {
        setPwMsg('パスワードを変更しました。次回から新しいパスワードでログインしてください。');
      }
    } catch (e: any) { setPwMsg(e.message); }
    setPwBusy(false);
  }

  const passwordPanel = (forced: boolean) => (
    <section className="panel">
      <h2 style={{ margin: '0 0 8px' }}>{forced ? '初回ログイン：パスワードの変更' : 'パスワード変更'}</h2>
      {forced
        ? <p className="muted">仮パスワードのままでは管理画面を使えません。自分用のパスワード（8文字以上）を設定してください。</p>
        : <p className="muted">本人確認のため、登録メール（{myEmail}）へ認証コードを送ります。</p>}
      {!forced && (
        <>
          <button className="btn secondary" disabled={pwBusy} onClick={sendCode}>認証コードをメールで送る</button>
          <div style={{ height: 12 }} />
          <label className="label">メールで届いた認証コード</label>
          <input className="field" inputMode="numeric" value={nonce} onChange={(e) => setNonce(e.target.value)} placeholder={codeSent ? '届いたコードを入力' : '先にコードを送信してください'} autoComplete="one-time-code" />
        </>
      )}
      <label className="label">新しいパスワード（8文字以上）</label>
      <input className="field" type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} autoComplete="new-password" />
      <label className="label">確認用</label>
      <input className="field" type="password" value={newPw2} onChange={(e) => setNewPw2(e.target.value)} autoComplete="new-password" />
      <div style={{ height: 12 }} />
      <button className="btn" disabled={pwBusy} onClick={changePassword}>{pwBusy ? '処理中…' : '変更する'}</button>
    </section>
  );

  const load = useCallback(async () => {
    setError('');
    try {
      const d = await api(`/api/board?date=${date}`);
      setSites(d.sites); setMembers(d.members); setReports(d.reports);
    } catch (e: any) { setError(e.message); }
    setLoading(false);
  }, [date]);
  useEffect(() => { // 初回パスワード変更が必要か確認
    api('/api/me')
      .then((d) => { setMyEmail(d.email ?? ''); setMustChange(!!d.must_change_password); })
      .catch(() => setMustChange(false));
  }, []);
  useEffect(() => { if (mustChange === false) load(); }, [load, mustChange]);
  useEffect(() => { // 30秒ごとに自動更新（今日表示のとき）
    if (mustChange !== false) return;
    if (date !== tokyoToday()) return;
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load, date, mustChange]);
  useEffect(() => {
    if (tab !== 'history') return;
    api(`/api/reports?date=${date}${historySite ? `&site_id=${historySite}` : ''}`)
      .then((d) => setHistory(d.reports)).catch((e) => setError(e.message));
  }, [tab, date, historySite]);

  // メンバー×種別の最初の報告
  const first = useMemo(() => {
    const map = new Map<string, Report>();
    for (const r of reports) {
      const k = `${r.member_id}:${r.report_type}`;
      if (!map.has(k)) map.set(k, r); // reportsは時刻順
    }
    return map;
  }, [reports]);
  const now = tokyoNowHHMM();
  const isToday = date === tokyoToday();
  const overdue = (limit: string | null) => isToday && !!limit && now > limit.slice(0, 5);

  function statusCell(member: Member, type: 'wakeup' | 'arrival', limit: string | null) {
    const r = first.get(`${member.id}:${type}`);
    if (r) return <span className="badge ok">{fmtTime(r.reported_at)} 報告済み</span>;
    return overdue(limit)
      ? <span className="badge danger">未報告・時刻超過</span>
      : <span className="badge warn">未報告</span>;
  }

  const groups: { site: Site | null; members: Member[] }[] = [
    ...sites.map((site) => ({ site, members: members.filter((m) => m.site_id === site.id) })),
    { site: null, members: members.filter((m) => !m.site_id) },
  ].filter((g) => g.site !== null || g.members.length > 0);

  const missingWake = members.filter((m) => !first.has(`${m.id}:wakeup`));
  const missingArrival = members.filter((m) => !first.has(`${m.id}:arrival`));
  const siteOf = (m: Member) => sites.find((s) => s.id === m.site_id) ?? null;

  async function logout() { await api('/api/logout', { method: 'POST' }); window.location.href = '/login'; }

  if (mustChange === null) {
    return (
      <main className="shell">
        <div className="top"><div className="brand">現場点呼 管理者用</div></div>
        <p className="muted">読み込み中…</p>
      </main>
    );
  }
  if (mustChange) {
    return (
      <main className="shell">
        <div className="top">
          <div className="brand">現場点呼 管理者用</div>
          <button className="btn ghost" onClick={logout}>ログアウト</button>
        </div>
        {pwMsg && <div className="panel">{pwMsg}</div>}
        {passwordPanel(true)}
      </main>
    );
  }

  return (
    <main className="shell">
      <div className="top">
        <div className="brand">現場点呼 管理者用</div>
        <span style={{ display: 'flex', gap: 8 }}>
          <button className="btn ghost" onClick={() => { setShowPw(!showPw); setPwMsg(''); }}>パスワード変更</button>
          <button className="btn ghost" onClick={logout}>ログアウト</button>
        </span>
      </div>
      {pwMsg && <div className="panel">{pwMsg}</div>}
      {showPw && passwordPanel(false)}
      {error && <div className="error">{error}</div>}
      <div className="tabs">
        {([['board', '点呼ボード'], ['missing', '未報告一覧'], ['history', '履歴'], ['manage', '管理']] as const).map(([k, label]) => (
          <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{label}</button>
        ))}
        <button onClick={load}>再読み込み</button>
      </div>
      <section className="panel" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className="btn secondary" onClick={() => setDate(shiftDate(date, -1))}>前日</button>
        <input className="field" style={{ width: 180 }} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <button className="btn secondary" onClick={() => setDate(shiftDate(date, 1))}>翌日</button>
        {!isToday && <button className="btn ghost" onClick={() => setDate(tokyoToday())}>今日に戻る</button>}
        <span className="muted">{date}{isToday ? '（今日）' : ''}</span>
      </section>
      {loading && <p className="muted">読み込み中…</p>}

      {tab === 'board' && groups.map(({ site, members: ms }) => {
        const arrived = ms.filter((m) => first.has(`${m.id}:arrival`)).length;
        return (
          <section className="panel" key={site?.id ?? 'unassigned'}>
            <h2 style={{ margin: '0 0 4px' }}>{site ? site.name : '未割り当て'}</h2>
            {site && <p className="muted" style={{ margin: '0 0 8px' }}>起床目安 {hhmm(site.wakeup_time)} ／ 集合 {hhmm(site.meeting_time)} ／ 到着 {arrived}/{ms.length}名{site.memo ? ` ／ ${site.memo}` : ''}</p>}
            {ms.length === 0 && <p className="muted">メンバーが紐付けられていません。</p>}
            {ms.map((m) => (
              <div className="row" key={m.id}>
                <strong>{m.name}</strong>
                <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  <span className="muted">起床</span>{statusCell(m, 'wakeup', site?.wakeup_time ?? null)}
                  <span className="muted">到着</span>{statusCell(m, 'arrival', site?.meeting_time ?? null)}
                </span>
              </div>
            ))}
          </section>
        );
      })}

      {tab === 'missing' && (
        <>
          <section className="panel">
            <h2 style={{ marginTop: 0 }}>起床未報告（{missingWake.length}名）</h2>
            {missingWake.length === 0 && <p className="muted">全員報告済みです。</p>}
            {missingWake.map((m) => { const s = siteOf(m); return (
              <div className="row" key={m.id}><strong>{m.name}</strong>
                <span className="muted">{s ? `${s.name} ／ 起床目安 ${hhmm(s.wakeup_time)}` : '未割り当て'}</span>
                {overdue(s?.wakeup_time ?? null) && <span className="badge danger">時刻超過</span>}
              </div>); })}
          </section>
          <section className="panel">
            <h2 style={{ marginTop: 0 }}>到着未報告（{missingArrival.length}名）</h2>
            {missingArrival.length === 0 && <p className="muted">全員報告済みです。</p>}
            {missingArrival.map((m) => { const s = siteOf(m); return (
              <div className="row" key={m.id}><strong>{m.name}</strong>
                <span className="muted">{s ? `${s.name} ／ 集合 ${hhmm(s.meeting_time)}` : '未割り当て'}</span>
                {overdue(s?.meeting_time ?? null) && <span className="badge danger">時刻超過</span>}
              </div>); })}
          </section>
        </>
      )}

      {tab === 'history' && (
        <section className="panel">
          <h2 style={{ marginTop: 0 }}>履歴（{date}）</h2>
          <label className="label">現場で絞り込み</label>
          <select className="field" value={historySite} onChange={(e) => setHistorySite(e.target.value)}>
            <option value="">すべての現場</option>
            {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <div style={{ height: 8 }} />
          {history.length === 0 && <p className="muted">この日の報告はありません。</p>}
          {history.map((r) => (
            <div className="row" key={r.id}>
              <div>
                <strong>{r.member_name}</strong> <span className={`badge ${r.report_type === 'arrival' ? 'ok' : 'warn'}`}>{r.report_type === 'arrival' ? '到着' : '起床'}</span>
                <div className="muted">{fmtDateTime(r.reported_at)}{r.site_name ? ` ／ ${r.site_name}` : ''}</div>
                {r.report_type === 'arrival' && (r.latitude != null && r.longitude != null
                  ? <div className="muted">位置 {r.latitude.toFixed(5)}, {r.longitude.toFixed(5)} ／ <a href={`https://www.google.com/maps?q=${r.latitude},${r.longitude}`} target="_blank" rel="noreferrer">Googleマップで開く</a></div>
                  : <div className="muted">位置情報なし（{r.location_status === 'denied' ? '許可されなかった' : '取得失敗'}）</div>)}
              </div>
              {r.photo_signed_url && <img className="thumb" src={r.photo_signed_url} alt="到着写真" onClick={() => setPhoto(r.photo_signed_url!)} />}
            </div>
          ))}
        </section>
      )}

      {tab === 'manage' && <Manage sites={sites} members={members} reload={load} setError={setError} />}

      {photo && (
        <div onClick={() => setPhoto(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: 16 }}>
          <img src={photo} alt="到着写真（拡大）" style={{ maxWidth: '100%', maxHeight: '100%', borderRadius: 12 }} />
        </div>
      )}
    </main>
  );
}

function Manage({ sites, members, reload, setError }: { sites: Site[]; members: Member[]; reload: () => void; setError: (s: string) => void }) {
  const [siteForm, setSiteForm] = useState({ name: '', meeting_time: '', wakeup_time: '', memo: '' });
  const [memberForm, setMemberForm] = useState({ name: '', site_id: '', pin: '' });
  const [editSite, setEditSite] = useState<Site | null>(null);
  const [editMember, setEditMember] = useState<Member | null>(null);
  const [editPin, setEditPin] = useState('');

  async function run(fn: () => Promise<unknown>) {
    try { setError(''); await fn(); reload(); } catch (e: any) { setError(e.message); }
  }
  const siteName = (id: string | null) => sites.find((s) => s.id === id)?.name ?? '未割り当て';

  return (
    <>
      <section className="panel">
        <h2 style={{ marginTop: 0 }}>現場の追加</h2>
        <label className="label">現場名（必須）</label>
        <input className="field" value={siteForm.name} onChange={(e) => setSiteForm({ ...siteForm, name: e.target.value })} />
        <div className="grid2">
          <div><label className="label">起床目安時刻</label><input className="field" type="time" value={siteForm.wakeup_time} onChange={(e) => setSiteForm({ ...siteForm, wakeup_time: e.target.value })} /></div>
          <div><label className="label">集合時刻</label><input className="field" type="time" value={siteForm.meeting_time} onChange={(e) => setSiteForm({ ...siteForm, meeting_time: e.target.value })} /></div>
        </div>
        <label className="label">メモ（集合場所など）</label>
        <input className="field" value={siteForm.memo} onChange={(e) => setSiteForm({ ...siteForm, memo: e.target.value })} />
        <div style={{ height: 12 }} />
        <button className="btn block" onClick={() => run(async () => { await api('/api/sites', { method: 'POST', body: JSON.stringify(siteForm) }); setSiteForm({ name: '', meeting_time: '', wakeup_time: '', memo: '' }); })}>現場を追加</button>
      </section>

      <section className="panel">
        <h2 style={{ marginTop: 0 }}>現場一覧</h2>
        {sites.length === 0 && <p className="muted">現場が登録されていません。</p>}
        {sites.map((s) => (
          <div key={s.id}>
            <div className="row">
              <div><strong>{s.name}</strong><div className="muted">起床目安 {hhmm(s.wakeup_time)} ／ 集合 {hhmm(s.meeting_time)} ／ メンバー {members.filter((m) => m.site_id === s.id).length}名{s.memo ? ` ／ ${s.memo}` : ''}</div></div>
              <span style={{ display: 'flex', gap: 8 }}>
                <button className="btn secondary" onClick={() => setEditSite(editSite?.id === s.id ? null : { ...s, meeting_time: s.meeting_time?.slice(0, 5) ?? '', wakeup_time: s.wakeup_time?.slice(0, 5) ?? '', memo: s.memo ?? '' })}>編集</button>
                <button className="btn danger" onClick={() => { if (confirm(`現場「${s.name}」を削除しますか？紐付くメンバーの紐付けも解除されます。過去の履歴は残ります。`)) run(() => api(`/api/sites/${s.id}`, { method: 'DELETE' })); }}>削除</button>
              </span>
            </div>
            {editSite?.id === s.id && (
              <div style={{ padding: '8px 0 16px' }}>
                <label className="label">現場名</label>
                <input className="field" value={editSite.name} onChange={(e) => setEditSite({ ...editSite, name: e.target.value })} />
                <div className="grid2">
                  <div><label className="label">起床目安時刻</label><input className="field" type="time" value={editSite.wakeup_time ?? ''} onChange={(e) => setEditSite({ ...editSite, wakeup_time: e.target.value })} /></div>
                  <div><label className="label">集合時刻</label><input className="field" type="time" value={editSite.meeting_time ?? ''} onChange={(e) => setEditSite({ ...editSite, meeting_time: e.target.value })} /></div>
                </div>
                <label className="label">メモ</label>
                <input className="field" value={editSite.memo ?? ''} onChange={(e) => setEditSite({ ...editSite, memo: e.target.value })} />
                <div style={{ height: 12 }} />
                <button className="btn block" onClick={() => run(async () => { await api(`/api/sites/${s.id}`, { method: 'PATCH', body: JSON.stringify(editSite) }); setEditSite(null); })}>保存</button>
              </div>
            )}
          </div>
        ))}
      </section>

      <section className="panel">
        <h2 style={{ marginTop: 0 }}>メンバーの追加</h2>
        <label className="label">名前（必須）</label>
        <input className="field" value={memberForm.name} onChange={(e) => setMemberForm({ ...memberForm, name: e.target.value })} />
        <label className="label">現場</label>
        <select className="field" value={memberForm.site_id} onChange={(e) => setMemberForm({ ...memberForm, site_id: e.target.value })}>
          <option value="">未割り当て</option>
          {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <label className="label">PIN（4〜8桁の数字。本人に伝えてください）</label>
        <input className="field" inputMode="numeric" value={memberForm.pin} onChange={(e) => setMemberForm({ ...memberForm, pin: e.target.value })} />
        <div style={{ height: 12 }} />
        <button className="btn block" onClick={() => run(async () => { await api('/api/members', { method: 'POST', body: JSON.stringify(memberForm) }); setMemberForm({ name: '', site_id: '', pin: '' }); })}>メンバーを追加</button>
      </section>

      <section className="panel">
        <h2 style={{ marginTop: 0 }}>メンバー一覧</h2>
        {members.length === 0 && <p className="muted">メンバーが登録されていません。</p>}
        {members.map((m) => (
          <div key={m.id}>
            <div className="row">
              <div><strong>{m.name}</strong><div className="muted">{siteName(m.site_id)}</div></div>
              <span style={{ display: 'flex', gap: 8 }}>
                <button className="btn secondary" onClick={() => { setEditMember(editMember?.id === m.id ? null : { ...m }); setEditPin(''); }}>編集</button>
                <button className="btn danger" onClick={() => { if (confirm(`メンバー「${m.name}」を削除しますか？過去の報告履歴は残ります。`)) run(() => api(`/api/members/${m.id}`, { method: 'DELETE' })); }}>削除</button>
              </span>
            </div>
            {editMember?.id === m.id && (
              <div style={{ padding: '8px 0 16px' }}>
                <label className="label">名前</label>
                <input className="field" value={editMember.name} onChange={(e) => setEditMember({ ...editMember, name: e.target.value })} />
                <label className="label">現場</label>
                <select className="field" value={editMember.site_id ?? ''} onChange={(e) => setEditMember({ ...editMember, site_id: e.target.value || null })}>
                  <option value="">未割り当て</option>
                  {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <label className="label">PIN再発行（変更する場合のみ入力）</label>
                <input className="field" inputMode="numeric" value={editPin} onChange={(e) => setEditPin(e.target.value)} placeholder="変更しない場合は空欄" />
                <div style={{ height: 12 }} />
                <button className="btn block" onClick={() => run(async () => { await api(`/api/members/${m.id}`, { method: 'PATCH', body: JSON.stringify({ name: editMember.name, site_id: editMember.site_id, pin: editPin || undefined }) }); setEditMember(null); })}>保存</button>
              </div>
            )}
          </div>
        ))}
      </section>
    </>
  );
}
