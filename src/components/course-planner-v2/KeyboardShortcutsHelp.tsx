/**
 * Banplaneraren v2 — kortkommandon.
 *
 * VIKTIGT: Endast kortkommandon som FAKTISKT är wired upp i PlannerPage:s
 * keydown-lyssnare får listas här. Att visa kortkommandon som inte fungerar
 * = ljuga för användaren.
 */
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Keyboard } from "lucide-react";

type Shortcut = { keys: string[]; label: string };
type Section = { title: string; items: Shortcut[] };

const SECTIONS: Section[] = [
  {
    title: "Allmänt",
    items: [
      { keys: ["Ctrl", "K"], label: "Öppna kommandopalett" },
      { keys: ["Ctrl", "S"], label: "Spara bana" },
      { keys: ["Ctrl", "O"], label: "Öppna sparad bana" },
      { keys: ["?"], label: "Visa denna hjälp" },
      { keys: ["Esc"], label: "Avsluta läge / avmarkera / avsluta uppspelning" },
    ],
  },
  {
    title: "Redigering",
    items: [
      { keys: ["Ctrl", "Z"], label: "Ångra" },
      { keys: ["Ctrl", "Shift", "Z"], label: "Gör om" },
      { keys: ["Ctrl", "Y"], label: "Gör om" },
      { keys: ["Ctrl", "D"], label: "Duplicera markerade hinder" },
      { keys: ["Delete"], label: "Ta bort markerade hinder" },
      { keys: ["Backspace"], label: "Ta bort markerade hinder" },
      { keys: ["R"], label: "Rotera 45° medurs (grupp: kring gruppens mitt)" },
      { keys: ["Shift", "R"], label: "Rotera 45° moturs" },
      { keys: ["L"], label: "Lås / lås upp markerade hinder" },
      { keys: ["←", "↑", "→", "↓"], label: "Flytta markerade hinder 0,25 m" },
      { keys: ["Shift", "Pil"], label: "Flytta markerade hinder 1 m" },
    ],
  },
  {
    title: "Markera & urklipp",
    items: [
      { keys: ["Shift", "Klick"], label: "Lägg till / ta bort hinder i markeringen" },
      { keys: ["Shift", "Dra"], label: "Markera med ruta" },
      { keys: ["Ctrl", "A"], label: "Markera alla hinder" },
      { keys: ["Ctrl", "C"], label: "Kopiera markerade hinder" },
      { keys: ["Ctrl", "X"], label: "Klipp ut markerade hinder" },
      { keys: ["Ctrl", "V"], label: "Klistra in (även i en annan bana)" },
    ],
  },
  {
    title: "Banbyggarverktyg",
    items: [
      { keys: ["G"], label: "Generera en tävlings- eller träningsbana" },
      { keys: ["Shift", "G"], label: "Generera övningar — lätt, medel och svår" },
      { keys: ["N"], label: "Numrera — klicka hindren i ordning (i en övning: bygg övningen)" },
      { keys: ["M"], label: "Måttband — dra mellan två punkter" },
      { keys: ["D"], label: "Visa / dölj avstånd mellan hinder" },
      { keys: ["Shift", "Dra handtag"], label: "Rotera fritt i hela grader" },
      { keys: ["Alt", "Dra"], label: "Flytta utan stödlinjer och snäpp" },
    ],
  },
  {
    title: "Förarplan",
    items: [
      { keys: ["P"], label: "Rita förarlinje (tryck igen för att avsluta)" },
      { keys: ["Delete"], label: "Ta bort vald markering" },
      { keys: ["Dubbelklick"], label: "Redigera en anteckning" },
    ],
  },
  {
    title: "Visa",
    items: [
      { keys: ["Space"], label: "Spela upp / pausa hundens väg" },
      { keys: ["3"], label: "Öppna 3D-vy" },
      { keys: ["+"], label: "Zooma in" },
      { keys: ["-"], label: "Zooma ut" },
      { keys: ["0"], label: "Återställ zoom till 100 %" },
    ],
  },
];

function KeyPill({ label }: { label: string }) {
  return (
    <kbd
      className={[
        "inline-flex items-center justify-center min-w-[28px] h-7 px-2 rounded-md",
        "bg-muted border border-border text-xs font-mono font-semibold shadow-sm",
      ].join(" ")}
    >
      {label}
    </kbd>
  );
}

export function KeyboardShortcutsHelp({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-2xl max-h-[85vh] overflow-y-auto"
        onEscapeKeyDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onOpenChange(false);
        }}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Keyboard className="h-5 w-5" />
            Kortkommandon
          </DialogTitle>
          <DialogDescription>
            Snabbare banbyggnad med tangentbordet. Tryck <KeyPill label="?" /> när som helst för att öppna hjälpen.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-6 md:grid-cols-2">
          {SECTIONS.map((section) => (
            <div key={section.title}>
              <h3 className="text-sm font-bold text-primary mb-2 uppercase tracking-wide">
                {section.title}
              </h3>
              <ul className="space-y-2">
                {section.items.map((item, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-foreground">{item.label}</span>
                    <span className="flex items-center gap-1 flex-shrink-0">
                      {item.keys.map((k, j) => (
                        <span key={j} className="flex items-center gap-1">
                          <KeyPill label={k} />
                          {j < item.keys.length - 1 && <span className="text-muted-foreground">+</span>}
                        </span>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-4 border-t pt-3">
          💡 Tips: Kombinera <KeyPill label="Ctrl" /> + <KeyPill label="K" /> för att snabbsöka alla kommandon utan att lyfta händerna från tangentbordet.
        </p>
      </DialogContent>
    </Dialog>
  );
}
