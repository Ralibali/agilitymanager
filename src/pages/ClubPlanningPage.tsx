import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ChevronLeft, ChevronRight, RefreshCw, CalendarDays } from 'lucide-react';
import { SiteNav } from '@/components/SiteNav';
import { SiteFooter } from '@/components/SiteFooter';
import { Seo } from '@/components/Seo';
import { AuthDialog } from '@/components/AuthDialog';
import { useAuth } from '@/hooks/useAuth';
import { planningApi, messageOf } from '@/features/club-planning/api';
import { clubPlanningEnabled } from "@/features/club-planning/config";
import { addDays, mondayOf, stockholmToday, dayLabel, formatTime, areaLabel } from '@/features/club-planning/model';
import type { Club, Resource, Session, Week } from '@/features/club-planning/model';
import { ResourceForm, SessionForm } from '@/features/club-planning/PlanningForms';
import { buttonClass, secondaryClass, inputClass } from '@/features/club-planning/styles';
import '@/styles/account-experience.css';

type Load<T> = { data: T; error?: never } | { error: string; data?: never } | null;
function useLoad<T>(loader: () => Promise<T>): Load<T> {
  const [result, setResult] = useState<Load<T>>(null);
  useEffect(() => {
    let active = true;
    loader().then(data => { if (active) setResult({ data }); }, error => { if (active) setResult({ error: messageOf(error) }); });
    return () => { active = false; };
  }, [loader]);
  return result;
}
function Loading() { return <p role="status" className="py-8">Hämtar klubbplaneringen…</p>; }
function Failure({ error, retry }: { error: string; retry: () => void }) {
  return <div role="alert" className="space-y-3 rounded-xl border border-red-300 bg-red-50 p-4 text-red-900"><p>{error}</p><button className={secondaryClass} onClick={retry}>Försök igen</button></div>;
}
function CourseLink({ club, session }: { club: string; session: Session }) {
  const [copy, setCopy] = useState<Awaited<ReturnType<typeof planningApi.course>> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!session.saved_course_id || !session.course_name) return session.saved_course_id ? <p className="text-sm text-ink/70">Banan delas inte längre med klubben.</p> : null;
  const prepare = async () => {
    if (!session.saved_course_id || busy) return;
    setBusy(true); setError(null);
    try { setCopy(await planningApi.course(club, session.saved_course_id)); }
    catch (e) { setError(messageOf(e)); } finally { setBusy(false); }
  };
  const download = () => {
    if (!copy) return;
    const url = URL.createObjectURL(new Blob([copy.json], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'klubbana-kopia.json'; a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <div className="text-sm">
    <p>Bana: {session.course_name}</p>
    {!copy ? <button className="min-h-11 font-semibold text-forest underline" disabled={busy} onClick={prepare}>{busy ? 'Hämtar bana…' : 'Förbered en bankopia'}</button> : <div className="mt-1">
      {copy.href ? <Link to={copy.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-forest underline">Öppna kopian i banplaneraren</Link> : <><p>Banan är för stor för en länk. Importera JSON-filen i banplaneraren.</p><button className={secondaryClass} onClick={download}>Hämta bankopia som JSON</button></>}
      {copy.warnings.length > 0 && <p className="text-amber-900">Importen justerade banan: {copy.warnings.join(' ')}</p>}
      <p className="text-ink/70">Kopian ändrar inte klubbens sparade bana. En länk till kopian kan öppnas av den som får länken.</p>
    </div>}
    {error && <p role="alert" className="text-red-800">{error}</p>}
  </div>;
}

type Editor = { kind: 'resource'; resource?: Resource } | { kind: 'session'; session?: Session; day: string } | null;
function WeekContents({ club, data, reload, saved }: { club: Club; data: Week; reload: () => void; saved: (text: string) => void }) {
  const [editor, setEditor] = useState<Editor>(null);
  const [filter, setFilter] = useState('');
  const common = { club: club.id, onSaved: saved, onClose: () => setEditor(null), onReload: reload };
  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <label className="min-w-52 font-semibold">Visa yta<select className={inputClass} value={filter} onChange={e => setFilter(e.target.value)}><option value="">Alla hallar och planer</option>{data.resources.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
      <div className="flex flex-wrap gap-2"><button className={secondaryClass} disabled={!!editor} onClick={reload}><RefreshCw className="mr-1 inline h-4 w-4" aria-hidden />Hämta veckan igen</button><button className={buttonClass} disabled={!data.resources.length || !!editor} onClick={() => setEditor({ kind: 'session', day: data.week })}>Nytt pass</button></div>
    </div>
    <details className="rounded-2xl border border-ink/20 bg-white p-4" open={!data.resources.length}>
      <summary className="cursor-pointer font-bold">Hallar och planer ({data.resources.length})</summary>
      {!data.resources.length ? <p className="my-3">Klubben har inga ytor ännu. {data.can_manage_resources ? 'Lägg till klubbens första hall eller plan.' : 'Klubbens skapare behöver lägga till en hall eller plan innan ni kan boka pass.'}</p> : <ul className="my-3 space-y-3">{data.resources.map(r => <li key={r.id} className="flex flex-wrap items-center justify-between gap-2"><span><strong>{r.name}</strong> · {r.kind === 'hall' ? 'Hall' : 'Utomhus'} · {r.zones === 1 ? 'En hel yta' : `${r.zones} delar`}</span>{data.can_manage_resources && <button className={secondaryClass} disabled={!!editor} onClick={() => setEditor({ kind: 'resource', resource: r })} aria-label={`Ändra ${r.name}`}>Ändra</button>}</li>)}</ul>}
      {data.can_manage_resources && <button className={secondaryClass} disabled={!!editor} onClick={() => setEditor({ kind: 'resource' })}>Lägg till hall eller plan</button>}
    </details>
    {editor?.kind === 'session' && <SessionForm key={editor.session?.id ?? 'new-session'} {...common} week={data} session={editor.session} day={editor.day} />}
    {editor?.kind === 'resource' && <ResourceForm key={editor.resource?.id ?? 'new-resource'} {...common} resource={editor.resource} />}
    <section aria-label="Veckans pass" className="grid items-start gap-4 lg:grid-cols-2">
      {Array.from({ length: 7 }, (_, i) => addDays(data.week, i)).map(day => {
        const sessions = data.sessions.filter(s => s.day === day && (!filter || filter === s.resource_id));
        return <section key={day} aria-label={dayLabel(day)} className="min-w-0 rounded-2xl border border-ink/20 bg-white p-4">
          <h2 className="mb-3 font-display text-2xl capitalize">{dayLabel(day)}</h2>
          {sessions.length ? <ul className="space-y-3">{sessions.map(s => { const r = data.resources.find(r => r.id === s.resource_id); return <li key={`${s.id}:${s.revision}`} className="min-w-0 break-words rounded-xl border-l-4 border-forest bg-forest/5 p-3">
            <p className="font-bold tabular-nums">{formatTime(s.start_min)}–{formatTime(s.end_min)}</p><h3 className="mt-1 font-bold">{s.title}</h3>
            <p className="text-sm">{r?.name} · {areaLabel(s.area_mask, r?.zones ?? 1)}</p>
            {s.group_name && <p className="text-sm">Grupp: {s.group_name}</p>}
            {s.note && <p className="my-2 whitespace-pre-wrap text-sm">{s.note}</p>}
            <CourseLink club={club.id} session={s} />
            {s.can_edit && <button className="mt-2 min-h-11 font-semibold text-forest underline" disabled={!!editor} onClick={() => setEditor({ kind: 'session', session: s, day: s.day })} aria-label={`Ändra ${s.title}`}>Ändra pass</button>}
          </li>; })}</ul> : <p className="text-sm text-ink/65">Inga pass på de valda ytorna.</p>}
          {data.resources.length > 0 && <button className="mt-3 min-h-11 text-sm font-semibold text-forest underline" disabled={!!editor} onClick={() => setEditor({ kind: 'session', day })}>Lägg till pass {dayLabel(day)}</button>}
        </section>;
      })}
    </section>
    <p className="text-sm text-ink/70">Medlemmar ändrar sina egna pass. Klubbens skapare kan även ändra andra pass och sköta ytorna. Klubbschemat reserverar tid och yta; deltagaranmälan och betalning hanteras separat.</p>
  </div>;
}
function WeekLoader({ club, monday, reload, saved }: { club: Club; monday: string; reload: () => void; saved: (text: string) => void }) {
  const loader = useCallback(() => planningApi.week(club.id, monday), [club.id, monday]);
  const result = useLoad(loader);
  if (!result) return <Loading />;
  if (result.error !== undefined) return <Failure error={result.error} retry={reload} />;
  return <WeekContents club={club} data={result.data} reload={reload} saved={saved} />;
}
function Workspace({ club }: { club: Club }) {
  const [monday, setMonday] = useState(() => mondayOf(stockholmToday()));
  const [version, setVersion] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const reload = () => setVersion(v => v + 1);
  const saved = (text: string) => { setNotice(text); reload(); };
  const move = (day: string) => { setNotice(null); setMonday(day); };
  return <div className="mt-6 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-display text-2xl">{dayLabel(monday)} – {dayLabel(addDays(monday, 6))}</h2>
      <div className="flex flex-wrap gap-2"><button className={secondaryClass} aria-label="Föregående vecka" disabled={monday <= '2000-01-03'} onClick={() => move(addDays(monday, -7))}><ChevronLeft className="h-5 w-5" /></button><button className={secondaryClass} onClick={() => move(mondayOf(stockholmToday()))}>Denna vecka</button><button className={secondaryClass} aria-label="Nästa vecka" disabled={monday >= '2100-12-20'} onClick={() => move(addDays(monday, 7))}><ChevronRight className="h-5 w-5" /></button></div>
    </div>
    {notice && <p role="status" className="rounded-xl bg-forest/10 p-3 text-forest">{notice}</p>}
    <WeekLoader key={`${club.id}:${monday}:${version}`} club={club} monday={monday} reload={reload} saved={saved} />
  </div>;
}
function ClubPicker({ clubs }: { clubs: Club[] }) {
  const [selected, setSelected] = useState(clubs[0]?.id ?? '');
  const club = clubs.find(c => c.id === selected);
  if (!club) return <div className="rounded-2xl border border-ink/20 bg-white p-6"><h2 className="font-display text-2xl">Inget godkänt klubbmedlemskap</h2><p className="mt-2">Planeringen använder dina befintliga klubbmedlemskap. Be klubbansvarig kontrollera att ditt konto har ett godkänt medlemskap. Inga klubbar skapas automatiskt.</p><Link className="mt-3 inline-flex min-h-11 items-center font-bold text-forest underline" to="/mitt-agilitymanager">Till mitt konto</Link></div>;
  return <><label className="block max-w-lg font-semibold">Klubb<select className={inputClass} value={selected} onChange={e => setSelected(e.target.value)}>{clubs.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><Workspace key={club.id} club={club} /></>;
}
function ClubsLoader({ retry }: { retry: () => void }) {
  const result = useLoad(planningApi.clubs);
  if (!result) return <Loading />;
  if (result.error !== undefined) return <Failure error={result.error} retry={retry} />;
  return <ClubPicker clubs={result.data} />;
}
export default function ClubPlanningPage() {
  const { user, loading } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);
  return <div className="am-personal min-h-screen bg-paper text-ink">
    <Seo title="Klubbplanering — AgilityManager" description="Planera klubbens hallar, ytor och träningspass vecka för vecka." canonicalPath="/klubbplanering" noIndex />
    <SiteNav />
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-28 sm:px-6">
      <p className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-forest"><CalendarDays className="h-4 w-4" aria-hidden />Klubbens träning</p>
      <h1 className="font-display text-4xl sm:text-5xl">Klubbplanering</h1>
      <p className="mb-7 mt-3 max-w-2xl text-ink/75">Samla halltider och träningspass i en gemensam vecka. Se lediga delar, koppla en klubbgrupp och använd banor som redan delas med klubben.</p>
      {!clubPlanningEnabled ? <section className="rounded-2xl border border-ink/20 bg-white p-6"><h2 className="font-display text-2xl">Klubbplaneringen är inte öppnad ännu</h2><p className="mt-2">Den blir tillgänglig här när klubbschemat är redo.</p><Link to="/traning" className="mt-3 inline-flex min-h-11 items-center font-bold text-forest underline">Till min träning</Link></section>
        : loading ? <Loading /> : !user ? <section className="rounded-2xl border border-ink/20 bg-white p-6"><h2 className="font-display text-2xl">Logga in för att se din klubb</h2><p className="my-3">Du behöver ett konto med godkänt medlemskap i en befintlig klubb.</p><button className={buttonClass} onClick={() => setAuthOpen(true)}>Logga in</button></section>
        : <ClubsLoader key={`${user.id}:${attempt}`} retry={() => setAttempt(n => n + 1)} />}
      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} />
    </main>
    <SiteFooter />
  </div>;
}
