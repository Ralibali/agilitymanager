// ── Titlar, beskrivningar och strukturerad data för tävlingssidor ──────────
// Delas av React-sidorna och byggets förrendering, så att HTML:en Google
// läser utan JavaScript alltid stämmer med sidan besökaren ser.
import { SITE_ORIGIN } from "./firstByteSeo";
import { competitionRegistrationSource, longDate, type UnifiedCompetition } from "./competitionData";
import { buildClubDirectory } from "./clubs";
import type { CountyInfo } from "./swedishCounties";

export interface PageSeo {
  title: string;
  description: string;
  canonicalPath: string;
}

// En länslista kan redan ha gått över till nästa säsong när rikslistan har båda åren.
function competitionYears(comps: UnifiedCompetition[], now: Date): string {
  const years = [...new Set(comps.map((c) => c.dateStart?.slice(0, 4))
    .filter((y): y is string => !!y && /^\d{4}$/.test(y)))].sort();
  if (!years.length) return String(now.getFullYear());
  if (years.length > 1 && years.every((y, i) => Number(y) === Number(years[0]) + i)) {
    return `${years[0]}–${years.at(-1)}`;
  }
  return years.join(", ");
}

export function calendarSeo(now = new Date(), comps: UnifiedCompetition[] = []): PageSeo {
  return {
    title: `Tävlingskalender agility & hoopers ${competitionYears(comps, now)} | AgilityManager`,
    description:
      "Alla kommande agility- och hooperstävlingar i Sverige: datum, klasser, domare, sista anmälningsdag och plats. Filtrera på sport och län.",
    canonicalPath: "/tavlingar",
  };
}

export function clubsSeo(): PageSeo {
  return {
    title: "Agilityklubbar i Sverige — klubbar som arrangerar tävlingar | AgilityManager",
    description:
      "Alla svenska agility- och hoopersklubbar med kommande tävlingar, sorterade per län. Se var klubben tävlar, nästa datum och hur många tävlingar som har öppen anmälan.",
    canonicalPath: "/klubbar",
  };
}

export function countySeo(county: CountyInfo, now = new Date(), comps: UnifiedCompetition[] = []): PageSeo {
  const label = `${county.name} län`;
  const sports = new Set(comps.map((c) => c.sport));
  const events = sports.size !== 1 ? "Agility och hoopers"
    : sports.has("agility") ? "Agilitytävlingar" : "Hooperstävlingar";
  return {
    title: `${events} i ${label} ${competitionYears(comps, now)} | AgilityManager`,
    description: `Kommande agility- och hooperstävlingar i ${label}: datum, arrangör, klasser, domare och sista anmälningsdag. Uppdateras automatiskt.`,
    canonicalPath: `/tavlingar/lan/${county.slug}`,
  };
}

/** Underlaget omfattar bara den aktuella arrangörens tävlingar. */
export function clubSeo(slug: string, comps: UnifiedCompetition[]): PageSeo & { heading: string } {
  const canonicalPath = `/tavlingar/klubb/${slug}`;
  const club = buildClubDirectory(comps)[0];
  if (!club) {
    return {
      title: "Klubben — kommande tävlingar | AgilityManager",
      heading: "Klubbens tävlingar",
      description: "Se klubbens tävlingar i kalendern eller sök efter en annan arrangör.",
      canonicalPath,
    };
  }

  const events = club.sports.length === 2 ? "agility- och hooperstävlingar"
    : club.sports[0] === "agility" ? "agilitytävlingar" : "hooperstävlingar";
  // Katalogen utelämnar tomma orter. Kontrollera även de enskilda starterna.
  const place = club.locations.length === 1 && comps.every((c) => c.location.trim())
    ? ` i ${club.locations[0]}` : "";
  return {
    title: `${club.name} – ${events}${place} | AgilityManager`,
    heading: `Tävlingar som ${club.name} arrangerar`,
    description: `Se datum för ${events}${place} som ${club.name} arrangerar. Välj en tävling för att se klasser och anmälningsuppgifter.`,
    canonicalPath,
  };
}

export function competitionSeo(comp: UnifiedCompetition): PageSeo & { jsonLd: Record<string, unknown> } {
  const source = competitionRegistrationSource(comp);
  const agility = comp.sport === "agility";
  const date = comp.dateStart ? comp.dateStart.slice(0, 10) : "";
  const title = (
    agility
      ? `${comp.name} – ${comp.club || "agilitytävling"}, ${comp.location} ${date}`
      : `${comp.name} – hoopers i ${comp.location} ${date}`
  ).trim();
  const description = `${agility ? "Agilitytävling" : "Hooperstävling"} i ${comp.location || "Sverige"}${
    comp.club ? ` arrangerad av ${comp.club}` : ""
  }${comp.dateStart ? ` den ${longDate(comp.dateStart)}` : ""}. ${
    agility ? "Klasser, domare, sista anmälningsdag och plats." : "Klasser, anmälningstider, pris och kontakt."
  }`;
  return {
    title: title.slice(0, 70),
    description: description.slice(0, 158),
    canonicalPath: comp.path,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "SportsEvent",
      name: comp.name,
      startDate: comp.dateStart ?? undefined,
      endDate: (agility ? comp.dateEnd : null) ?? comp.dateStart ?? undefined,
      eventStatus: source === "cancelled" ? "https://schema.org/EventCancelled"
        : source === "open" || source === "closed" || comp.statusCode === "GODKÄND"
          ? "https://schema.org/EventScheduled" : undefined,
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      sport: agility ? "Dog agility" : "Dog hoopers",
      location: {
        "@type": "Place",
        name: comp.location || "Sverige",
        address: { "@type": "PostalAddress", addressLocality: comp.location || "", addressCountry: "SE" },
      },
      organizer: comp.club ? { "@type": "Organization", name: comp.club } : undefined,
      url: `${SITE_ORIGIN}${comp.path}`,
    },
  };
}
