import { clubPlanningEnabled } from "@/features/club-planning/config";
import { downloadAccountData } from '@/lib/accountExport';
import { useState } from "react";
import { Link } from "react-router";
import {
  ArrowRight, CalendarDays, LayoutGrid, LogIn, LogOut, NotebookPen,
  ShieldCheck, Trophy, Users,
} from "lucide-react";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { AccountOverview } from "@/components/AccountOverview";
import { Seo } from "@/components/Seo";
import { AuthDialog } from "@/components/AuthDialog";
import { PlannerProfileDialog } from "@/features/planner-social/PlannerProfileDialog";
import { plannerApi, usePlannerProfile } from "@/lib/plannerProfile";
import { useAuth } from "@/hooks/useAuth";
import "@/styles/account-experience.css";

/**
 * "Mitt AgilityManager" — en enda ingång till konto, banprofil och de
 * personliga ytorna. Sidan samlar det som redan finns i appen; den skapar
 * inget nytt inloggningssystem och ingen ny datamodell.
 */

const SHORTCUTS = [
  { to: "/banplanerare", icon: LayoutGrid, title: "Banplaneraren", text: "Rita en ny bana — fungerar utan konto." },
  { to: "/banor", icon: NotebookPen, title: "Banbibliotek", text: "Färdiga agility- och hoopersbanor att utgå från." },
  { to: "/delade-banor", icon: Users, title: "Delade banor", text: "Banor du och andra har delat med länk." },
  { to: "/tavlingar/favoriter", icon: CalendarDays, title: "Favorittävlingar", text: "Tävlingarna du sparat i kalendern." },
  { to: "/resultat", icon: Trophy, title: "Resultat & meriter", text: "Dina lopp, felfria, placeringar och meriter." },
  { to: "/traning", icon: NotebookPen, title: "Träning", text: "Träningsplaner, pass och historik." },
  ...(clubPlanningEnabled ? [{ to: "/klubbplanering", icon: CalendarDays, title: "Klubbplanering", text: "Boka klubbens hallar och ytor för träning." }] : []),
  { to: "/instruktor", icon: Users, title: "Instruktör", text: "Grupper, elever, uppgifter och feedback." },
  { to: "/elev", icon: NotebookPen, title: "Mina uppgifter", text: "Träningsuppgifter och återkoppling från din instruktör." },
];

type Feedback = { text: string; error?: boolean } | null;

function ActionFeedback({ message }: { message: Feedback }) {
  return message ? <p role={message.error ? "alert" : "status"} className={`mt-4 text-sm ${message.error ? "text-red-700" : "text-forest"}`}>{message.text}</p> : null;
}

