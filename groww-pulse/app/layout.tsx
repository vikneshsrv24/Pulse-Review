import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Review Pulse · Groww reviews to weekly pulse",
  description: "Turns app reviews into a weekly product pulse and an approval-gated fee explainer.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
