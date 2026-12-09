import type { Session } from "@/lib/data";

export type Mastery = {
  learned: boolean;
  practiced: boolean;
  tested: boolean;
};

export type ChapterRecord = {
  mastery: Mastery;
  firstCompletedAt: string | null;
  lastRevisedAt: string | null;
  revisionIntervalDays: number;
  notes: string;
  links: { id: string; title: string; url: string }[];
};

export type SessionActivities = {
  chapterId: string;
  checks: Record<string, boolean>;
  notes: string;
};

export type DailyRecord = {
  checks: Record<string, boolean>;
  customTasks: string[];
  sessionSnapshot: Session[];
  activities: Record<string, SessionActivities>;
};

export type WeeklyRecord = {
  weekNumber: number;
  targetIds: string[];
  completedIds: string[];
};

export type FocusStore = {
  daily: Record<string, DailyRecord>;
  weekly: Record<string, WeeklyRecord>;
  chapters: Record<string, ChapterRecord>;
};

export const ACTIVITY_ITEMS = [
  { id: "concepts", label: "Concepts and theory" },
  { id: "practice", label: "Question practice" },
  { id: "past-paper", label: "Past-paper questions" },
  { id: "test", label: "Chapter / topic test" },
  { id: "review", label: "Review mistakes and revise" },
] as const;

export const emptyStore = (): FocusStore => ({
  daily: {},
  weekly: {},
  chapters: {},
});

export function defaultChapterRecord(): ChapterRecord {
  return {
    mastery: {
      learned: false,
      practiced: false,
      tested: false,
    },
    firstCompletedAt: null,
    lastRevisedAt: null,
    revisionIntervalDays: 7,
    notes: "",
    links: [],
  };
}

export function defaultSessionActivities(
  chapterId = "",
): SessionActivities {
  return {
    chapterId,
    checks: {},
    notes: "",
  };
}

export function defaultDailyRecord(
  sessions: Session[] = [],
): DailyRecord {
  return {
    checks: {},
    customTasks: [],
    sessionSnapshot: sessions,
    activities: {},
  };
}

/**
 * Normalises data from older versions.
 * Existing daily checkboxes, custom tasks, weekly targets,
 * chapter mastery, notes and links are retained.
 */
export function normaliseStore(old: any): FocusStore {
  const next = emptyStore();

  if (!old || typeof old !== "object") {
    return next;
  }

  for (const [date, value] of Object.entries(old.daily ?? {})) {
    const record = value as any;

    next.daily[date] = {
      checks: record?.checks ?? {},
      customTasks: Array.isArray(record?.customTasks)
        ? record.customTasks
        : [],
      sessionSnapshot: Array.isArray(record?.sessionSnapshot)
        ? record.sessionSnapshot
        : [],
      activities: record?.activities ?? {},
    };
  }

  for (const [weekId, value] of Object.entries(old.weekly ?? {})) {
    const record = value as any;

    next.weekly[weekId] = {
      weekNumber: record?.weekNumber ?? 1,
      targetIds: Array.isArray(record?.targetIds)
        ? record.targetIds
        : [],
      completedIds: Array.isArray(record?.completedIds)
        ? record.completedIds
        : [],
    };
  }

  for (const [id, value] of Object.entries(old.chapters ?? {})) {
    const record = value as any;

    // Older v1 records stored a simple boolean for each chapter.
    if (typeof record === "boolean") {
      const chapter = defaultChapterRecord();

      if (record) {
        chapter.mastery = {
          learned: true,
          practiced: true,
          tested: true,
        };
        chapter.firstCompletedAt = new Date().toISOString();
        chapter.lastRevisedAt = new Date().toISOString();
      }

      next.chapters[id] = chapter;
      continue;
    }

    const defaults = defaultChapterRecord();

    next.chapters[id] = {
      ...defaults,
      ...record,
      mastery: {
        ...defaults.mastery,
        ...(record?.mastery ?? {}),
      },
      links: Array.isArray(record?.links) ? record.links : [],
    };
  }

  // Migrate the original v1 structure if it is present.
  if (old.customTasks || old.daily) {
    for (const [date, checks] of Object.entries(old.daily ?? {})) {
      const existing = next.daily[date] ?? defaultDailyRecord();

      // Old v1 daily values were directly the checkbox map.
      if (
        checks &&
        typeof checks === "object" &&
        !("checks" in (checks as object))
      ) {
        existing.checks = checks as Record<string, boolean>;
      }

      const oldTasks = (old.customTasks ?? {})[date];

      if (Array.isArray(oldTasks)) {
        existing.customTasks = oldTasks;
      }

      next.daily[date] = existing;
    }

    for (const [date, tasks] of Object.entries(old.customTasks ?? {})) {
      const existing = next.daily[date] ?? defaultDailyRecord();

      existing.customTasks = Array.isArray(tasks)
        ? (tasks as string[])
        : [];

      next.daily[date] = existing;
    }
  }

  // Convert older weekly records stored as week-1, week-2, etc.
  for (const [weekKey, checks] of Object.entries(old.weekly ?? {})) {
    if (!weekKey.startsWith("week-")) continue;

    const number = Number(weekKey.replace("week-", ""));

    if (!Number.isFinite(number)) continue;

    const monday = new Date("2026-12-07T12:00:00");
    monday.setDate(monday.getDate() + (number - 1) * 7);

    const mondayKey = [
      monday.getFullYear(),
      String(monday.getMonth() + 1).padStart(2, "0"),
      String(monday.getDate()).padStart(2, "0"),
    ].join("-");

    const values = checks as Record<string, boolean>;

    next.weekly[mondayKey] = {
      weekNumber: number,
      targetIds: Object.keys(values ?? {}),
      completedIds: Object.entries(values ?? {})
        .filter(([, done]) => done)
        .map(([id]) => id),
    };
  }

  return next;
}

// Keep the old function name available for the original v1 migration.
export function migrateOldStore(old: any): FocusStore {
  return normaliseStore(old);
}