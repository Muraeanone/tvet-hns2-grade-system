import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Admas University | TVET HNS Grade Portal",
  description:
    "Academic Grade Management System for TVET Hardware and Networking (HNS2) Department",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
