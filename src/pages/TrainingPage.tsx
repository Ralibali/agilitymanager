import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import {
  CalendarDays,
  Check,
  Copy,
  Download,
  Plus,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import "@/styles/account-experience.css";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { Seo } from "@/components/Seo";
import { COURSE_BANK } from "@/features/course-planner-v2/courseBank";
import { listLocalCourses } from "@/features/course-planner-v2/localCourses";
import { fmtDate } from "@/lib/format";
import { useAuth } from "@/hooks/useAuth";
import { profileLabel, useDogProfile } from "@/lib/dogMatch";
import { useDogResults } from "@/lib/dogResults";
import { suggestNextSession } from "@/features/training/nextSession";
import { draftOwner } from "@/features/training/trainingDrafts";
import { useTrainingDrafts } from "@/features/training/useTrainingDrafts";
import {
  loadTraining,
  parseSession,
  parseTrainingCourse,
  parseTrainingFile,
  saveTraining,
  serializeTraining,
  sessionText,
  TRAINING_KEY,
  type TrainingSession,
} from "@/features/training/trainingPlans";

const inputClass =
  "mt-2 w-full min-h-11 rounded-xl border border-ink/20 bg-white px-3 py-2.5 text-base font-normal focus:outline-2 focus:outline-forest";
const buttonClass =
  "am-button am-button-secondary";
function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(d.getDate()).padStart(2, "0")}`;
}
function blankSession(
  course: TrainingSession["course"] = null
): TrainingSession {
  return {
    id: crypto.randomUUID(),
    title: "",
    dog: "",
    date: localToday(),
    goal: "",
    course,
    completed: false,
    reflection: "",
    nextStep: "",
    videoUrl: "",
  };
}
function download(text: string, name: string, type = "application/json") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function TrainingPage() {
  const { user, loading } = useAuth();
  const owner = loading ? null : draftOwner(user?.id ?? null);
  const [handoffOwner, setHandoffOwner] = useState<string | null>(null);
  // Capture the first resolved identity, never the temporary guest state while
  // auth is loading. A later account must not inherit the planner handoff.
  if (owner !== null && handoffOwner === null) setHandoffOwner(owner);
  if (owner === null || handoffOwner === null) return (
    <div className="am-personal min-h-screen bg-paper text-ink">
      <Seo title="Träningsplan | AgilityManager" description="Planera agilitypass med en bana och ett tydligt mål. Följ upp träningen och spara nästa steg." canonicalPath="/traning" noIndex />
      <SiteNav />
      <main className="am-workspace"><h1 className="am-page-title">Min träning</h1><p role="status">Läser dina lokala utkast…</p></main>
      <SiteFooter />
    </div>
  );
  return <TrainingWorkspace key={owner} owner={owner} allowHandoff={owner === handoffOwner} />;
}

function ResultSuggestion({ disabled, onUse }: {
  disabled: boolean;
  onUse: (session: TrainingSession) => void;
}) {
  const { activeId, profile, profiles } = useDogProfile();
  const { store } = useDogResults();
  const plan = suggestNextSession(store.results, activeId, localToday());
  if (!plan) return null;
  const dog = profileLabel(profile, profiles.findIndex((p) => p.id === activeId));

  return (
    <section aria-label="Passförslag från resultatloggen" className="mb-6 rounded-[14px] border border-ink/15 bg-white p-5 print:hidden">
      <p className="am-card-kicker text-forest">Förslag för {dog}</p>
      <h2 className="mt-2 text-xl font-medium">{plan.title}</h2>
      <p className="mt-2 max-w-2xl">{plan.goal}</p>
      <div className="mt-3 text-sm text-ink/75">
        <p>{plan.basis}</p>
        <p>{plan.detail}</p>
        {plan.focus === "baseline" && <p className="mt-1">Färre än tre kända utfall. Det här är en grundövning.</p>}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button type="button" className={buttonClass} disabled={disabled}
          onClick={() => onUse({ ...blankSession(), dog, title: plan.title, goal: plan.goal })}>
          Skapa utkast av förslaget
        </button>
        <Link to="/resultat" className="font-medium underline">Se lopp eller byt hund</Link>
      </div>
    </section>
  );
}

function TrainingWorkspace({ owner, allowHandoff }: { owner: string; allowHandoff: boolean }) {
  const [params] = useSearchParams();
  const { state, key: locationKey } = useLocation();
  const navigate = useNavigate();
  const [initial] = useState(() => {
    try {
      return { sessions: loadTraining(), error: "" };
    } catch {
      return {
        sessions: [],
        error:
          "Dina sparade pass kunde inte läsas. Exportera den sparade filen innan du återställer. Inget har skrivits över.",
      };
    }
  });
  const [sessions, setSessions] = useState(initial.sessions);
  const [storageError, setStorageError] = useState(initial.error);
  const courses = useMemo(
    () => [
      ...COURSE_BANK.filter((c) => c.bankKind === "original").map((c) => ({
        name: c.label,
        href: `/banplanerare?template=${encodeURIComponent(c.key)}`,
      })),
      ...listLocalCourses().map((c) => ({
        name: c.name,
        href: `/banplanerare?bana=${btoa(
          unescape(encodeURIComponent(JSON.stringify(c.data)))
        )
          .replace(/\+/g, "-")
          .replace(/\//g, "_")
          .replace(/=+$/, "")}`,
      })),
    ],
    []
  );
  const [handoff] = useState(() => {
    if (!allowHandoff || (state?.trainingDraftOwner && state.trainingDraftOwner !== owner)) return null;
    const fromPlanner = parseTrainingCourse(state?.trainingCourse);
    if (fromPlanner) return { session: blankSession(fromPlanner), source: `${locationKey}:planner` };
    const templateKey = params.get("template");
    const template = templateKey && COURSE_BANK.find((course) => course.key === templateKey);
    return template ? { session: blankSession({
      name: template.label,
      href: `/banplanerare?template=${encodeURIComponent(template.key)}`,
    }), source: `${locationKey}:${template.key}` } : null;
  });
  useLayoutEffect(() => {
    if (!handoff || window.history.state?.usr?.trainingDraftOwner === owner) return;
    // Keep ownership on this existing navigation entry too. Otherwise another
    // account could replay the old planner handoff after Reload/Back, when the
    // component's first-owner state has been reset. Preserve Router's key/idx.
    window.history.replaceState({
      ...window.history.state, usr: { ...state, trainingDraftOwner: owner },
    }, "");
  }, [handoff, owner, state]);
  const recovery = useTrainingDrafts(owner, handoff);
  const draft = recovery.editor?.session ?? null;
  const dirty = recovery.editor?.dirty ?? false;
  const finishCourseHandoff = () => {
    if (state?.trainingCourse || params.has("template")) {
      void navigate("/traning", { replace: true, preventScrollReset: true });
    }
  };
  const [filter, setFilter] = useState<"all" | "planned" | "done">("all");
  const [importing, setImporting] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const editor = useRef<HTMLFormElement>(null);
  const snapshot = useRef(serializeTraining(initial.sessions));
  const persist = (update: TrainingSession[] | ((current: TrainingSession[]) => TrainingSession[])) => {
    if (storageError) return false;
    try {
      // Never silently replace changes saved from another open tab.
      const current = loadTraining();
      if (serializeTraining(current) !== snapshot.current)
        throw new Error(
          "Passen har ändrats i en annan flik. Exportera dina pass och ladda sedan om sidan."
        );
      const next = typeof update === "function" ? update(current) : update;
      saveTraining(next);
      snapshot.current = serializeTraining(next);
      setSessions(next);
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Kunde inte spara.");
      return false;
    }
  };
  const openDraft = async (value: TrainingSession) => {
    if (!await recovery.controller.open(value, sessions.find((session) => session.id === value.id) ?? null)) return;
    window.setTimeout(() => {
      editor.current?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
        block: "start",
      });
      editor.current?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
    }, 0);
  };
  const change = <K extends keyof TrainingSession>(
    key: K,
    value: TrainingSession[K]
  ) => {
    recovery.controller.change(key, value);
  };
  const displayed = sessions
    .filter(
      (s) =>
        filter === "all" || (filter === "done" ? s.completed : !s.completed)
    )
    .sort((a, b) => Number(a.completed) - Number(b.completed)
      || (a.completed ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
  const pending = sessions.filter((s) => !s.completed).length;
  const nextSession = sessions.filter((s) => !s.completed && s.date >= localToday()).sort((a, b) => a.date.localeCompare(b.date))[0];
  return (
    <div className="am-personal min-h-screen bg-paper text-ink">
      <Seo
        title="Träningsplan | AgilityManager"
        description="Planera agilitypass med en bana och ett tydligt mål. Följ upp träningen och spara nästa steg."
        canonicalPath="/traning"
        noIndex
      />
      <div className="print:hidden">
        <SiteNav />
      </div>
      <main className="am-workspace">
        <p className="am-card-kicker flex items-center gap-2 text-forest">
          <CalendarDays size={15} aria-hidden /> Från bana till träning
        </p>
        <h1 className="am-page-title">
          Min träning
        </h1>
        <p className="am-page-subtitle max-w-2xl leading-relaxed">
          Välj bana, planera vad ni ska öva och skriv ner vad som fungerade.
          Nästa pass börjar där det förra slutade.
        </p>
        <p className="mt-3 max-w-2xl text-sm text-ink/75">
          Sparade pass finns lokalt i den här webbläsaren, även utan konto.
          Utkast hålls isär mellan inloggade konton och användning utan konto.
          De synkas inte mellan enheter. Exportera en säkerhetskopia för att flytta passen. Film delas bara som länk.
        </p>
        <div className="my-7 flex flex-wrap gap-3 print:hidden">
          <button
            className="am-button am-button-primary"
            disabled={Boolean(storageError) || !recovery.ready || recovery.busy}
            onClick={() => { void openDraft(blankSession()); }}
          >
            <Plus size={18} /> Nytt träningspass
          </button>
          <button
            className={buttonClass}
            disabled={!sessions.length}
            onClick={() =>
              download(serializeTraining(sessions), "agility-traningspass.json")
            }
          >
            <Download size={18} /> Exportera pass
          </button>
          <button
            className={buttonClass}
            disabled={Boolean(storageError) || importing}
            onClick={() => fileInput.current?.click()}
          >
            <Upload size={18} /> {importing ? "Läser filen…" : "Importera pass"}
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            className="hidden"
            aria-label="Importera träningsfil"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              setImporting(true);
              try {
                if (file.size > 3_000_000)
                  throw new Error("Filen är för stor. Högst 3 MB.");
                const added = parseTrainingFile(await file.text()).map((s) => ({
                  ...s,
                  id: crypto.randomUUID(),
                }));
                if (persist((current) => [...current, ...added]))
                  toast.success(`${added.length} pass importerade som kopior.`);
              } catch (error) {
                toast.error(
                  error instanceof Error
                    ? error.message
                    : "Kunde inte läsa filen."
                );
              } finally { setImporting(false); }
            }}
          />
        </div>
        <ResultSuggestion
          disabled={Boolean(storageError) || !recovery.ready || recovery.busy}
          onUse={(value) => { void openDraft(value); }}
        />
        {!recovery.ready && !recovery.error && <p role="status">Läser lokala utkast…</p>}
        {recovery.error && <div role="alert" className="mb-5 rounded-xl border border-ink/20 bg-white p-4 text-sm">
          <p>{recovery.error}</p>
          <div className="mt-3 flex flex-wrap gap-4">
            {draft && !recovery.manual && <button type="button" className="font-medium underline" onClick={() => download(JSON.stringify({ version: 1, draft }, null, 2), "agility-traningsutkast.json")}>Exportera utkastets text</button>}
            <button type="button" className="font-medium underline" onClick={() => window.location.reload()}>Ladda om</button>
            {!recovery.ready && <button type="button" className="font-medium underline" onClick={() => recovery.controller.continueWithoutRecovery()}>Fortsätt utan utkastskydd</button>}
          </div>
        </div>}
        {recovery.manual && <div className="mb-5 text-sm">
          <p role="status">Utkastskyddet är inte tillgängligt. Spara passet eller exportera texten innan du lämnar sidan. Befintliga utkast ändras inte.</p>
          {draft && <button type="button" className="mt-2 font-medium underline" onClick={() => download(JSON.stringify({ version: 1, draft }, null, 2), "agility-traningsutkast.json")}>Exportera utkastets text</button>}
        </div>}
        {recovery.drafts.some((record) => record.sessionId !== draft?.id) && <section aria-label="Lokala utkast" className="mb-5 text-sm">
          <p className="font-medium">Fortsätt ett annat utkast i den här webbläsaren</p>
          <div className="mt-2 flex flex-wrap gap-3">
            {recovery.drafts.filter((record) => record.sessionId !== draft?.id).map((record) => <button key={record.sessionId} type="button" className={buttonClass} disabled={recovery.busy}
              onClick={() => { void recovery.controller.resume(record.sessionId); }}>
              Fortsätt utkast: {record.content?.session.title || "Namnlöst pass"}
            </button>)}
          </div>
        </section>}
        {sessions.length > 0 && <div className="am-training-summary" aria-label="Träningsöversikt">
          <div className="am-stat-card"><p>Planerade</p><p>{pending}</p><p>pass att följa upp</p></div>
          <div className="am-stat-card"><p>Genomförda</p><p>{sessions.length - pending}</p><p>pass i din historik</p></div>
          <div className="am-stat-card am-next-session"><p>Nästa pass</p><p>{nextSession ? fmtDate(nextSession.date) : "—"}</p><p>{nextSession?.title ?? "Planera något att se fram emot"}</p></div>
        </div>}
        {storageError && (
          <div
            role="alert"
            className="my-6 rounded-2xl border border-ink/15 bg-tang/20 p-5"
          >
            <p>{storageError}</p>
            <div className="mt-3 flex flex-wrap gap-3">
              <button
                className={buttonClass}
                onClick={() => {
                  try {
                    download(
                      localStorage.getItem(TRAINING_KEY) ?? "",
                      "agility-traning-aterstallning.json"
                    );
                  } catch {
                    toast.error("Lagringen kunde inte läsas.");
                  }
                }}
              >
                Exportera sparad fil
              </button>
              <button
                className={buttonClass}
                onClick={() => {
                  if (
                    window.confirm(
                      "Återställ träningsplaneringen? Den sparade filen tas bort. Exportera den först."
                    )
                  ) {
                    try {
                      localStorage.removeItem(TRAINING_KEY);
                      setStorageError("");
                      snapshot.current = serializeTraining([]);
                    } catch {
                      toast.error("Kunde inte återställa.");
                    }
                  }
                }}
              >
                Återställ
              </button>
            </div>
          </div>
        )}
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <section aria-label="Sparade träningspass">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-medium">
                {pending} planerade · {sessions.length - pending} genomförda
              </h2>
              <select
                className="min-h-11 rounded-xl border border-ink/20 bg-white px-3 text-sm"
                aria-label="Filtrera träningspass"
                value={filter}
                onChange={(e) => setFilter(e.target.value as typeof filter)}
              >
                <option value="all">Alla pass</option>
                <option value="planned">Planerade</option>
                <option value="done">Genomförda</option>
              </select>
            </div>
            {!displayed.length && (
              <div className="rounded-2xl border border-dashed border-ink/25 p-8">
                <p className="font-medium">
                  {sessions.length
                    ? "Inga pass matchar filtret."
                    : "Börja med det ni vill bli bättre på."}
                </p>
                <p className="mt-2 text-ink/65">
                  {sessions.length
                    ? "Välj alla pass för att se både planerade och genomförda träningspass."
                    : "Till exempel: en lugn start, en tydlig sväng eller en säker slalomingång. Välj sedan en bana som passar målet."}
                </p>
                {sessions.length ? (
                  <button type="button" className="mt-4 font-medium underline" onClick={() => setFilter("all")}>Visa alla pass</button>
                ) : (
                  <Link to="/banor" className="mt-4 inline-block font-medium underline">Hitta en bana i biblioteket</Link>
                )}
              </div>
            )}
            <div className="space-y-4">
              {displayed.map((s) => (
                <article
                  key={s.id}
                  className="rounded-2xl border border-ink/15 bg-white p-5 "
                >
                  <p className="text-sm text-ink/75">
                    {fmtDate(s.date)}
                    {s.dog && ` · ${s.dog}`} ·{" "}
                    {s.completed ? "Genomfört" : "Planerat"}
                  </p>
                  <h3 className="mt-2 text-xl font-medium">{s.title}</h3>
                  <p className="mt-2 whitespace-pre-wrap break-words">
                    {s.goal}
                  </p>
                  {s.course && (
                    <Link
                      className="mt-3 inline-block font-medium underline"
                      to={s.course.href}
                    >
                      Öppna {s.course.name}
                    </Link>
                  )}
                  {s.nextStep && (
                    <p className="mt-3 whitespace-pre-wrap break-words text-sm">
                      <strong>Nästa steg:</strong> {s.nextStep}
                    </p>
                  )}
                  <div className="mt-4 flex flex-wrap gap-3 print:hidden">
                    <button
                      className={buttonClass}
                      disabled={!recovery.ready || recovery.busy}
                      onClick={() => { void openDraft(s); }}
                    >
                      {s.completed
                        ? "Visa och redigera"
                        : "Följ upp / redigera"}
                    </button>
                    <button
                      className="font-medium underline"
                      disabled={!recovery.ready || recovery.busy}
                      onClick={() =>
                        openDraft({
                          ...blankSession(s.course),
                          title: s.title,
                          dog: s.dog,
                          goal: s.nextStep || s.goal,
                        })
                      }
                    >
                      Planera nästa pass
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
          {draft ? (
            <form
              ref={editor}
              className="scroll-mt-32 rounded-[14px] border border-ink/15 bg-white p-5 sm:p-7"
              onSubmit={async (e) => {
                e.preventDefault();
                const saved = await recovery.controller.save((value, base) => {
                  const valid = parseSession(value);
                  if (!valid) throw new Error("Kontrollera titel, mål, datum och eventuell filmlänk (https).");
                  if (!persist((current) => {
                    const existing = current.find((session) => session.id === valid.id) ?? null;
                    if (JSON.stringify(existing) !== JSON.stringify(base)) throw new Error("Det sparade passet har ändrats sedan utkastet påbörjades. Exportera utkastet innan du laddar om.");
                    return existing ? current.map((session) => session.id === valid.id ? valid : session) : [...current, valid];
                  })) throw new Error("Passet kunde inte sparas. Utkastet finns kvar. Kontrollera lagringen och försök igen.");
                  return valid;
                });
                if (saved) {
                  finishCourseHandoff();
                  toast.success("Träningspasset är sparat i webbläsaren.");
                }
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-2xl font-medium">
                  {sessions.some((s) => s.id === draft.id) ? "Ditt träningspass" : "Planera ett pass"}
                </h2>
                <button type="button" aria-label="Stäng träningspasset" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl hover:bg-ink/5"
                  disabled={recovery.busy}
                  onClick={async () => {
                    if (await recovery.controller.close()) finishCourseHandoff();
                  }}><X size={18} aria-hidden /></button>
              </div>
              <p role="status" className="mt-2 text-sm text-ink/75">
                {dirty
                  ? recovery.manual ? "Osparade ändringar – utkastskydd saknas"
                  : recovery.error && recovery.unprotected ? "Utkastet kunde inte bevaras. Exportera texten innan du lämnar sidan."
                  : recovery.unprotected ? "Sparar utkast i den här webbläsaren…"
                  : "Utkast bevarat i den här webbläsaren. Tryck Spara pass när du är klar."
                  : sessions.some((s) => s.id === draft.id)
                  ? "Sparat i den här webbläsaren"
                  : "Fyll i och spara passet"}
              </p>
              <fieldset disabled={recovery.busy} className="contents">
              <label className="mt-5 block font-medium">
                Passets namn
                <input
                  required
                  maxLength={120}
                  className={inputClass}
                  value={draft.title}
                  onChange={(e) => change("title", e.target.value)}
                  placeholder="Till exempel: trygg slalomingång"
                />
              </label>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="font-medium">
                  Datum
                  <input
                    type="date"
                    required
                    className={inputClass}
                    value={draft.date}
                    onChange={(e) => change("date", e.target.value)}
                  />
                </label>
                <label className="font-medium">
                  Hund / ekipage
                  <input
                    maxLength={80}
                    className={inputClass}
                    value={draft.dog}
                    onChange={(e) => change("dog", e.target.value)}
                    placeholder="Valfritt"
                  />
                </label>
              </div>
              <label className="mt-4 block font-medium">
                Mål för passet
                <textarea
                  required
                  maxLength={2000}
                  rows={3}
                  className={inputClass}
                  value={draft.goal}
                  onChange={(e) => change("goal", e.target.value)}
                  placeholder="Vad ska ni öva och hur märker du att det fungerar?"
                />
              </label>
              <label className="mt-4 block font-medium">
                Bana
                <select
                  className={inputClass}
                  value={draft.course?.href ?? ""}
                  onChange={(e) =>
                    change(
                      "course",
                      courses.find((c) => c.href === e.target.value) ?? null
                    )
                  }
                >
                  <option value="">Ingen bana vald</option>
                  {draft.course &&
                    !courses.some((c) => c.href === draft.course?.href) && (
                      <option value={draft.course.href}>
                        {draft.course.name}
                      </option>
                    )}
                  {courses.map((c) => (
                    <option key={c.href} value={c.href}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              {draft.course && (
                <Link
                  target="_blank"
                  rel="noopener noreferrer"
                  to={draft.course.href}
                  className="mt-2 inline-block text-sm font-medium underline"
                >
                  Öppna banan
                </Link>
              )}
              <div className="mt-6 border-t border-ink/15 pt-5">
                <h3 className="font-medium text-lg">Efter passet</h3>
                <label className="mt-4 flex items-center gap-3 font-medium">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-forest"
                    checked={draft.completed}
                    onChange={(e) => change("completed", e.target.checked)}
                  />{" "}
                  Passet är genomfört
                </label>
                <label className="mt-4 block font-medium">
                  Vad fungerade? Vad behöver ändras?
                  <textarea
                    rows={3}
                    maxLength={3000}
                    className={inputClass}
                    value={draft.reflection}
                    onChange={(e) => change("reflection", e.target.value)}
                  />
                </label>
                <label className="mt-4 block font-medium">
                  Nästa steg
                  <textarea
                    rows={2}
                    maxLength={2000}
                    className={inputClass}
                    value={draft.nextStep}
                    onChange={(e) => change("nextStep", e.target.value)}
                  />
                </label>
                <label className="mt-4 block font-medium">
                  Länk till träningsfilm
                  <input
                    type="url"
                    maxLength={2000}
                    placeholder="https://… (valfritt)"
                    className={inputClass}
                    value={draft.videoUrl}
                    onChange={(e) => change("videoUrl", e.target.value)}
                  />
                </label>
              </div>
              <div className="mt-6 flex flex-wrap gap-3 print:hidden">
                <button
                  type="submit"
                  disabled={Boolean(storageError)}
                  className="am-button am-button-dark"
                >
                  <Check size={18} /> Spara pass
                </button>
                {dirty && <button type="button" className="font-medium underline" onClick={async () => {
                  if (window.confirm("Kassera utkastet och dess osparade ändringar? Ett redan sparat pass finns kvar.")) {
                    if (await recovery.controller.discard()) finishCourseHandoff();
                  }
                }}>Kassera utkast</button>}
                <button
                  type="button"
                  className={buttonClass}
                  onClick={async () => {
                    const valid = parseSession(draft);
                    if (!valid) {
                      toast.error("Fyll i namn, datum och mål först.");
                      return;
                    }
                    try {
                      await navigator.clipboard.writeText(sessionText(valid));
                      toast.success(
                        "Passet är kopierat. Klistra in hos din tränare."
                      );
                    } catch {
                      download(
                        sessionText(valid),
                        "traningspass.txt",
                        "text/plain"
                      );
                    }
                  }}
                >
                  <Copy size={18} /> Kopiera till tränaren
                </button>
              </div>
              {sessions.some((s) => s.id === draft.id) && (
                <button
                  type="button"
                  className="mt-5 text-sm underline print:hidden"
                  onClick={async () => {
                    if (!window.confirm("Ta bort det här träningspasset och dess utkast?")) return;
                    const removed = await recovery.controller.save((value, base) => {
                      if (!persist((current) => {
                        if (JSON.stringify(current.find((session) => session.id === value.id) ?? null) !== JSON.stringify(base)) throw new Error("Det sparade passet har ändrats. Ladda om innan du tar bort det.");
                        return current.filter((session) => session.id !== value.id);
                      })) throw new Error("Passet kunde inte tas bort. Utkastet finns kvar.");
                      return value;
                    });
                    if (removed) {
                      await recovery.controller.close();
                      finishCourseHandoff();
                      toast.success("Passet är borttaget.");
                    }
                  }}
                >
                  Ta bort passet
                </button>
              )}
              </fieldset>
            </form>
          ) : (
            <aside className="rounded-[14px] bg-forest p-7 text-paper">
              <h2 className="text-2xl font-medium">
                Träna. Anteckna. Bygg vidare.
              </h2>
              <ol className="mt-5 list-inside list-decimal space-y-3">
                <li>Välj ett tydligt mål och en bana.</li>
                <li>Anteckna efter passet, medan du minns.</li>
                <li>Låt nästa steg bli målet för nästa pass.</li>
              </ol>
              <p className="mt-5 text-sm text-paper/75">
                Du kan kopiera ett pass till din tränare och lägga in
                återkopplingen här. Inga uppgifter skickas automatiskt.
              </p>
            </aside>
          )}
        </div>
      </main>
      <div className="print:hidden">
        <SiteFooter />
      </div>
    </div>
  );
}
