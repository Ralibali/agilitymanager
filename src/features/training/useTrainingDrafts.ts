import { useEffect, useState, useSyncExternalStore } from "react";
import { TrainingDraftController } from "./trainingDraftController";
import { createDraftRepository } from "./trainingDrafts";
import { type TrainingSession } from "./trainingPlans";

export function useTrainingDrafts(owner: string, initial: { session: TrainingSession; source: string } | null) {
  // The containing workspace is keyed by owner. Neither pending writes nor
  // editor state are retargeted to a different account during auth changes.
  const [controller] = useState(() => new TrainingDraftController(createDraftRepository(), owner));
  const [handoff] = useState(initial);
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  useEffect(() => {
    controller.initialize(handoff);
    const flush = () => { void controller.flush(); };
    const hidden = () => { if (document.visibilityState === "hidden") flush(); };
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (controller.hasUnprotectedChanges()) {
        flush();
        event.preventDefault();
        event.returnValue = "";
      }
    };
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", beforeUnload);
      flush();
    };
  }, [controller, handoff]);
  return { ...state, controller, unprotected: Boolean(state.editor?.dirty && controller.hasUnprotectedChanges()) };
}
