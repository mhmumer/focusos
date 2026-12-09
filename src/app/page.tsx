"use client";

import {
  FormEvent,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  History,
  ListChecks,
  BookOpen,
  Cloud,
  LogOut,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  ChevronDown,
} from "lucide-react";

import {
  chapters,
  dayNames,
  timetable,
  weeklyTargets,
} from "@/lib/data";

import {
  ACTIVITY_ITEMS,
  defaultChapterRecord,
  defaultDailyRecord,
  defaultSessionActivities,
  emptyStore,
  normaliseStore,
  FocusStore,
} from "@/lib/store";

import type { Session } from "@/lib/data";
import { supabase } from "@/lib/supabase";
import type { User } from "@supabase/supabase-js";

type Tab = "today" | "week" | "chapters" | "history";

const STORAGE_KEY = "focus-os-v2";
const OLD_STORAGE_KEY = "focus-os-v1";
const START_DATE = "2026-12-09";

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function dateFromKey(key: string) {
  return new Date(`${key}T12:00:00`);
}

function mondayOf(date: Date) {
  const d = new Date(date);

  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  d.setHours(0, 0, 0, 0);

  return d;
}

function weekId(date: Date) {
  return dateKey(mondayOf(date));
}

function weekNumber(date: Date) {
  const firstMonday = mondayOf(dateFromKey(START_DATE));
  const currentMonday = mondayOf(date);

  return Math.max(
    1,
    Math.floor(
      (currentMonday.getTime() - firstMonday.getTime()) / 604800000,
    ) + 1,
  );
}

