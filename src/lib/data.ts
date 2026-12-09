export type Session = { id: string; time: string; title: string; detail: string };
export type Chapter = { id: string; subject: string; title: string; group: string };

export const timetable: Record<string, Session[]> = {
  Monday: [
    { id: "cie-maths", time: "5:00–6:25 PM", title: "CIE Mathematics", detail: "Weekly chapter" },
    { id: "cie-physics", time: "6:35–8:00 PM", title: "CIE Physics", detail: "Weekly chapter" },
    { id: "sat-english", time: "10:00–10:55 PM", title: "SAT Reading & Writing", detail: "Practice" },
    { id: "net-maths", time: "11:00–11:55 PM", title: "NET Mathematics", detail: "Topic practice" },
  ],
  Tuesday: [
    { id: "cie-maths", time: "5:00–6:25 PM", title: "CIE Mathematics", detail: "Weekly chapter" },
    { id: "cie-physics", time: "6:35–8:00 PM", title: "CIE Physics", detail: "Weekly chapter" },
    { id: "sat-maths", time: "10:00–10:55 PM", title: "SAT Mathematics", detail: "Practice" },
    { id: "cs-python", time: "11:00–11:55 PM", title: "CS / Python", detail: "Programming practice" },
  ],
  Wednesday: [
    { id: "cie-maths", time: "5:00–6:25 PM", title: "CIE Mathematics", detail: "Weekly chapter" },
    { id: "cie-physics", time: "6:35–8:00 PM", title: "CIE Physics", detail: "Weekly chapter" },
    { id: "net-physics", time: "10:00–10:55 PM", title: "NET Physics", detail: "MCQ practice" },
    { id: "reading", time: "11:00–11:55 PM", title: "Reading", detail: "Book / English reading" },
  ],
  Thursday: [
    { id: "cie-maths", time: "5:00–6:25 PM", title: "CIE Mathematics", detail: "Weekly chapter" },
    { id: "cie-physics", time: "6:35–8:00 PM", title: "CIE Physics", detail: "Weekly chapter" },
    { id: "sat-english", time: "10:00–10:55 PM", title: "SAT Reading & Writing", detail: "Practice" },
    { id: "cs-python", time: "11:00–11:55 PM", title: "CS / Python", detail: "Programming practice" },
  ],
  Friday: [
    { id: "net-maths-1", time: "9:00–10:30 AM", title: "NET Mathematics", detail: "Topic 1" },
    { id: "net-physics-1", time: "10:40 AM–12:10 PM", title: "NET Physics", detail: "Topic 1" },
    { id: "sat-maths", time: "1:00–2:30 PM", title: "SAT Mathematics", detail: "Practice" },
    { id: "python", time: "3:00–4:00 PM", title: "CS / Python", detail: "Programming practice" },
    { id: "net-mixed", time: "5:30–7:00 PM", title: "NET Mixed Practice", detail: "Topic 2 + MCQs" },
  ],
  Saturday: [
    { id: "net-maths-2", time: "9:00–10:30 AM", title: "NET Mathematics", detail: "Topic 2" },
    { id: "net-physics-2", time: "10:40 AM–12:10 PM", title: "NET Physics", detail: "Topic 2" },
    { id: "youtube", time: "1:00–3:00 PM", title: "YouTube", detail: "Record / edit / publish" },
    { id: "sat-english", time: "4:00–5:30 PM", title: "SAT Reading & Writing", detail: "Practice" },
    { id: "cs-python", time: "7:00–8:30 PM", title: "CS / Python", detail: "Programming practice" },
  ],
  Sunday: [
    { id: "cie-maths-test", time: "9:00–10:30 AM", title: "CIE Mathematics", detail: "Weekly chapter test" },
    { id: "cie-physics-test", time: "10:40 AM–12:10 PM", title: "CIE Physics", detail: "Weekly chapter test" },
    { id: "net-maths-test", time: "1:30–2:30 PM", title: "NET Mathematics", detail: "Weekly topic test" },
    { id: "net-physics-test", time: "2:30–3:30 PM", title: "NET Physics", detail: "Weekly topic test" },
    { id: "weekly-review", time: "6:00–7:00 PM", title: "Weekly review", detail: "Mark, review mistakes, plan next week" },
  ],
};

