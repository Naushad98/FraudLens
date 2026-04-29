import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PayGuard - Secure UPI Banking",
  description: "Secure UPI banking, statement monitoring, and fraud-aware transaction analytics.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <head>
        <link rel="icon" href="/favicon.ico" />
      </head>
      <body className="min-h-full bg-[var(--background)] text-[var(--foreground)] antialiased font-sans">
        <div className="app-atmosphere" aria-hidden="true" />
        {children}
      </body>
    </html>
  );
}
