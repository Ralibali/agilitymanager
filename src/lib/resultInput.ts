export type ResultNumberField = "faults" | "timeSec" | "placement" | "starters";

export type ResultNumberInput = Record<ResultNumberField, string> & { disqualified: boolean };
export type ResultInputError = { field: ResultNumberField; message: string };

type ParsedNumbers = Record<ResultNumberField, number | null>;

const FIELDS = [
  { field: "faults", label: "Fel", min: 0, max: 100, integer: false },
  { field: "timeSec", label: "Tid", min: 0.01, max: 1000, integer: false },
  { field: "placement", label: "Placering", min: 1, max: 1000, integer: true },
  { field: "starters", label: "Antal startande", min: 1, max: 1000, integer: true },
] as const;

/** Preserve empty values, but never silently turn a mistyped result into null. */
export function parseResultNumbers(input: ResultNumberInput):
  | { values: ParsedNumbers; error?: never }
  | { error: ResultInputError; values?: never } {
  const values: ParsedNumbers = { faults: null, timeSec: null, placement: null, starters: null };

  for (const { field, label, min, max, integer } of FIELDS) {
    if (input.disqualified && (field === "faults" || field === "placement")) continue;
    const raw = input[field].trim();
    if (!raw) continue;
    const value = Number(raw.replace(",", "."));
    const validFormat = integer ? /^\d+$/.test(raw) : /^\d+(?:[.,]\d{1,2})?$/.test(raw);
    if (!validFormat || !Number.isFinite(value) || value < min || value > max) {
      return {
        error: {
          field,
          message: integer
            ? `${label}: ange ett heltal mellan ${min} och ${max}, eller lämna fältet tomt.`
            : `${label}: ange ${String(min).replace(".", ",")}–${max}${field === "timeSec" ? " sekunder" : " poäng"} med högst två decimaler, eller lämna fältet tomt.`,
        },
      };
    }
    values[field] = value;
  }

  if (values.placement !== null && values.starters !== null && values.placement > values.starters) {
    return { error: { field: "placement", message: "Placeringen kan inte vara högre än antalet startande." } };
  }
  return { values };
}
