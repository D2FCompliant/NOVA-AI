import { create } from "zustand";
import { persist } from "zustand/middleware";
import { z } from "zod";
import { installIonosCatalog } from "../scenarios/ionos-catalog";
import { defaults } from "../scenarios/defaults";
import { simulationSchema, snapshotSchema, type Simulation, type Snapshot } from "../schemas/simulation";

const saved = z.object({
  data: simulationSchema, scenarios: z.array(snapshotSchema),
  language: z.enum(["fr", "en"]), theme: z.enum(["dark", "light"]), name: z.string(), activeId: z.string().optional(),
});

type State = z.infer<typeof saved> & {
  update: (apply: (next: Simulation) => void) => void;
  load: (snapshot: Snapshot) => void;
  rename: (name: string) => void;
  save: (snapshot: Snapshot) => void;
  remove: (id: string) => void;
  setLanguage: (language: State["language"]) => void;
  setTheme: (theme: State["theme"]) => void;
};

export const useSimulator = create<State>()(persist((set) => ({
  data: defaults(), scenarios: [], language: "fr", theme: "dark", name: "",
  update: apply => set(state => {
    const next = structuredClone(state.data);
    apply(next);
    const result = simulationSchema.safeParse(next);
    return result.success ? { data: result.data } : state;
  }),
  load: snapshot => set({ data: structuredClone(snapshot.data), name: snapshot.name, activeId: snapshot.id }),
  rename: name => set({ name }),
  save: snapshot => set(state => ({
    scenarios: [...state.scenarios.filter(item => item.id !== snapshot.id), structuredClone(snapshot)],
  })),
  remove: id => set(state => ({ scenarios: state.scenarios.filter(item => item.id !== id), activeId: state.activeId === id ? undefined : state.activeId })),
  setLanguage: language => set({ language }),
  setTheme: theme => set({ theme }),
}), {
  name: "nova-simulator-v1",
  skipHydration: true,
  version: 1,
  migrate: (persisted, version) => {
    const result = saved.safeParse(persisted);
    if (!result.success) return persisted as State;
    if (version === 0) installIonosCatalog(result.data.data);
    return result.data as State;
  },
  merge: (persisted, current) => {
    const result = saved.safeParse(persisted);
    return result.success ? { ...current, ...result.data } : current;
  },
}));
