export function DogProfileStorageNotice({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
      <p className="font-medium">Hundprofilen kunde inte sparas.</p>
      <p className="mt-1">
        Dina ändringar finns kvar på den här sidan, men kan försvinna om du stänger eller laddar om den.
      </p>
      <button type="button" onClick={onRetry} className="mt-2 inline-flex min-h-11 items-center rounded-lg border border-amber-400 bg-white px-4 font-medium hover:bg-amber-100">
        Försök spara igen
      </button>
    </div>
  );
}