function prettyDate(date: Date) {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function isMastered(record: ReturnType<typeof defaultChapterRecord>) {
  return (
    record.mastery.learned &&
    record.mastery.practiced &&
    record.mastery.tested
  );
}

function dueDate(record: ReturnType<typeof defaultChapterRecord>) {
  if (!record.lastRevisedAt) return null;

  const d = new Date(record.lastRevisedAt);
  d.setDate(d.getDate() + record.revisionIntervalDays);

  return d;
}

function getChapter(id: string) {
  return chapters.find((chapter) => chapter.id === id);
}

function getNextChapter(subjects: string[], store: FocusStore) {
  return chapters.find((chapter) => {
    if (!subjects.includes(chapter.subject)) return false;

    const record =
      store.chapters[chapter.id] ?? defaultChapterRecord();

    return !isMastered(record);
  });
}

/**
 * Picks the default chapter for a timetable session.
 *
 * Weekly targets take priority. If no target exists,
 * the next unmastered chapter in that subject is selected.
 */
function getDefaultChapter(
  session: Session,
  targetIds: string[],
  store: FocusStore,
) {
  const sessionId = session.id;

  const targetChapters = targetIds
    .map((id) => getChapter(id))
    .filter((chapter) => !!chapter);

  if (sessionId.startsWith("cie-maths")) {
    const target = targetChapters.find((chapter) =>
      chapter.subject.startsWith("CIE Maths"),
    );

    return (
      target ??
      getNextChapter(["CIE Maths P3", "CIE Maths P4"], store)
    );
  }

  if (sessionId.startsWith("cie-physics")) {
    return (
      targetChapters.find(
        (chapter) => chapter.subject === "CIE Physics",
      ) ?? getNextChapter(["CIE Physics"], store)
    );
  }

  if (sessionId.startsWith("net-maths")) {
    const mathsTargets = targetChapters.filter(
      (chapter) => chapter.subject === "NET Maths",
    );

    const isSecond =
      sessionId.includes("-2") || sessionId === "net-mixed";

    return (
      mathsTargets[isSecond ? 1 : 0] ??
      getNextChapter(["NET Maths"], store)
    );
  }

  if (sessionId.startsWith("net-physics")) {
    const physicsTargets = targetChapters.filter(
      (chapter) => chapter.subject === "NET Physics",
    );

    const isSecond = sessionId.includes("-2");

    return (
      physicsTargets[isSecond ? 1 : 0] ??
      getNextChapter(["NET Physics"], store)
    );
  }

  if (sessionId === "sat-maths") {
    return getChapter("sat-maths");
  }

  if (sessionId === "sat-english" || sessionId === "reading") {
    return getChapter("sat-english");
  }

  if (sessionId.includes("python") || sessionId === "cs-python") {
    return getChapter("cs-python");
  }

  return undefined;
}

function getSessionActivities(
  sessionId: string,
  chapterId: string,
  activities: Record<string, ReturnType<typeof defaultSessionActivities>>,
) {
  return (
    activities[sessionId] ??
    defaultSessionActivities(chapterId)
  );
}

function getActivityLabels(session: Session) {
  if (session.id.includes("python") || session.id === "cs-python") {
    return [
      { id: "concepts", label: "Review the programming concept" },
      { id: "practice", label: "Write code independently" },
      { id: "past-paper", label: "Solve a programming problem" },
      { id: "test", label: "Build something small" },
      { id: "review", label: "Review and improve the code" },
    ];
  }

  if (
    session.id === "sat-english" ||
    session.id === "sat-maths"
  ) {
    return [
      { id: "concepts", label: "Review the concept / strategy" },
      { id: "practice", label: "Practice questions" },
      { id: "past-paper", label: "Timed SAT questions" },
      { id: "test", label: "Mini timed test" },
      { id: "review", label: "Review incorrect answers" },
    ];
  }

  if (session.id === "reading") {
    return [
      { id: "concepts", label: "Read the planned pages" },
      { id: "practice", label: "Write down new vocabulary" },
      { id: "past-paper", label: "Summarise the reading" },
      { id: "test", label: "Recall what you read" },
      { id: "review", label: "Review your notes" },
    ];
  }

  if (session.id === "youtube") {
    return [
      { id: "concepts", label: "Plan the video" },
      { id: "practice", label: "Record footage" },
      { id: "past-paper", label: "Edit the video" },
      { id: "test", label: "Review the final video" },
      { id: "review", label: "Publish or prepare to publish" },
    ];
  }

  if (session.id === "weekly-review") {
    return [
      { id: "concepts", label: "Review this week's progress" },
      { id: "practice", label: "Mark practice questions" },
      { id: "past-paper", label: "Review past-paper mistakes" },
      { id: "test", label: "Check weekly test results" },
      { id: "review", label: "Plan next week" },
    ];
  }

  return ACTIVITY_ITEMS;
}

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cloudLoaded, setCloudLoaded] = useState(false);

  const [authMode, setAuthMode] = useState<"signin" | "signup">(
    "signin",
  );

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMessage, setAuthMessage] = useState("");

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("Waiting for sign in");

  const [store, setStore] = useState<FocusStore>(emptyStore);

  const [selectedDate, setSelectedDate] = useState(
  () => new Date("2026-12-09T12:00:00"),
);

  const [tab, setTab] = useState<Tab>("today");
  const [newTask, setNewTask] = useState("");
  const [filter, setFilter] = useState("All");

  const [selectedChapterId, setSelectedChapterId] = useState(
    chapters[0]?.id ?? "",
  );

  const [linkTitle, setLinkTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");

  const [expandedSessions, setExpandedSessions] = useState<
    Record<string, boolean>
  >({});

  // Load local data and cloud data.
  useEffect(() => {
    try {
      const current = localStorage.getItem(STORAGE_KEY);
      const old = localStorage.getItem(OLD_STORAGE_KEY);

      if (current) {
        setStore(normaliseStore(JSON.parse(current)));
      } else if (old) {
        setStore(normaliseStore(JSON.parse(old)));
      }
    } catch {
      console.warn("Could not load local FOCUS OS backup.");
    }

    if (!supabase) {
      setAuthLoading(false);
      setSaveMessage("Supabase setup required");
      return;
    }

    const client = supabase;
    let active = true;

    const loadUserData = async (currentUser: User | null) => {
      if (!active) return;

      setUser(currentUser);

      if (!currentUser) {
        setCloudLoaded(false);
        setAuthLoading(false);
        return;
      }

      setAuthLoading(true);

      const { data, error } = await client
        .from("focus_os_data")
        .select("data")
        .eq("user_id", currentUser.id)
        .maybeSingle();

      if (!active) return;

      if (error) {
        setSaveMessage(`Cloud load failed: ${error.message}`);
        setCloudLoaded(false);
      } else if (data?.data) {
        const cloudStore = normaliseStore(data.data);

        setStore(cloudStore);
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify(cloudStore),
        );

        setCloudLoaded(true);
        setSaveMessage("Synced from cloud");
      } else {
        let localStore = emptyStore();

        try {
          const current = localStorage.getItem(STORAGE_KEY);
          const old = localStorage.getItem(OLD_STORAGE_KEY);

          if (current) {
            localStore = normaliseStore(JSON.parse(current));
          } else if (old) {
            localStore = normaliseStore(JSON.parse(old));
          }
        } catch {
          // Start with an empty store if local data is unreadable.
        }

        setStore(localStore);

        const { error: insertError } = await client
          .from("focus_os_data")
          .upsert({
            user_id: currentUser.id,
            data: localStore,
            updated_at: new Date().toISOString(),
          });

        if (insertError) {
          setSaveMessage(`Cloud save failed: ${insertError.message}`);
        } else {
          setSaveMessage("Existing progress moved to cloud");
        }

        setCloudLoaded(true);
      }

      setAuthLoading(false);
    };

    client.auth
      .getSession()
      .then(({ data }) =>
        loadUserData(data.session?.user ?? null),
      );

    const { data: listener } = client.auth.onAuthStateChange(
      (_event, session) => {
        setTimeout(() => {
          void loadUserData(session?.user ?? null);
        }, 0);
      },
    );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // Save to local storage and Supabase.
useEffect(() => {
  if (!user || !cloudLoaded || !supabase) return;

  // Keep a non-null reference for the async callback.
  const client = supabase;

  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));

  setSaving(true);

  const timer = setTimeout(async () => {
    const { error } = await client
      .from("focus_os_data")
      .upsert({
        user_id: user.id,
        data: store,
        updated_at: new Date().toISOString(),
      });

    setSaving(false);

    setSaveMessage(
      error
        ? `Cloud save failed: ${error.message}`
        : "All changes synced",
    );
  }, 650);

  return () => clearTimeout(timer);
}, [store, user, cloudLoaded]);

  // Current date and timetable.
  const key = dateKey(selectedDate);
  const dayName = dayNames[(selectedDate.getDay() + 6) % 7];
  const week = weekNumber(selectedDate);
  const thisWeekId = weekId(selectedDate);

  const scheduledSessions = timetable[dayName] ?? [];

  const dailyRecord =
    store.daily[key] ??
    defaultDailyRecord(scheduledSessions);

  const sessions =
    dailyRecord.sessionSnapshot.length > 0
      ? dailyRecord.sessionSnapshot
      : scheduledSessions;

  const dailyChecks = dailyRecord.checks;
  const customTasks = dailyRecord.customTasks;

  const targetIds = weeklyTargets[week] ?? [];

  const weeklyRecord = store.weekly[thisWeekId] ?? {
    weekNumber: week,
    targetIds,
    completedIds: [],
  };

  const weeklyChapters = weeklyRecord.targetIds
    .map((id) => getChapter(id))
    .filter((chapter) => !!chapter);

  const allSubjects = [
    "All",
    ...Array.from(new Set(chapters.map((chapter) => chapter.subject))),
  ];

  const filteredChapters =
    filter === "All"
      ? chapters
      : chapters.filter((chapter) => chapter.subject === filter);

  const selectedChapter =
    chapters.find((chapter) => chapter.id === selectedChapterId) ??
    chapters[0];

  const chapterRecord = selectedChapter
    ? store.chapters[selectedChapter.id] ?? defaultChapterRecord()
    : defaultChapterRecord();

  const masteredCount = chapters.filter((chapter) =>
    isMastered(
      store.chapters[chapter.id] ?? defaultChapterRecord(),
    ),
  ).length;

  const completedSessions = sessions.filter((session) => {
    const activity = dailyRecord.activities[session.id];

    return (
      !!activity &&
      getSessionProgress(session, activity.checks) === 100
    );
  }).length;

  const completedCustomTasks = customTasks.filter(
    (_, index) => dailyChecks[`custom-${index}`],
  ).length;

  const dailyTotal = sessions.length + customTasks.length;
  const dailyCompleted =
    completedSessions + completedCustomTasks;

  function getAssignedChapter(session: Session) {
    const saved = dailyRecord.activities[session.id];

    if (saved?.chapterId) {
      return getChapter(saved.chapterId);
    }

    return getDefaultChapter(session, targetIds, store);
  }

  function getSessionProgress(
    session: Session,
    checks: Record<string, boolean>,
  ) {
    const items = getActivityLabels(session);

    const completed = items.filter(
      (item) => checks[item.id],
    ).length;

    return items.length
      ? Math.round((completed / items.length) * 100)
      : 0;
  }

  function saveDaily(
    updater: (current: ReturnType<typeof defaultDailyRecord>) => ReturnType<typeof defaultDailyRecord>,
  ) {
    setStore((previous) => {
      const current =
        previous.daily[key] ??
        defaultDailyRecord(scheduledSessions);

      const snapshot =
        current.sessionSnapshot.length > 0
          ? current.sessionSnapshot
          : scheduledSessions;

      return {
        ...previous,
        daily: {
          ...previous.daily,
          [key]: updater({
            ...current,
            sessionSnapshot: snapshot,
          }),
        },
      };
    });
  }

  function updateSessionActivity(
    session: Session,
    patch: Partial<ReturnType<typeof defaultSessionActivities>>,
  ) {
    const currentActivity =
      dailyRecord.activities[session.id] ??
      defaultSessionActivities(
        getAssignedChapter(session)?.id ?? "",
      );

    saveDaily((current) => ({
      ...current,
      activities: {
        ...current.activities,
        [session.id]: {
          ...currentActivity,
          ...patch,
        },
      },
    }));
  }

  function updateActivityCheck(
    session: Session,
    activityId: string,
    checked: boolean,
  ) {
    const currentActivity =
      dailyRecord.activities[session.id] ??
      defaultSessionActivities(
        getAssignedChapter(session)?.id ?? "",
      );

    updateSessionActivity(session, {
      checks: {
        ...currentActivity.checks,
        [activityId]: checked,
      },
    });
  }

  function changeSessionChapter(
    session: Session,
    chapterId: string,
  ) {
    updateSessionActivity(session, {
      chapterId,
    });
  }

  function updateDailyCheck(id: string, checked: boolean) {
    saveDaily((current) => ({
      ...current,
      checks: {
        ...current.checks,
        [id]: checked,
      },
    }));
  }

  function addTask(e: FormEvent) {
    e.preventDefault();

    const value = newTask.trim();

    if (!value) return;

    saveDaily((current) => ({
      ...current,
      customTasks: [...current.customTasks, value],
    }));

    setNewTask("");
  }

  function removeTask(index: number) {
    saveDaily((current) => ({
      ...current,
      customTasks: current.customTasks.filter(
        (_, i) => i !== index,
      ),
    }));
  }

  function updateWeekly(chapterId: string, checked: boolean) {
    setStore((previous) => {
      const current = previous.weekly[thisWeekId] ?? {
        weekNumber: week,
        targetIds,
        completedIds: [],
      };

      const completedIds = checked
        ? Array.from(
            new Set([...current.completedIds, chapterId]),
          )
        : current.completedIds.filter(
            (id) => id !== chapterId,
          );

      return {
        ...previous,
        weekly: {
          ...previous.weekly,
          [thisWeekId]: {
            ...current,
            completedIds,
          },
        },
      };
    });
  }

  function updateChapter(
    id: string,
    patch: Partial<ReturnType<typeof defaultChapterRecord>>,
  ) {
    setStore((previous) => {
      const current =
        previous.chapters[id] ?? defaultChapterRecord();

      const updated = {
        ...current,
        ...patch,
      };

      const becameMastered =
        !isMastered(current) && isMastered(updated);

      if (becameMastered && !updated.firstCompletedAt) {
        updated.firstCompletedAt = new Date().toISOString();
      }

      if (becameMastered && !updated.lastRevisedAt) {
        updated.lastRevisedAt = new Date().toISOString();
      }

      return {
        ...previous,
        chapters: {
          ...previous.chapters,
          [id]: updated,
        },
      };
    });
  }

  function updateMastery(
    field: "learned" | "practiced" | "tested",
    checked: boolean,
  ) {
    if (!selectedChapter) return;

    updateChapter(selectedChapter.id, {
      mastery: {
        ...chapterRecord.mastery,
        [field]: checked,
      },
    });
  }

  function markRevised() {
    if (!selectedChapter) return;

    updateChapter(selectedChapter.id, {
      lastRevisedAt: new Date().toISOString(),
    });
  }

  function addLink(e: FormEvent) {
    e.preventDefault();

    if (
      !linkTitle.trim() ||
      !linkUrl.trim() ||
      !selectedChapter
    ) {
      return;
    }

    let parsed: URL;

    try {
      parsed = new URL(linkUrl.trim());
    } catch {
      setSaveMessage("Enter a valid link starting with https://");
      return;
    }

    if (!["http:", "https:"].includes(parsed.protocol)) {
      setSaveMessage("Only web links are supported");
      return;
    }

    const links = [
      ...chapterRecord.links,
      {
        id: crypto.randomUUID(),
        title: linkTitle.trim(),
        url: parsed.toString(),
      },
    ];

    updateChapter(selectedChapter.id, { links });

    setLinkTitle("");
    setLinkUrl("");
  }

  const dailyHistory = useMemo(
    () =>
      Object.entries(store.daily)
        .filter(([, record]) => {
          const hasChecks = Object.values(record.checks).some(
            Boolean,
          );

          const hasActivities = Object.values(
            record.activities ?? {},
          ).some(
            (activity) =>
              Object.values(activity.checks).some(Boolean) ||
              activity.notes.trim().length > 0,
          );

          return (
            hasChecks ||
            hasActivities ||
            record.customTasks.length > 0
          );
        })
        .sort(([a], [b]) => b.localeCompare(a)),
    [store.daily],
  );

  const weeklyHistory = useMemo(
    () =>
      Object.entries(store.weekly).sort(([a], [b]) =>
        b.localeCompare(a),
      ),
    [store.weekly],
  );

  const reminders = useMemo(
    () =>
      chapters
        .map((chapter) => ({
          chapter,
          record:
            store.chapters[chapter.id] ??
            defaultChapterRecord(),
        }))
        .filter(
          ({ record }) =>
            isMastered(record) && dueDate(record),
        )
        .sort(
          (a, b) =>
            (dueDate(a.record)?.getTime() ?? 0) -
            (dueDate(b.record)?.getTime() ?? 0),
        ),
    [store.chapters],
  );

  async function submitAuth(e: FormEvent) {
    e.preventDefault();

    if (!supabase) return;

    setAuthMessage("Working...");

    const result =
      authMode === "signup"
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({
            email,
            password,
          });

    if (result.error) {
      setAuthMessage(result.error.message);
    } else if (
      authMode === "signup" &&
      !result.data.session
    ) {
      setAuthMessage(
        "Account created. Check your email to confirm it, then sign in.",
      );
    } else {
      setAuthMessage("Signed in. Loading your study data...");
    }
  }
  useEffect(() => {
  setSelectedDate(new Date());
}, []);

  async function signOut() {
    if (!supabase) return;

    await supabase.auth.signOut();

    setStore(emptyStore());
    setSaveMessage("Signed out");
  }

  if (!supabase) {
    return (
      <main className="min-h-screen bg-[#0b0d11] px-5 py-12 text-[#edf0f5]">
        <div className="mx-auto max-w-xl rounded-2xl border border-white/10 bg-[#11151c] p-7">
          <p className="text-xs font-semibold uppercase tracking-[.24em] text-blue-400">
            FOCUS OS
          </p>

          <h1 className="mt-3 text-2xl font-semibold">
            Connect your cloud database
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-400">
            Add your Supabase project URL and anon key to{" "}
            <code>.env.local</code>, then restart the development
            server.
          </p>

          <pre className="mt-5 overflow-x-auto rounded-lg bg-black/40 p-4 text-xs text-slate-300">
            NEXT_PUBLIC_SUPABASE_URL=your-project-url{"\n"}
            NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
          </pre>

          <p className="mt-4 text-xs text-slate-500">
            Never put a service-role key in this file.
          </p>
        </div>
      </main>
    );
  }

  if (authLoading) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#0b0d11] text-sm text-slate-400">
        Loading FOCUS OS...
      </main>
    );
  }

  if (!user) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#0b0d11] px-4 text-[#edf0f5]">
        <form
          onSubmit={submitAuth}
          className="w-full max-w-md rounded-2xl border border-white/10 bg-[#11151c] p-7"
        >
          <p className="text-xs font-semibold uppercase tracking-[.24em] text-blue-400">
            FOCUS OS
          </p>

          <h1 className="mt-3 text-2xl font-semibold">
            Your private study space
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Sign in to sync your chapters, notes and history
            across devices.
          </p>

          <label className="mt-6 block text-xs text-slate-400">
            Email
          </label>

          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-2 w-full rounded-lg border border-white/10 bg-[#0b0d11] px-3 py-3 text-sm outline-none focus:border-blue-500"
          />

          <label className="mt-4 block text-xs text-slate-400">
            Password
          </label>

          <input
            type="password"
            minLength={6}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-2 w-full rounded-lg border border-white/10 bg-[#0b0d11] px-3 py-3 text-sm outline-none focus:border-blue-500"
          />

          <button className="mt-5 w-full rounded-lg bg-blue-500 px-4 py-3 text-sm font-medium text-white hover:bg-blue-400">
            {authMode === "signin" ? "Sign in" : "Create account"}
          </button>

          <button
            type="button"
            onClick={() => {
              setAuthMode(
                authMode === "signin" ? "signup" : "signin",
              );
              setAuthMessage("");
            }}
            className="mt-4 w-full text-sm text-slate-400 hover:text-white"
          >
            {authMode === "signin"
              ? "New here? Create an account"
              : "Already have an account? Sign in"}
          </button>

          {authMessage && (
            <p className="mt-4 text-xs text-blue-300">
              {authMessage}
            </p>
          )}

          <p className="mt-6 flex items-center gap-2 text-xs text-slate-600">
            <Cloud size={14} />
            Private cloud sync · Protected by your account
          </p>
        </form>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#0b0d11] text-[#edf0f5]">
      <div className="mx-auto max-w-5xl px-4 py-7 sm:px-7">
        {/* HEADER */}
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[.24em] text-blue-400">
              FOCUS OS
            </div>

            <h1 className="mt-1 text-2xl font-semibold tracking-tight">
              Study planner
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Keep it simple. Do the work. Track your progress.
            </p>
          </div>

          <div className="flex items-center gap-3 text-right">
            <div>
              <div className="flex items-center justify-end gap-1.5 text-xs text-emerald-400">
                <Cloud size={13} />
                {saving ? "Saving..." : saveMessage}
              </div>

              <div className="mt-1 max-w-52 truncate text-xs text-slate-600">
                {user.email}
              </div>
            </div>

            <button
              onClick={signOut}
              title="Sign out"
              className="rounded-lg border border-white/10 p-2 text-slate-400 hover:bg-white/5"
            >
              <LogOut size={16} />
            </button>
          </div>
        </header>

        {/* NAVIGATION */}
        <nav className="mb-7 flex flex-wrap gap-2">
          {(
            [
              ["today", "Today", CalendarDays],
              ["week", "This week", ListChecks],
              ["chapters", "Chapters", BookOpen],
              ["history", "History", History],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm transition ${
                tab === id
                  ? "bg-blue-500 text-white"
                  : "border border-white/10 text-slate-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </nav>

        {/* TODAY */}
        {tab === "today" && (
          <>
            <section className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-500">
                  Daily plan · Week {week}
                </p>

                <h2 className="mt-1 text-xl font-semibold">
                  {prettyDate(selectedDate)}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  aria-label="Previous day"
                  onClick={() =>
                    setSelectedDate(
                      (d) =>
                        new Date(
                          d.getFullYear(),
                          d.getMonth(),
                          d.getDate() - 1,
                        ),
                    )
                  }
                  className="rounded-lg border border-white/10 p-2 text-slate-400 hover:bg-white/5"
                >
                  <ChevronLeft size={18} />
                </button>

                <button
                  onClick={() => setSelectedDate(new Date())}
                  className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/5"
                >
                  Today
                </button>

                <button
                  aria-label="Next day"
                  onClick={() =>
                    setSelectedDate(
                      (d) =>
                        new Date(
                          d.getFullYear(),
                          d.getMonth(),
                          d.getDate() + 1,
                        ),
                    )
                  }
                  className="rounded-lg border border-white/10 p-2 text-slate-400 hover:bg-white/5"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </section>

            {/* DAILY PROGRESS */}
            <section className="mb-7 rounded-xl border border-white/10 bg-[#11151c] p-4">
              <div className="mb-2 flex justify-between text-sm">
                <span className="text-slate-300">
                  Completed study sessions
                </span>

                <span className="font-medium">
                  {dailyCompleted}/{dailyTotal}
                </span>
              </div>

              <div className="h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-blue-500 transition-all"
                  style={{
                    width: `${
                      dailyTotal
                        ? (dailyCompleted / dailyTotal) * 100
                        : 0
                    }%`,
                  }}
                />
              </div>
            </section>

            {/* STUDY SESSIONS */}
            <section className="mb-8">
              <h3 className="mb-3 flex items-center gap-2 text-base font-semibold">
                <Clock3 size={17} className="text-blue-400" />
                Today's study sessions
              </h3>

              <div className="space-y-3">
                {sessions.map((session, index) => {
                  const assignedChapter =
                    getAssignedChapter(session);

                  const activity = getSessionActivities(
                    session.id,
                    assignedChapter?.id ?? "",
                    dailyRecord.activities,
                  );

                  const activityLabels =
                    getActivityLabels(session);

                  const progress = getSessionProgress(
                    session,
                    activity.checks,
                  );

                  const expanded =
                    expandedSessions[session.id] ?? false;

                  const isAcademic =
                    !!assignedChapter &&
                    ![
                      "youtube",
                      "weekly-review",
                      "reading",
                    ].includes(session.id);

                  return (
                    <article
                      key={`${session.id}-${index}`}
                      className="overflow-hidden rounded-xl border border-white/10 bg-[#11151c]"
                    >
                      <button
                        onClick={() =>
                          setExpandedSessions((previous) => ({
                            ...previous,
                            [session.id]: !expanded,
                          }))
                        }
                        className="flex w-full items-center gap-3 p-4 text-left hover:bg-white/[0.025]"
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-400">
                          <BookOpen size={18} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-slate-500">
                            {session.time}
                          </p>

                          <p className="mt-1 text-sm font-semibold text-slate-100">
                            {session.title}
                          </p>

                          <p className="mt-1 text-xs text-slate-400">
                            {assignedChapter
                              ? assignedChapter.title
                              : session.detail}
                          </p>

                          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full bg-blue-500 transition-all"
                              style={{ width: `${progress}%` }}
                            />
                          </div>

                          <p className="mt-1 text-[11px] text-slate-500">
                            {progress}% completed
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          {progress === 100 && (
                            <Check
                              size={17}
                              className="text-emerald-400"
                            />
                          )}

                          <ChevronDown
                            size={17}
                            className={`text-slate-500 transition ${
                              expanded ? "rotate-180" : ""
                            }`}
                          />
                        </div>
                      </button>

                      {expanded && (
                        <div className="border-t border-white/10 p-4">
                          {isAcademic && (
                            <div className="mb-5">
                              <label className="mb-2 block text-xs font-medium text-slate-400">
                                Assigned chapter
                              </label>

                              <select
                                value={
                                  activity.chapterId ||
                                  assignedChapter?.id ||
                                  ""
                                }
                                onChange={(e) =>
                                  changeSessionChapter(
                                    session,
                                    e.target.value,
                                  )
                                }
                                className="w-full rounded-lg border border-white/10 bg-[#0b0d11] px-3 py-3 text-sm text-slate-200 outline-none focus:border-blue-500"
                              >
                                {chapters
                                  .filter((chapter) => {
                                    if (
                                      session.id.startsWith(
                                        "cie-maths",
                                      )
                                    ) {
                                      return chapter.subject.startsWith(
                                        "CIE Maths",
                                      );
                                    }

                                    if (
                                      session.id.startsWith(
                                        "cie-physics",
                                      )
                                    ) {
                                      return (
                                        chapter.subject ===
                                        "CIE Physics"
                                      );
                                    }

                                    if (
                                      session.id.startsWith(
                                        "net-maths",
                                      )
                                    ) {
                                      return (
                                        chapter.subject ===
                                        "NET Maths"
                                      );
                                    }

                                    if (
                                      session.id.startsWith(
                                        "net-physics",
                                      )
                                    ) {
                                      return (
                                        chapter.subject ===
                                        "NET Physics"
                                      );
                                    }

                                    if (
                                      session.id === "sat-maths"
                                    ) {
                                      return (
                                        chapter.subject ===
                                        "SAT Maths"
                                      );
                                    }

                                    if (
                                      session.id === "sat-english"
                                    ) {
                                      return (
                                        chapter.subject ===
                                        "SAT English"
                                      );
                                    }

                                    if (
                                      session.id.includes("python") ||
                                      session.id === "cs-python"
                                    ) {
                                      return (
                                        chapter.subject ===
                                        "Computer Science"
                                      );
                                    }

                                    return true;
                                  })
                                  .map((chapter) => (
                                    <option
                                      key={chapter.id}
                                      value={chapter.id}
                                    >
                                      {chapter.title} · {chapter.subject}
                                    </option>
                                  ))}
                              </select>

                              <p className="mt-2 text-[11px] text-slate-500">
                                Change this if you want to study a
                                different chapter in this session.
                              </p>
                            </div>
                          )}

                          <h4 className="mb-3 text-sm font-semibold">
                            Session checklist
                          </h4>

                          <div className="space-y-3">
                            {activityLabels.map((item) => (
                              <label
                                key={item.id}
                                className="flex cursor-pointer items-center gap-3 text-sm text-slate-300"
                              >
                                <input
                                  type="checkbox"
                                  checked={
                                    !!activity.checks[item.id]
                                  }
                                  onChange={(e) =>
                                    updateActivityCheck(
                                      session,
                                      item.id,
                                      e.target.checked,
                                    )
                                  }
                                  className="h-4 w-4 accent-blue-500"
                                />

                                <span
                                  className={
                                    activity.checks[item.id]
                                      ? "text-slate-500 line-through"
                                      : ""
                                  }
                                >
                                  {item.label}
                                </span>
                              </label>
                            ))}
                          </div>

                          <div className="mt-5 border-t border-white/10 pt-4">
                            <label className="mb-2 block text-sm font-semibold">
                              Session notes
                            </label>

                            <textarea
                              value={activity.notes}
                              onChange={(e) =>
                                updateSessionActivity(session, {
                                  notes: e.target.value,
                                })
                              }
                              placeholder="What did you study? Which questions did you solve? What mistakes did you make?"
                              rows={4}
                              className="w-full resize-y rounded-lg border border-white/10 bg-[#0b0d11] p-3 text-sm leading-6 text-slate-200 outline-none placeholder:text-slate-600 focus:border-blue-500"
                            />
                          </div>

                          {assignedChapter && (
                            <button
                              onClick={() => {
                                setSelectedChapterId(
                                  activity.chapterId ||
                                    assignedChapter.id,
                                );
                                setTab("chapters");
                              }}
                              className="mt-4 text-xs text-blue-400 hover:text-blue-300"
                            >
                              Open permanent chapter record →
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}

                {sessions.length === 0 && (
                  <p className="rounded-xl border border-white/10 p-5 text-sm text-slate-500">
                    No timetable has been set for this day.
                  </p>
                )}
              </div>
            </section>

            {/* CUSTOM DAILY TASKS */}
            <section className="mb-7">
              <h3 className="mb-3 text-base font-semibold">
                Additional daily tasks
              </h3>

              <div className="rounded-xl border border-white/10 bg-[#11151c] p-4">
                <form
                  onSubmit={addTask}
                  className="mb-3 flex gap-2"
                >
                  <input
                    value={newTask}
                    onChange={(e) => setNewTask(e.target.value)}
                    placeholder="Add a task for today..."
                    className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#0b0d11] px-3 py-2.5 text-sm outline-none placeholder:text-slate-600 focus:border-blue-500"
                  />

                  <button className="rounded-lg bg-blue-500 px-4 text-sm font-medium text-white hover:bg-blue-400">
                    Add
                  </button>
                </form>

                {customTasks.length === 0 && (
                  <p className="text-xs text-slate-600">
                    Add any extra task you want to complete today.
                  </p>
                )}

                {customTasks.map((task, index) => (
                  <div
                    key={`${task}-${index}`}
                    className="flex items-center gap-3 border-t border-white/[0.06] py-3"
                  >
                    <input
                      type="checkbox"
                      checked={
                        !!dailyChecks[`custom-${index}`]
                      }
                      onChange={(e) =>
                        updateDailyCheck(
                          `custom-${index}`,
                          e.target.checked,
                        )
                      }
                      className="h-4 w-4 accent-blue-500"
                    />

                    <span
                      className={`min-w-0 flex-1 text-sm ${
                        dailyChecks[`custom-${index}`]
                          ? "text-slate-500 line-through"
                          : "text-slate-200"
                      }`}
                    >
                      {task}
                    </span>

                    <button
                      onClick={() => removeTask(index)}
                      title="Remove task"
                      className="text-slate-600 hover:text-red-300"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        {/* THIS WEEK */}
        {tab === "week" && (
          <>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-500">
                  Weekly chapter targets
                </p>

                <h2 className="mt-1 text-xl font-semibold">
                  Week {week}
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Your weekly targets are saved separately from
                  your daily activity.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    setSelectedDate(
                      (d) =>
                        new Date(
                          d.getFullYear(),
                          d.getMonth(),
                          d.getDate() - 7,
                        ),
                    )
                  }
                  className="rounded-lg border border-white/10 p-2 text-slate-400"
                >
                  <ChevronLeft size={18} />
                </button>

                <button
                  onClick={() => setSelectedDate(new Date())}
                  className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300"
                >
                  Current week
                </button>

                <button
                  onClick={() =>
                    setSelectedDate(
                      (d) =>
                        new Date(
                          d.getFullYear(),
                          d.getMonth(),
                          d.getDate() + 7,
                        ),
                    )
                  }
                  className="rounded-lg border border-white/10 p-2 text-slate-400"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>

            <div className="mb-5 rounded-xl border border-white/10 bg-[#11151c] p-4">
              <div className="mb-2 flex justify-between text-sm">
                <span>Weekly completion</span>

                <span>
                  {weeklyRecord.completedIds.length}/
                  {weeklyRecord.targetIds.length}
                </span>
              </div>

              <div className="h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-emerald-500"
                  style={{
                    width: `${
                      weeklyRecord.targetIds.length
                        ? (weeklyRecord.completedIds.length /
                            weeklyRecord.targetIds.length) *
                          100
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>

            <div className="space-y-3">
              {weeklyChapters.map((chapter) => (
                <div
                  key={chapter.id}
                  className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#11151c] p-4"
                >
                  <input
                    type="checkbox"
                    checked={weeklyRecord.completedIds.includes(
                      chapter.id,
                    )}
                    onChange={(e) =>
                      updateWeekly(
                        chapter.id,
                        e.target.checked,
                      )
                    }
                    className="h-4 w-4 accent-emerald-500"
                  />

                  <button
                    onClick={() => {
                      setSelectedChapterId(chapter.id);
                      setTab("chapters");
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="block text-sm font-medium">
                      {chapter.title}
                    </span>

                    <span className="mt-1 block text-xs text-slate-500">
                      {chapter.subject}
                    </span>
                  </button>

                  {weeklyRecord.completedIds.includes(
                    chapter.id,
                  ) && (
                    <span className="text-xs text-emerald-400">
                      Done
                    </span>
                  )}
                </div>
              ))}

              {weeklyChapters.length === 0 && (
                <p className="rounded-xl border border-white/10 p-5 text-sm text-slate-500">
                  No preloaded targets for this week.
                </p>
              )}
            </div>
          </>
        )}

        {/* CHAPTERS */}
        {tab === "chapters" && (
          <>
            <div className="mb-5">
              <p className="text-xs uppercase tracking-wider text-slate-500">
                Permanent chapter records
              </p>

              <h2 className="mt-1 text-xl font-semibold">
                Chapters
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                {masteredCount}/{chapters.length} mastered ·
                Each chapter keeps its own notes, links and
                revision record.
              </p>
            </div>

            <div className="mb-4 flex flex-wrap gap-2">
              {allSubjects.map((subject) => (
                <button
                  key={subject}
                  onClick={() => setFilter(subject)}
                  className={`rounded-lg px-3 py-2 text-xs ${
                    filter === subject
                      ? "bg-blue-500 text-white"
                      : "border border-white/10 text-slate-400 hover:bg-white/5"
                  }`}
                >
                  {subject}
                </button>
              ))}
            </div>

            <div className="grid gap-4 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
              <div className="max-h-[680px] space-y-2 overflow-y-auto pr-1">
                {filteredChapters.map((chapter) => {
                  const record =
                    store.chapters[chapter.id] ??
                    defaultChapterRecord();

                  const mastered = isMastered(record);

                  return (
                    <button
                      key={chapter.id}
                      onClick={() =>
                        setSelectedChapterId(chapter.id)
                      }
                      className={`w-full rounded-lg border px-4 py-3 text-left ${
                        selectedChapterId === chapter.id
                          ? "border-blue-500/60 bg-blue-500/10"
                          : "border-white/10 bg-[#11151c] hover:bg-white/[0.03]"
                      }`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium">
                          {chapter.title}
                        </span>

                        {mastered && (
                          <Check
                            size={15}
                            className="shrink-0 text-emerald-400"
                          />
                        )}
                      </span>

                      <span className="mt-1 block text-xs text-slate-500">
                        {chapter.subject} ·{" "}
                        {mastered ? "Mastered" : "In progress"}
                      </span>
                    </button>
                  );
                })}
              </div>

              {selectedChapter && (
                <section className="rounded-xl border border-white/10 bg-[#11151c] p-4 sm:p-5">
                  <div className="border-b border-white/10 pb-4">
                    <p className="text-xs text-slate-500">
                      {selectedChapter.subject} ·{" "}
                      {selectedChapter.group}
                    </p>

                    <h3 className="mt-1 text-lg font-semibold">
                      {selectedChapter.title}
                    </h3>

                    <p className="mt-1 text-xs text-slate-500">
                      {isMastered(chapterRecord)
                        ? `Mastered ${
                            chapterRecord.firstCompletedAt
                              ? new Date(
                                  chapterRecord.firstCompletedAt,
                                ).toLocaleDateString()
                              : ""
                          }`
                        : "Complete all three steps to master this chapter."}
                    </p>
                  </div>

                  {/* MASTERY */}
                  <div className="py-4">
                    <h4 className="mb-3 text-sm font-semibold">
                      Mastery checklist
                    </h4>

                    <div className="space-y-3">
                      {(
                        [
                          ["learned", "Concepts learned"],
                          ["practiced", "Questions practiced"],
                          ["tested", "Chapter test completed"],
                        ] as const
                      ).map(([field, label]) => (
                        <label
                          key={field}
                          className="flex items-center gap-3 text-sm text-slate-300"
                        >
                          <input
                            type="checkbox"
                            checked={chapterRecord.mastery[field]}
                            onChange={(e) =>
                              updateMastery(
                                field,
                                e.target.checked,
                              )
                            }
                            className="h-4 w-4 accent-emerald-500"
                          />

                          {label}
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* REVISION */}
                  <div className="border-t border-white/10 py-4">
                    <div className="mb-2 flex items-center justify-between">
                      <h4 className="text-sm font-semibold">
                        Revision reminder
                      </h4>

                      <button
                        onClick={markRevised}
                        className="flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-white/5"
                      >
                        <RotateCcw size={13} />
                        Mark revised today
                      </button>
                    </div>

                    <p className="mb-2 text-xs text-slate-500">
                      {chapterRecord.lastRevisedAt
                        ? `Last revised: ${new Date(
                            chapterRecord.lastRevisedAt,
                          ).toLocaleDateString()}`
                        : "No revision date yet."}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span>Remind me every</span>

                      <select
                        value={chapterRecord.revisionIntervalDays}
                        onChange={(e) =>
                          updateChapter(
                            selectedChapter.id,
                            {
                              revisionIntervalDays: Number(
                                e.target.value,
                              ),
                            },
                          )
                        }
                        className="rounded-md border border-white/10 bg-[#0b0d11] px-2 py-1.5 text-slate-200"
                      >
                        <option value={3}>3 days</option>
                        <option value={7}>7 days</option>
                        <option value={14}>14 days</option>
                        <option value={30}>30 days</option>
                      </select>

                      {dueDate(chapterRecord) && (
                        <span
                          className={
                            dueDate(chapterRecord)! <= new Date()
                              ? "text-amber-300"
                              : "text-slate-500"
                          }
                        >
                          · Due{" "}
                          {dueDate(chapterRecord)!.toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* CHAPTER NOTES */}
                  <div className="border-t border-white/10 py-4">
                    <h4 className="mb-2 text-sm font-semibold">
                      Chapter notes
                    </h4>

                    <textarea
                      value={chapterRecord.notes}
                      onChange={(e) =>
                        updateChapter(selectedChapter.id, {
                          notes: e.target.value,
                        })
                      }
                      placeholder="Key concepts, formulas, mistakes, things to revisit..."
                      rows={5}
                      className="w-full resize-y rounded-lg border border-white/10 bg-[#0b0d11] p-3 text-sm leading-6 text-slate-200 outline-none placeholder:text-slate-600 focus:border-blue-500"
                    />

                    <p className="mt-1 text-right text-[11px] text-slate-600">
                      Auto-saved to your cloud
                    </p>
                  </div>

                  {/* RESOURCES */}
                  <div className="border-t border-white/10 pt-4">
                    <h4 className="mb-3 text-sm font-semibold">
                      Saved links and resources
                    </h4>

                    <form
                      onSubmit={addLink}
                      className="space-y-2"
                    >
                      <input
                        value={linkTitle}
                        onChange={(e) =>
                          setLinkTitle(e.target.value)
                        }
                        placeholder="Resource name"
                        className="w-full rounded-lg border border-white/10 bg-[#0b0d11] px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                      />

                      <div className="flex gap-2">
                        <input
                          value={linkUrl}
                          onChange={(e) =>
                            setLinkUrl(e.target.value)
                          }
                          placeholder="https://..."
                          className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#0b0d11] px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                        />

                        <button className="rounded-lg bg-blue-500 px-3 text-white">
                          <Plus size={17} />
                        </button>
                      </div>
                    </form>

                    <div className="mt-3 space-y-2">
                      {chapterRecord.links.map((link) => (
                        <div
                          key={link.id}
                          className="flex items-center gap-2 rounded-lg bg-black/20 px-3 py-2"
                        >
                          <a
                            href={link.url}
                            target="_blank"
                            rel="noreferrer"
                            className="min-w-0 flex-1 truncate text-sm text-blue-300 hover:underline"
                          >
                            {link.title}
                          </a>

                          <button
                            onClick={() =>
                              updateChapter(
                                selectedChapter.id,
                                {
                                  links: chapterRecord.links.filter(
                                    (item) => item.id !== link.id,
                                  ),
                                },
                              )
                            }
                            title="Remove link"
                            className="text-slate-600 hover:text-red-300"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}

                      {chapterRecord.links.length === 0 && (
                        <p className="text-xs text-slate-600">
                          No resources saved for this chapter yet.
                        </p>
                      )}
                    </div>
                  </div>
                </section>
              )}
            </div>

            {/* REVISION QUEUE */}
            <section className="mt-7">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <RotateCcw
                  size={15}
                  className="text-blue-400"
                />
                Revision queue
              </h3>

              <div className="space-y-2">
                {reminders
                  .filter(
                    ({ record }) =>
                      dueDate(record)! <= new Date(),
                  )
                  .map(({ chapter }) => (
                    <button
                      key={chapter.id}
                      onClick={() =>
                        setSelectedChapterId(chapter.id)
                      }
                      className="flex w-full items-center justify-between rounded-lg border border-amber-500/20 bg-[#11151c] px-4 py-3 text-left"
                    >
                      <span className="text-sm">
                        {chapter.title}

                        <span className="mt-1 block text-xs text-slate-500">
                          {chapter.subject}
                        </span>
                      </span>

                      <span className="text-xs text-amber-300">
                        Revision due
                      </span>
                    </button>
                  ))}

                {reminders.filter(
                  ({ record }) =>
                    dueDate(record)! <= new Date(),
                ).length === 0 && (
                  <p className="rounded-lg border border-white/10 bg-[#11151c] p-4 text-xs text-slate-500">
                    No revisions due.
                  </p>
                )}
              </div>
            </section>
          </>
        )}

        {/* HISTORY */}
        {tab === "history" && (
          <>
            <div className="mb-6">
              <p className="text-xs uppercase tracking-wider text-slate-500">
                Your activity
              </p>

              <h2 className="mt-1 text-xl font-semibold">
                History
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Review what you actually studied on previous days.
              </p>
            </div>

            <h3 className="mb-3 text-sm font-semibold text-slate-300">
              Daily history
            </h3>

            <div className="mb-8 space-y-3">
              {dailyHistory.map(([date, record]) => {
                const daySessions =
                  record.sessionSnapshot.length > 0
                    ? record.sessionSnapshot
                    : timetable[
                        dayNames[
                          (dateFromKey(date).getDay() + 6) % 7
                        ]
                      ] ?? [];

                const activityCount = Object.values(
                  record.activities ?? {},
                ).reduce(
                  (total, activity) =>
                    total +
                    Object.values(activity.checks).filter(
                      Boolean,
                    ).length,
                  0,
                );

                const completedCustom = record.customTasks.filter(
                  (_, index) =>
                    record.checks[`custom-${index}`],
                ).length;

                return (
                  <button
                    key={date}
                    onClick={() => {
                      setSelectedDate(dateFromKey(date));
                      setTab("today");
                    }}
                    className="w-full rounded-xl border border-white/10 bg-[#11151c] p-4 text-left hover:bg-white/[0.03]"
                  >
                    <span className="flex items-center justify-between">
                      <span className="text-sm font-medium">
                        {prettyDate(dateFromKey(date))}
                      </span>

                      <ChevronRight
                        size={17}
                        className="text-slate-500"
                      />
                    </span>

                    <span className="mt-2 block text-xs text-slate-500">
                      {daySessions.length} scheduled sessions ·{" "}
                      {activityCount} activities completed ·{" "}
                      {completedCustom} extra tasks completed
                    </span>

                    <div className="mt-3 space-y-2">
                      {daySessions.map((session, index) => {
                        const activity =
                          record.activities?.[session.id];

                        const chapter = activity?.chapterId
                          ? getChapter(activity.chapterId)
                          : undefined;

                        const done = activity
                          ? getSessionProgress(
                              session,
                              activity.checks,
                            )
                          : 0;

                        return (
                          <div
                            key={`${session.id}-${index}`}
                            className="flex items-center justify-between gap-3 text-xs"
                          >
                            <span className="min-w-0 truncate text-slate-400">
                              {session.title}
                              {chapter
                                ? ` · ${chapter.title}`
                                : ""}
                            </span>

                            <span className="shrink-0 text-slate-500">
                              {done}%
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </button>
                );
              })}

              {dailyHistory.length === 0 && (
                <p className="rounded-xl border border-white/10 p-5 text-sm text-slate-500">
                  Your daily records will appear here as you use
                  Today.
                </p>
              )}
            </div>

            <h3 className="mb-3 text-sm font-semibold text-slate-300">
              Weekly history
            </h3>

            <div className="space-y-3">
              {weeklyHistory.map(([start, record]) => {
                const done = record.completedIds.length;
                const total = record.targetIds.length;

                const end = new Date(dateFromKey(start));
                end.setDate(end.getDate() + 6);

                return (
                  <div
                    key={start}
                    className="rounded-xl border border-white/10 bg-[#11151c] p-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium">
                        Week {record.weekNumber}
                      </span>

                      <span className="text-xs text-slate-400">
                        {done}/{total} targets completed
                      </span>
                    </div>

                    <p className="mt-1 text-xs text-slate-500">
                      {dateFromKey(start).toLocaleDateString()} –{" "}
                      {end.toLocaleDateString()}
                    </p>

                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{
                          width: `${
                            total ? (done / total) * 100 : 0
                          }%`,
                        }}
                      />
                    </div>

                    <div className="mt-3 space-y-1">
                      {record.targetIds.map((id) => {
                        const chapter = getChapter(id);

                        return (
                          <p
                            key={id}
                            className={`text-xs ${
                              record.completedIds.includes(id)
                                ? "text-emerald-400"
                                : "text-slate-500"
                            }`}
                          >
                            {record.completedIds.includes(id)
                              ? "✓"
                              : "○"}{" "}
                            {chapter?.title ?? id}
                          </p>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {weeklyHistory.length === 0 && (
                <p className="rounded-xl border border-white/10 p-5 text-sm text-slate-500">
                  Weekly records will appear here once you use
                  This week.
                </p>
              )}
            </div>
          </>
        )}

        {/* FOOTER */}
        <footer className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5 text-xs text-slate-600">
          <span>FOCUS OS · Personal study tracker</span>

          <span className="flex items-center gap-1.5">
            <Save size={12} />
            {saving ? "Saving changes..." : "Cloud sync enabled"}
          </span>
        </footer>
      </div>
    </main>
  );
}