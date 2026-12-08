import { createSeedState, DEFAULT_SYSTEM_SETTINGS } from "../../data/mockData";

const STORAGE_KEY = "cloudstay.mock-db.v1";
let memoryState = null;

function storageAvailable() {
  try {
    return typeof localStorage !== "undefined";
  } catch {
    return false;
  }
}

function migrateSavedState(parsed) {
  const seed = createSeedState();
  const baseUsers = Array.isArray(parsed.users) ? parsed.users : [];
  const normalizedUsers = baseUsers.map((account) => ({
    ...account,
    role: account?.role === "user" ? "customer" : account?.role || "customer",
    status: account?.status || "active",
    preferredLanguage: account?.preferredLanguage || "vi",
  }));

  if (parsed.seedRevision === 3) {
    return {
      ...parsed,
      users: normalizedUsers,
      payments: Array.isArray(parsed.payments) ? parsed.payments : [],
      media: Array.isArray(parsed.media) ? parsed.media : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      settings: Array.isArray(parsed.settings)
        ? parsed.settings
        : structuredClone(DEFAULT_SYSTEM_SETTINGS),
      supportTickets: Array.isArray(parsed.supportTickets)
        ? parsed.supportTickets
        : structuredClone(seed.supportTickets),
      faqs: Array.isArray(parsed.faqs) ? parsed.faqs : structuredClone(seed.faqs),
      websiteContents: Array.isArray(parsed.websiteContents)
        ? parsed.websiteContents
        : structuredClone(seed.websiteContents),
    };
  }

  // Upgrade pre-Phase-2/3 localStorage snapshots without wiping user rooms or bookings.
  const existingEmails = new Set(
    normalizedUsers.map((account) => String(account?.email || "").toLowerCase()),
  );
  for (const seedUser of seed.users) {
    if (!existingEmails.has(seedUser.email.toLowerCase())) {
      normalizedUsers.push(structuredClone(seedUser));
    }
  }

  const existingSettingKeys = new Set(
    Array.isArray(parsed.settings) ? parsed.settings.map((item) => item?.key) : [],
  );
  const mergedSettings = Array.isArray(parsed.settings)
    ? [...parsed.settings]
    : [];
  for (const item of DEFAULT_SYSTEM_SETTINGS) {
    if (!existingSettingKeys.has(item.key)) {
      mergedSettings.push(structuredClone(item));
    }
  }

  return {
    ...parsed,
    seedRevision: 3,
    users: normalizedUsers,
    payments: Array.isArray(parsed.payments) ? parsed.payments : [],
    media: Array.isArray(parsed.media) ? parsed.media : [],
    auditLogs:
      Array.isArray(parsed.auditLogs) && parsed.auditLogs.length > 0
        ? parsed.auditLogs
        : structuredClone(seed.auditLogs),
    settings: mergedSettings,
    supportTickets:
      Array.isArray(parsed.supportTickets) && parsed.supportTickets.length > 0
        ? parsed.supportTickets
        : structuredClone(seed.supportTickets),
    faqs:
      Array.isArray(parsed.faqs) && parsed.faqs.length > 0
        ? parsed.faqs
        : structuredClone(seed.faqs),
    websiteContents:
      Array.isArray(parsed.websiteContents) && parsed.websiteContents.length > 0
        ? parsed.websiteContents
        : structuredClone(seed.websiteContents),
  };
}

export function readMockState() {
  if (storageAvailable()) {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.version === 2 && Array.isArray(parsed.rooms)) {
          return writeMockState(migrateSavedState(parsed));
        }
      }
    } catch {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Fall through to the in-memory state when browser storage is blocked.
      }
    }
  }

  if (!memoryState) memoryState = createSeedState();
  memoryState.payments ??= [];
  memoryState.media ??= [];
  memoryState.auditLogs ??= [];
  memoryState.settings ??= structuredClone(DEFAULT_SYSTEM_SETTINGS);
  memoryState.supportTickets ??= structuredClone(createSeedState().supportTickets);
  memoryState.faqs ??= structuredClone(createSeedState().faqs);
  memoryState.websiteContents ??= structuredClone(createSeedState().websiteContents);
  writeMockState(memoryState);
  return structuredClone(memoryState);
}

export function writeMockState(nextState) {
  memoryState = structuredClone(nextState);
  if (storageAvailable()) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // Quota/security errors must not break the in-memory demo.
    }
  }
  return structuredClone(nextState);
}

export function updateMockState(updater) {
  const current = readMockState();
  const next = updater(current) ?? current;
  return writeMockState(next);
}

export function resetMockState() {
  memoryState = createSeedState();
  if (storageAvailable()) {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // The following write still updates the in-memory state.
    }
  }
  return writeMockState(memoryState);
}