export const chapters: Chapter[] = [
  // CAIE A2 Mathematics: P3
  { id: "p3-algebra", subject: "CIE Maths P3", group: "Pure 3", title: "Algebra" },
  { id: "p3-log-exp", subject: "CIE Maths P3", group: "Pure 3", title: "Logarithmic and Exponential Functions" },
  { id: "p3-trig", subject: "CIE Maths P3", group: "Pure 3", title: "Trigonometry" },
  { id: "p3-diff", subject: "CIE Maths P3", group: "Pure 3", title: "Differentiation" },
  { id: "p3-integration", subject: "CIE Maths P3", group: "Pure 3", title: "Integration" },
  { id: "p3-numerical", subject: "CIE Maths P3", group: "Pure 3", title: "Numerical Solution of Equations" },
  { id: "p3-vectors", subject: "CIE Maths P3", group: "Pure 3", title: "Vectors" },
  { id: "p3-de", subject: "CIE Maths P3", group: "Pure 3", title: "Differential Equations" },
  { id: "p3-complex", subject: "CIE Maths P3", group: "Pure 3", title: "Complex Numbers" },

  // CAIE A2 Mathematics: P4
  { id: "p4-forces", subject: "CIE Maths P4", group: "Mechanics", title: "Forces and Equilibrium" },
  { id: "p4-kinematics", subject: "CIE Maths P4", group: "Mechanics", title: "Kinematics of Motion in a Straight Line" },
  { id: "p4-newton", subject: "CIE Maths P4", group: "Mechanics", title: "Newton's Laws of Motion" },
  { id: "p4-momentum", subject: "CIE Maths P4", group: "Mechanics", title: "Momentum" },
  { id: "p4-energy", subject: "CIE Maths P4", group: "Mechanics", title: "Work, Energy and Power" },
  { id: "p4-circular", subject: "CIE Maths P4", group: "Mechanics", title: "Motion in a Circle" },

  // CAIE A2 Physics
  ...[
    "Motion in a Circle", "Gravitational Fields", "Temperature", "Ideal Gases",
    "Thermodynamics", "Oscillations", "Electric Fields", "Capacitance",
    "Magnetic Fields", "Alternating Currents", "Quantum Physics",
    "Nuclear Physics", "Medical Physics", "Astronomy and Cosmology",
  ].map((title, i) => ({ id: `cie-physics-${i + 12}`, subject: "CIE Physics", group: "A2 Physics", title })),

  // NET Mathematics: practical FSc topic checklist
  ...[
    "Functions, Sets and Groups", "Quadratic Equations", "Matrices and Determinants",
    "Complex Numbers", "Sequences and Series", "Permutations, Combinations and Probability",
    "Binomial Theorem and Mathematical Induction", "Trigonometry", "Analytic Geometry",
    "Conic Sections", "Vectors", "Functions and Limits", "Differentiation",
    "Integration", "Partial Fractions", "Linear Inequalities and Linear Programming",
  ].map((title, i) => ({ id: `net-maths-${i + 1}`, subject: "NET Maths", group: "Engineering", title })),

  // NET Physics: practical FSc topic checklist
  ...[
    "Measurements", "Vectors and Equilibrium", "Motion and Force", "Work and Energy",
    "Circular Motion", "Fluid Dynamics", "Oscillations", "Waves", "Physical Optics",
    "Optical Instruments", "Heat and Thermodynamics", "Electrostatics",
    "Current Electricity", "Electromagnetism", "Electromagnetic Induction",
    "Alternating Current", "Electronics", "Dawn of Modern Physics",
    "Atomic Spectra", "Nuclear Physics", "Physics of Solids",
  ].map((title, i) => ({ id: `net-physics-${i + 1}`, subject: "NET Physics", group: "Engineering", title })),

  { id: "sat-maths", subject: "SAT Maths", group: "SAT", title: "SAT Math skills and practice" },
  { id: "sat-english", subject: "SAT English", group: "SAT", title: "Reading and Writing skills" },
  { id: "cs-python", subject: "Computer Science", group: "Programming", title: "Python and programming practice" },
  { id: "cs-theory", subject: "Computer Science", group: "Theory", title: "CS theory revision (later phase)" },
];

export const weeklyTargets: Record<number, string[]> = {
  1: ["p3-algebra", "cie-physics-12", "net-maths-1", "net-maths-2", "net-physics-1", "net-physics-2"],
  2: ["p3-log-exp", "cie-physics-13", "net-maths-3", "net-maths-4", "net-physics-3", "net-physics-4"],
  3: ["p3-trig", "cie-physics-14", "net-maths-5", "net-maths-6", "net-physics-5", "net-physics-6"],
  4: ["p3-diff", "cie-physics-15", "net-maths-7", "net-maths-8", "net-physics-7", "net-physics-8"],
  5: ["p3-integration", "cie-physics-16", "net-maths-9", "net-maths-10", "net-physics-9", "net-physics-10"],
  6: ["p3-numerical", "cie-physics-17", "net-maths-11", "net-maths-12", "net-physics-11", "net-physics-12"],
  7: ["p3-vectors", "cie-physics-18", "net-maths-13", "net-maths-14", "net-physics-13", "net-physics-14"],
  8: ["p3-de", "cie-physics-19", "net-maths-15", "net-maths-16", "net-physics-15", "net-physics-16"],
  9: ["p3-complex", "cie-physics-20", "net-physics-17", "net-physics-18"],
  10: ["p4-forces", "cie-physics-21", "net-physics-19", "net-physics-20"],
  11: ["p4-kinematics", "cie-physics-22", "net-physics-21"],
  12: ["p4-newton", "cie-physics-23"],
  13: ["p4-momentum", "cie-physics-24"],
  14: ["p4-energy", "cie-physics-25"],
  15: ["p4-circular"],
};

export const dayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
