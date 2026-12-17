import { useState } from 'react';
import type { FormEvent } from 'react';
import { planningApi, messageOf } from './api';
import { addDays, areaLabel, conflicts, draftError, formatTime, parseTime } from './model';
import type { Resource, ResourceDraft, Session, SessionDraft, Week } from './model';

import { inputClass, buttonClass, secondaryClass } from './styles';

type CommonProps = { club: string; onSaved: (text: string) => void; onClose: () => void; onReload: () => void };
function FormError({ error, onReload }: { error: string | null; onReload: () => void }) {
  return error ? <div role="alert" className="space-y-2 rounded-xl border border-red-300 bg-red-50 p-3 text-red-900"><p>{error}</p><button type="button" className="underline" onClick={onReload}>Stäng formuläret och hämta veckan igen</button></div> : null;
}

export function SessionForm({ club, week, session, day, onSaved, onClose, onReload }: CommonProps & { week: Week; session?: Session; day: string }) {
  const [id] = useState(() => session?.id ?? crypto.randomUUID());
  const [draft, setDraft] = useState<SessionDraft>(() => session ? { resource_id: session.resource_id, day: session.day, start_min: session.start_min, end_min: session.end_min, area_mask: session.area_mask, title: session.title, note: session.note, group_id: session.group_id, saved_course_id: session.saved_course_id } : { resource_id: week.resources[0]?.id ?? '', day, start_min: 1080, end_min: 1140, area_mask: (1 << (week.resources[0]?.zones ?? 1)) - 1, title: '', note: '', group_id: null, saved_course_id: null });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const resource = week.resources.find(r => r.id === draft.resource_id);
  const collisions = week.sessions.filter(other => conflicts({ id, ...draft }, other));
  const change = <K extends keyof SessionDraft>(key: K, value: SessionDraft[K]) => setDraft(d => ({ ...d, [key]: value }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const invalid = draftError(draft, resource);
    if (invalid) { setError(invalid); return; }
    if (collisions.length) { setError('Det finns redan ett pass på den valda ytan och tiden. Ändra tid eller yta.'); return; }
    setBusy(true); setError(null);
    try {
      await planningApi.command(club, session ? 'update_session' : 'create_session', id, session?.revision ?? null, { ...draft, title: draft.title.trim(), note: draft.note.trim() });
      onSaved(session ? 'Passet har sparats.' : 'Passet har lagts till.');
    } catch (e) { setError(messageOf(e)); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!session || busy) return;
    setBusy(true); setError(null);
    try { await planningApi.command(club, 'delete_session', id, session.revision); onSaved('Passet har tagits bort.'); }
    catch (e) { setError(messageOf(e)); } finally { setBusy(false); }
  };
  return <section className="rounded-2xl border-2 border-forest bg-white p-4 sm:p-6" aria-labelledby="session-heading">
    <h2 id="session-heading" className="font-display text-3xl">{session ? 'Ändra pass' : 'Nytt pass'}</h2>
    <p className="mt-1 text-sm text-ink/75">Alla tider är klubbens lokala tid i Sverige. Alla godkända klubbmedlemmar kan se passet.</p>
    <form onSubmit={submit} className="mt-4 space-y-4" aria-busy={busy}>
      <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
        <label className="font-semibold sm:col-span-2">Rubrik<input autoFocus required maxLength={120} value={draft.title} onChange={e => change('title', e.target.value)} className={inputClass} /></label>
        <label className="font-semibold">Hall eller plan<select value={draft.resource_id} onChange={e => { const r = week.resources.find(r => r.id === e.target.value); setDraft(d => ({ ...d, resource_id: e.target.value, area_mask: (1 << (r?.zones ?? 1)) - 1 })); }} className={inputClass}>{week.resources.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
        <label className="font-semibold">Datum<input type="date" required min={week.week} max={addDays(week.week, 6)} value={draft.day} onChange={e => change('day', e.target.value)} className={inputClass} /></label>
        <label className="font-semibold">Start<input type="time" required step={300} value={formatTime(draft.start_min)} onChange={e => change('start_min', parseTime(e.target.value))} className={inputClass} /></label>
        <label className="font-semibold">Slut<select value={draft.end_min} onChange={e => change('end_min', Number(e.target.value))} className={inputClass}>{Array.from({ length: 288 }, (_, i) => (i + 1) * 5).map(n => <option key={n} value={n}>{formatTime(n)}</option>)}</select></label>
        <fieldset className="sm:col-span-2"><legend className="font-semibold">Yta</legend><div className="mt-2 flex flex-wrap gap-3">
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={draft.area_mask === (1 << (resource?.zones ?? 1)) - 1} onChange={e => change('area_mask', e.target.checked ? (1 << (resource?.zones ?? 1)) - 1 : 0)} />Hela ytan</label>
          {(resource?.zones ?? 1) > 1 && Array.from({ length: resource?.zones ?? 1 }, (_, i) => <label key={i} className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={!!(draft.area_mask & (1 << i))} onChange={e => change('area_mask', e.target.checked ? draft.area_mask | (1 << i) : draft.area_mask & ~(1 << i))} />Del {i + 1}</label>)}
        </div></fieldset>
        <label className="font-semibold">Klubbgrupp (valfritt)<select value={draft.group_id ?? ''} onChange={e => change('group_id', e.target.value || null)} className={inputClass}><option value="">Ingen grupp</option>{week.groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
        <label className="font-semibold">Sparad klubbana (valfritt)<select value={draft.saved_course_id ?? ''} onChange={e => change('saved_course_id', e.target.value || null)} className={inputClass}><option value="">Ingen bana</option>{draft.saved_course_id && !week.courses.some(c => c.id === draft.saved_course_id) && <option value={draft.saved_course_id}>Tidigare kopplad bana – inte delad längre</option>}{week.courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        {!week.courses.length && <p className="text-sm text-ink/70 sm:col-span-2">Det finns inga sparade banor som är delade med klubben. Passet kan sparas utan bana.</p>}
        <label className="font-semibold sm:col-span-2">Anteckning (valfritt)<textarea maxLength={1000} rows={3} value={draft.note} onChange={e => change('note', e.target.value)} className={inputClass} /></label>
      </fieldset>
      {collisions.length > 0 && <div role="status" className="rounded-xl bg-amber-50 p-3 text-amber-950"><p className="font-bold">Krock med sparade pass</p><ul>{collisions.map(s => <li key={s.id}>{formatTime(s.start_min)}–{formatTime(s.end_min)} · {s.title} · {areaLabel(s.area_mask, resource?.zones ?? 1)}</li>)}</ul><p className="mt-1 text-sm">Välj en annan tid eller en ledig del av ytan.</p></div>}
      <FormError error={error} onReload={onReload} />
      <div className="flex flex-wrap gap-3"><button disabled={busy} className={buttonClass} type="submit">{busy ? 'Sparar…' : 'Spara pass'}</button><button type="button" disabled={busy} className={secondaryClass} onClick={onClose}>Avbryt</button>{session && <button type="button" disabled={busy} className={`${secondaryClass} text-red-800`} onClick={() => setConfirmDelete(true)}>Ta bort pass</button>}</div>
      {confirmDelete && <div className="rounded-xl border border-red-300 p-3"><p>Ta bort ”{session?.title}”? Tiden blir ledig för andra.</p><div className="mt-2 flex flex-wrap gap-3"><button type="button" disabled={busy} className={secondaryClass} onClick={remove}>Ja, ta bort passet</button><button type="button" disabled={busy} className={secondaryClass} onClick={() => setConfirmDelete(false)}>Behåll passet</button></div></div>}
    </form>
  </section>;
}

export function ResourceForm({ club, resource, onSaved, onClose, onReload }: CommonProps & { resource?: Resource }) {
  const [id] = useState(() => resource?.id ?? crypto.randomUUID());
  const [draft, setDraft] = useState<ResourceDraft>(() => resource ? { name: resource.name, kind: resource.kind, zones: resource.zones } : { name: '', kind: 'hall', zones: 1 });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const mutate = async (remove: boolean) => {
    if (busy) return;
    if (!remove && !draft.name.trim()) { setError('Ge ytan ett namn.'); return; }
    setBusy(true); setError(null);
    try { await planningApi.command(club, remove ? 'delete_resource' : resource ? 'update_resource' : 'create_resource', id, resource?.revision ?? null, remove ? {} : { ...draft, name: draft.name.trim() }); onSaved(remove ? 'Ytan har tagits bort.' : 'Ytan har sparats.'); }
    catch (e) { setError(messageOf(e)); } finally { setBusy(false); }
  };
  return <section className="rounded-2xl border-2 border-forest bg-white p-4 sm:p-6" aria-labelledby="resource-heading"><h2 id="resource-heading" className="font-display text-3xl">{resource ? 'Ändra yta' : 'Ny hall eller plan'}</h2>
    <form onSubmit={e => { e.preventDefault(); void mutate(false); }} className="mt-4 space-y-4" aria-busy={busy}>
      <fieldset disabled={busy} className="space-y-4">
        <label className="block font-semibold">Namn<input autoFocus required maxLength={100} value={draft.name} onChange={e => setDraft(d => ({ ...d, name: e.target.value }))} className={inputClass} /></label>
        <label className="block font-semibold">Typ<select value={draft.kind} onChange={e => setDraft(d => ({ ...d, kind: e.target.value as ResourceDraft['kind'] }))} className={inputClass}><option value="hall">Hall</option><option value="outdoor">Utomhusplan</option></select></label>
        <label className="block font-semibold">Indelning<select value={draft.zones} onChange={e => setDraft(d => ({ ...d, zones: Number(e.target.value) as ResourceDraft['zones'] }))} className={inputClass}><option value={1}>En hel yta</option><option value={2}>Två delar</option><option value={4}>Fyra delar</option></select></label>
        <p className="text-sm text-ink/75">Delarna kan bokas samtidigt. Hela ytan blockerar alla delar. Indelningen kan bara ändras när ytan saknar sparade pass.</p>
      </fieldset>
      <FormError error={error} onReload={onReload} />
      <div className="flex flex-wrap gap-3"><button disabled={busy} className={buttonClass}>{busy ? 'Sparar…' : 'Spara yta'}</button><button type="button" disabled={busy} className={secondaryClass} onClick={onClose}>Avbryt</button>{resource && <button type="button" disabled={busy} className={secondaryClass} onClick={() => setConfirmDelete(true)}>Ta bort yta</button>}</div>
      {confirmDelete && <div className="rounded-xl border border-red-300 p-3"><p>Ta bort ”{resource?.name}”? Ytor med sparade pass kan inte tas bort.</p><div className="mt-2 flex flex-wrap gap-3"><button type="button" disabled={busy} className={secondaryClass} onClick={() => void mutate(true)}>Ja, ta bort ytan</button><button type="button" disabled={busy} className={secondaryClass} onClick={() => setConfirmDelete(false)}>Behåll ytan</button></div></div>}
    </form>
  </section>;
}