export default function AccountPage() {
  const { user, loading, signOut } = useAuth();
  const { profile, signOut: forgetProfile } = usePlannerProfile();
  const [exporting, setExporting] = useState(false);
  const [accountMessage, setAccountMessage] = useState<Feedback>(null);
  const [profileMessage, setProfileMessage] = useState<Feedback>(null);
  const [signingOut, setSigningOut] = useState(false);
  const exportData = async () => {
    setAccountMessage(null);
    setExporting(true);
    try { const result = await downloadAccountData(); setAccountMessage({ text: result.unavailable.length ? 'Exporten är hämtad. Vissa uppgifter behöver begäras via verksamheten.' : 'Exporten är hämtad.' }); }
    catch (error) { setAccountMessage({ error: true, text: error instanceof Error ? error.message : 'Exporten misslyckades.' }); }
    finally { setExporting(false); }
  };
  const logOut = async () => {
    setAccountMessage(null);
    setSigningOut(true);
    try { await signOut(); setAccountMessage({ text: "Du har loggat ut. Dina lokala uppgifter finns kvar i webbläsaren." }); }
    catch { setAccountMessage({ error: true, text: "Kunde inte logga ut. Försök igen." }); }
    finally { setSigningOut(false); }
  };
  const [profileBusy, setProfileBusy] = useState(false);
  const profileData = async (remove: boolean) => {
    if (remove && !window.confirm('Radera banprofilen och dess banor, kommentarer och betyg? Detta kan inte ångras.')) return;
    setProfileMessage(null);
    setProfileBusy(true);
    try {
      if (remove) { await plannerApi('delete-profile'); forgetProfile(); setProfileMessage({ text: 'Banprofilen har raderats.' }); }
      else {
        const data = await plannerApi('export-profile');
        const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
        const link = document.createElement('a'); link.href = url; link.download = 'min-banprofil.json'; link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        setProfileMessage({ text: "Banprofilen är hämtad." });
      }
    } catch (error) { setProfileMessage({ error: true, text: error instanceof Error ? error.message : 'Åtgärden misslyckades.' }); }
    finally { setProfileBusy(false); }
  };
  const [authOpen, setAuthOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  return (
    <div className="am-personal min-h-screen bg-paper text-ink">
      <Seo
        title="Mitt AgilityManager — konto, banprofil och sparade saker"
        description="Din ingång till AgilityManager: konto, banprofil, sparade banor, favorittävlingar och träning."
        noIndex
      />
      <SiteNav />
      <main>
      <AccountOverview name={profile?.name} />

      <section className="am-shortcut-section">
        <h2 className="am-card-title">Dina verktyg</h2>
        <div className="am-shortcut-grid">
          {SHORTCUTS.map((s) => (
            <Link
              key={s.to}
              to={s.to}
              className="am-shortcut"
            >
              <s.icon size={18} strokeWidth={1.5} aria-hidden />
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="am-account-settings" aria-label="Konto och banprofil">
        {/* Banprofil */}
        <div className="am-overview-card am-card-white" aria-busy={profileBusy}>
          <h2 className="am-card-title">Din banprofil</h2>
          <p className="am-settings-description">
            Namn och e-post räcker för att spara banor på en profil, dela dem och få
            kommentarer. Inget lösenord behövs. E-posten visas aldrig för andra och
            används inte till utskick.
          </p>
          <p className="am-account-state">
            {profile ? `Inloggad som ${profile.name}` : "Ingen banprofil i den här webbläsaren."}
          </p>
          <div className="am-settings-actions">
            <button
              onClick={() => setProfileOpen(true)}
              disabled={profileBusy}
              className="am-button am-button-secondary"
            >
              {profile ? "Ändra profil" : "Skapa banprofil"} <ArrowRight className="h-4 w-4" />
            </button>
            {profile ? (
              <button
                disabled={profileBusy}
                onClick={() => { forgetProfile(); setProfileMessage({ text: "Profilen har glömts på den här enheten. Den har inte raderats." }); }}
                className="am-button am-button-secondary"
              >
                <LogOut className="h-4 w-4" /> Glöm profilen här
              </button>
            ) : null}
            {profile ? <button type="button" disabled={profileBusy} onClick={() => profileData(false)} className="am-button am-button-secondary">Hämta banprofil (JSON)</button> : null}
            {profile ? <button type="button" disabled={profileBusy} onClick={() => profileData(true)} className="am-button am-button-danger">Radera banprofil</button> : null}
          </div>
          <ActionFeedback message={profileMessage} />
        </div>

        {/* Konto / molnsynk */}
        <div className="am-overview-card am-card-white" aria-busy={loading || signingOut || exporting}>
          <h2 className="am-card-title">Ditt konto</h2>
          <p className="am-settings-description">
            Logga in med e-post och lösenord för att synka hundprofilerna i
            tävlingskalendern mellan dina enheter. Träningspass, resultat och
            favorittävlingar sparas lokalt i webbläsaren.
          </p>
          <p className="am-account-state">
            {loading ? "Kontrollerar…" : user ? `Inloggad som ${user.email}` : "Inte inloggad."}
          </p>
          <div className="am-settings-actions">
            {user ? (
              <button
                onClick={() => void logOut()}
                disabled={signingOut || exporting}
                className="am-button am-button-secondary"
              >
                <LogOut className="h-4 w-4" /> {signingOut ? "Loggar ut…" : "Logga ut"}
              </button>
            ) : null}
            {user ? <button type="button" disabled={exporting || signingOut} onClick={exportData} className="am-button am-button-secondary">{exporting ? 'Hämtar…' : 'Hämta mina personuppgifter (JSON)'}</button> : null}
            {!user && !loading ? (
              <button
                onClick={() => setAuthOpen(true)}
                className="am-button am-button-primary"
              >
                <LogIn className="h-4 w-4" /> Logga in eller skapa konto
              </button>
            ) : null}
          </div>
          <ActionFeedback message={accountMessage} />
          <p className="am-storage-note">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-forest" />
            Banan du ritar just nu sparas alltid lokalt i din webbläsare, med eller utan konto.
          </p>
        </div>
      </section>


      </main>

      <AuthDialog
        open={authOpen}
        onOpenChange={setAuthOpen}
      />
      <PlannerProfileDialog
        open={profileOpen}
        onOpenChange={setProfileOpen}
        reason="Namn och e-post räcker för att spara och dela banor."
      />
      <SiteFooter />
    </div>
  );
}
