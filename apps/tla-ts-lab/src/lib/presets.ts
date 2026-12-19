export type PresetScenario = {
  id: string
  title: string
  description: string
  fileName: string
  buggy: string
  fixed: string
  invariantLabel: string
}

export const PRESETS: PresetScenario[] = [
  {
    id: "counter",
    title: "Race-prone counter",
    description:
      "Unbounded increments violate a safety bound; guarding increment restores the invariant.",
    fileName: "counter.ts",
    invariantLabel: "small",
    buggy: `let count = 0;

export const increment = () => {
  count += 1;
};

export const small = () => count < 3;
`,
    fixed: `let count = 0;

export const increment = () => {
  if (count >= 2) return;
  count += 1;
};

export const small = () => count < 3;
`,
  },
  {
    id: "bank",
    title: "Bank transfer",
    description: "Transfers without balance checks can overdraw accounts.",
    fileName: "bank.ts",
    invariantLabel: "noOverdraft",
    buggy: `let balances = { alice: 2, bob: 2 };

export const transfer = (from: "alice" | "bob", to: "alice" | "bob", amount: 1 | 2) => {
  balances[from] -= amount;
  balances[to] += amount;
};

export const noOverdraft = () => balances.alice >= 0 && balances.bob >= 0;
`,
    fixed: `let balances = { alice: 2, bob: 2 };

export const transfer = (from: "alice" | "bob", to: "alice" | "bob", amount: 1 | 2) => {
  if (from === to) return;
  if (balances[from] < amount) return;
  balances[from] -= amount;
  balances[to] += amount;
};

export const noOverdraft = () => balances.alice >= 0 && balances.bob >= 0;
`,
  },
  {
    id: "mutex",
    title: "Mutex / lock",
    description: "A lock counter can exceed one holder when acquire is unconditional.",
    fileName: "mutex.ts",
    invariantLabel: "atMostOne",
    buggy: `let holders: 0 | 1 | 2 = 0;

export const acquire = () => {
  holders = (holders + 1) as 0 | 1 | 2;
};

export const release = () => {
  holders = (holders - 1) as 0 | 1 | 2;
};

export const atMostOne = () => holders <= 1;
`,
    fixed: `let holders: 0 | 1 | 2 = 0;

export const acquire = () => {
  if (holders === 1) return;
  holders = 1;
};

export const release = () => {
  if (holders === 0) return;
  holders = 0;
};

export const atMostOne = () => holders <= 1;
`,
  },
  {
    id: "queue",
    title: "Bounded queue",
    description: "Dequeuing below zero breaks a bounded-length invariant.",
    fileName: "queue.ts",
    invariantLabel: "bounded",
    buggy: `let len: 0 | 1 | 2 = 0;

export const enqueue = () => {
  len += 1;
};

export const dequeue = () => {
  len -= 1;
};

export const bounded = () => len >= 0 && len <= 2;
`,
    fixed: `let len: 0 | 1 | 2 = 0;

export const enqueue = () => {
  if (len === 2) return;
  len = (len + 1) as 0 | 1 | 2;
};

export const dequeue = () => {
  if (len === 0) return;
  len = (len - 1) as 0 | 1 | 2;
};

export const bounded = () => len >= 0 && len <= 2;
`,
  },
  {
    id: "session",
    title: "Auth session",
    description: "Reading private resources while logged out sets a forbidden flag.",
    fileName: "session.ts",
    invariantLabel: "noIllegalPrivate",
    buggy: `let session: "logged_out" | "logged_in" = "logged_out";
let accessingPrivateWhileLoggedOut: 0 | 1 = 0;

export const login = () => {
  session = "logged_in";
};

export const logout = () => {
  session = "logged_out";
};

export const readPrivate = () => {
  if (session === "logged_out") accessingPrivateWhileLoggedOut = 1;
};

export const noIllegalPrivate = () => accessingPrivateWhileLoggedOut === 0;
`,
    fixed: `let session: "logged_out" | "logged_in" = "logged_out";
let accessingPrivateWhileLoggedOut: 0 | 1 = 0;

export const login = () => {
  session = "logged_in";
};

export const logout = () => {
  session = "logged_out";
};

export const readPrivate = () => {
  if (session === "logged_out") return;
  accessingPrivateWhileLoggedOut = 0;
};

export const noIllegalPrivate = () => accessingPrivateWhileLoggedOut === 0;
`,
  },
]

export function getPreset(id: string): PresetScenario | undefined {
  return PRESETS.find((p) => p.id === id)
}