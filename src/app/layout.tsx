import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FOCUS OS | Study Planner",
  description: "A simple personal study planner and syllabus tracker.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
