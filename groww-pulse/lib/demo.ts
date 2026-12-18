import { LAST_CHECKED, SOURCE_LINKS } from "./feeFacts";
import { renderPulse } from "./render";
import { wordCount } from "./reviews";
import type { AnalysisResult } from "./types";

// Demo mode: used when no GEMINI_API_KEY is set, so the live link always works.
// These numbers come from the real 12-week Groww CSV (3,013 reviews, 25 Sep to 17 Dec 2026).
// Quotes are copied word for word from that CSV.
export function demoResult(): AnalysisResult {
  const base = {
    mode: "demo" as const,
    date: new Date().toISOString().slice(0, 10),
    reviewWindow: { from: "2026-09-25", to: "2026-12-17", total: 3013, avgRating: 3.67 },
    themes: [
      { name: "App bugs: charts, lag, hanging", description: "Charts fail to load, app hangs or slows during trades.", keywords: [], count: 343, share: 11.4, avgRating: 2.41 },
      { name: "Charges and brokerage", description: "Users feel charges are high and do not understand deductions.", keywords: [], count: 283, share: 9.4, avgRating: 2.65 },
      { name: "Customer support not responding", description: "Long waits, scripted replies, tickets left unresolved.", keywords: [], count: 233, share: 7.7, avgRating: 1.9 },
      { name: "Money stuck: withdrawals, US stocks", description: "Slow withdrawals and US stock deposits taking days.", keywords: [], count: 159, share: 5.3, avgRating: 2.3 },
      { name: "Order execution: stop-loss, slippage", description: "Stop-loss and limit orders filling at unexpected prices.", keywords: [], count: 107, share: 3.6, avgRating: 2.29 },
    ],
    quotes: [
      { theme: "App bugs: charts, lag, hanging", text: "The chart never opens in one go with this app, the chart opens after trying 5-6 times", rating: 1, date: "2026-12-13" },
      { theme: "Charges and brokerage", text: "brokrage is 20 but other charges will take all your profits", rating: 2, date: "2026-10-15" },
      { theme: "Customer support not responding", text: "I was waiting for the support executive to reply but didn't receive any for 30 minutes and then I left the chat.", rating: 1, date: "2026-12-15" },
    ],
    pulse: {
      summary:
        "Bugs, charges and support drive most low ratings. Many bug reviews describe lag during live trades, where it costs money. Charge reviews mix price complaints with confusion about what was deducted.",
      keyObservation:
        "Users see ₹20 brokerage but larger deductions, and only find the full breakdown later. Unexplained charges plus slow support turn small surprises into fraud claims.",
      actions: [
        "Show the full charge breakdown on the order screen before users confirm.",
        "Add chart and app-load monitoring for market-open hours, with a public status banner.",
        "Route charge and withdrawal tickets to a fast lane with a 24-hour reply target.",
      ],
    },
  };
  const pulseMarkdown = renderPulse(base);
  return {
    ...base,
    topThemes: base.themes.slice(0, 3).map((t) => t.name),
    pulseMarkdown,
    pulseWordCount: wordCount(pulseMarkdown),
    feeIssue: {
      name: "Paying more than ₹20 per trade",
      whatUsersThink: "Users expect to pay only ₹20 per trade and treat any extra deduction as a hidden Groww fee.",
      evidenceCount: 283,
      evidenceQuote: "brokrage is 20 but other charges will take all your profits",
    },
    explainerTitle: "Why a trade can cost more than ₹20",
    explanationBullets: [
      "Groww's brokerage on stocks is ₹20 or 0.1% of the order value per executed order, whichever is lower, with a minimum of ₹5.",
      "Brokerage applies to each executed order, so buying and later selling a stock are two separate orders.",
      "Every trade also carries government, exchange and SEBI charges, such as Securities Transaction Tax and stamp duty. All brokers in India collect these.",
      "GST at 18% is added on brokerage and other service charges. It is not added on Securities Transaction Tax or stamp duty.",
      "When you sell shares from your holdings, a DP charge applies per sell transaction: ₹16.50 Groww fee plus ₹3.50 depository fee, plus GST.",
      "The contract note for each trading day lists every charge. Groww's pricing page also has a brokerage calculator.",
    ],
    sourceLinks: SOURCE_LINKS,
    lastChecked: LAST_CHECKED,
    warnings: [],
  };
}
