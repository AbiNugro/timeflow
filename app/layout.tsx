import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
const sans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
export const metadata: Metadata = {
  title: "TimeFlow — Jam & rutinitas fokus",
  description: "Jam digital lokal dan perencana aktivitas personal.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "TimeFlow" },
  icons: { apple: "/icons/192.png" },
};
export const viewport: Viewport = {
  themeColor: "#080808",
  viewportFit: "cover",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className={sans.variable + " " + mono.variable}>
      <body>{children}</body>
    </html>
  );
}
