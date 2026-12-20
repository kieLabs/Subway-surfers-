import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Neon Rail Rush — A Midnight Run",
  description:
    "Dash through a glowing midnight city in this original 3D endless runner.",
  applicationName: "Neon Rail Rush",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent" },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
