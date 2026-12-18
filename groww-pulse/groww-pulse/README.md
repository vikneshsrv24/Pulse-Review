# Review Pulse: Groww reviews to weekly pulse + fee explainer

NextLeap PM Fellowship, Milestone 5. Same product as Milestone 4 (Groww).

The app reads recent Groww Play Store reviews and:
1. Groups them into up to 5 themes, picks the top 3, and pulls 3 real user quotes
2. Finds one fee or charge that users misunderstand
3. Writes a weekly product pulse (250 words or fewer) and a fee explainer (6 bullets or fewer, 2 official sources, "Last checked" date)
4. **Waits for a person to approve**, then sends everything to Make, which appends an entry to a Google Doc and creates a Gmail draft (never sent automatically)

## Fee issue identified from reviews

**"Paying more than ₹20 per trade."** Groww advertises ₹20 brokerage per order, but users see larger deductions after a trade and treat them as hidden Groww fees. In the 12-week sample, 283 of 3,013 reviews talk about charges, and one user wrote: "brokrage is 20 but other charges will take all your profits". The extra amount is statutory and exchange charges (STT, stamp duty, exchange and SEBI fees, GST) plus a DP charge when shares are sold, all listed on Groww's pricing page.

## Where the approval happens

- **In the UI:** step 4, "Approval required". It shows exactly which two actions will run and the exact data that will be sent. The Approve button stays disabled until the approver ticks "I have reviewed…" and types their name. Reject stops everything.
- **On the server:** `app/api/approve/route.ts` is the only code that talks to outside tools. It refuses any request without `approved: true` and an approver name (returns 403, nothing saved). `app/api/analyze/route.ts` only reads and writes text. It cannot save or send anything.
- **In Make:** the Gmail module is "Create a draft", not "Send an email".

## How it works

```
Reviews CSV ──▶ /api/analyze ──▶ Gemini: themes + keywords, fee confusion
                     │            Code: counts each theme across ALL reviews, checks every quote word for word
                     │            Gemini: quotes, pulse, explainer (only from official fee facts in lib/feeFacts.ts)
                     ▼
              Outputs on screen ──▶ [ Approve ] ──▶ /api/approve ──▶ Make webhook ──▶ Google Docs: append
                                                                                    └▶ Gmail: create draft
```

Design choices worth knowing:
- **Counts come from code, not the AI.** The AI suggests themes and keywords; the app counts matching reviews itself, so numbers are repeatable.
- **Quotes are verified.** Each quote is checked against the CSV. If the AI changed any words, the app falls back to the review's real opening words and shows a warning.
- **No invented fee facts.** The explainer can only use the facts in `lib/feeFacts.ts`, taken from Groww's official pages.
- **Always-on demo.** With no API key (or if the AI call fails), the app shows saved results from the sample CSV, so the public link never breaks.

## Run it locally

1. Install Node.js 20 or newer.
2. In this folder: `npm install`
3. Copy `.env.example` to `.env.local` and fill in:
   - `GEMINI_API_KEY`: free key from https://aistudio.google.com/apikey (leave empty for demo mode)
   - `MAKE_WEBHOOK_URL`: from your Make scenario (leave empty to simulate the Doc + Gmail step)
4. `npm run dev`, then open http://localhost:3000 (landing) or http://localhost:3000/app (workspace)
5. Click **Use sample** or upload your own CSV, review the outputs, then approve.

Get fresh reviews with `get_groww_reviews.py` (needs `pip install google-play-scraper pandas`).

## Deploy on Vercel

1. Push this folder to a new GitHub repo.
2. On vercel.com: Add New → Project → import the repo. Framework is detected as Next.js.
3. Under Environment Variables add `GEMINI_API_KEY`, `GEMINI_MODEL` (optional), `MAKE_WEBHOOK_URL` and `APP_PASSCODE`.
4. Deploy. The free plan does not sleep, so the link stays live.

## Keeping the public link safe

- **Keys stay on the server.** `GEMINI_API_KEY` and `MAKE_WEBHOOK_URL` are only read in the API routes. Nothing starting with `NEXT_PUBLIC_` is used, so the browser never receives them.
- **Owner passcode.** Set `APP_PASSCODE` in Vercel. Visitors without it see the full demo (saved results and a simulated approval), so the link always works for reviewers. Only someone with the passcode can run live AI or write to the Doc and Gmail.
- **Rate limits.** Each visitor gets 20 analyses and 10 approvals an hour, and CSVs over 2 MB are refused.
- **No surprise bills.** Use a Gemini key from a Google project **without billing switched on**. The worst case is the free quota running out for the day.
- **Make's free plan** has a monthly operations cap, and the passcode stops strangers from using it up.

## Make scenario (approval-gated actions)

Create a new scenario with three modules:

1. **Webhooks → Custom webhook.** Create a webhook, copy its URL into `MAKE_WEBHOOK_URL`. Click "Redetermine data structure", then approve once in the app so Make learns the fields.
2. **Google Docs → Insert a paragraph to a document** (appends to the end). Pick your "Groww Weekly Pulse Log" doc. Text:
   ```
   ===== {{date}} =====
   Approved by: {{approved_by}} at {{approved_at}}
   Top themes:
   {{top_themes_text}}

   Weekly pulse:
   {{weekly_pulse}}

   Identified fee issue: {{identified_fee_issue}}
   Explanation:
   {{explanation_bullets_text}}

   Sources:
   {{source_links_text}}
   Last checked: {{last_checked}}
   ```
3. **Gmail → Create a draft.** To: your email. Subject: `{{email_subject}}`. Content: `{{email_body}}`.

Turn the scenario ON. Make's free plan includes webhooks and multi-step scenarios.

Fields sent to the webhook: `date, top_themes, top_themes_text, weekly_pulse, identified_fee_issue, explanation_bullets, explanation_bullets_text, source_links, source_links_text, last_checked, email_subject, email_body, approved_by, approved_at`.

## Sources

- Groww pricing: https://groww.in/pricing
- Groww Help, How much does Groww charge for stocks?: https://groww.in/help/stocks,-f&o,-ipo-&-mtf/sx-demat-account/how-much-does-groww-charge-for-stocks-1
- Groww Help, Charge for buy order (delivery): https://groww.in/help/stocks,-f&o,-ipo-&-mtf/sx-pricing/what-is-the-charge-for-buy-order-delivery
- Groww Help, Charges mentioned in the report: https://groww.in/help/stocks,-f&o,-ipo-&-mtf/discoverable/what-are-the-different-charges-mentioned-in-the-report
- Groww on Google Play (review source): https://play.google.com/store/apps/details?id=com.nextbillion.groww

Last checked: 18 December 2026

## Files

| Path | What it does |
|---|---|
| `app/page.tsx` | Landing page (`/`) |
| `app/app/page.tsx` | The workspace (`/app`): load CSV, insights, Ready to send panel, approval |
| `app/api/analyze/route.ts` | Runs the analysis. Read-only. |
| `app/api/approve/route.ts` | The approval gate. Only route that calls Make. |
| `lib/analyze.ts` | Prompts, theme counting, quote checking |
| `lib/feeFacts.ts` | Official fee facts, source links, last-checked date |
| `lib/demo.ts` | Saved results for demo mode |
| `public/sample/groww_reviews.csv` | 3,013 reviews, 25 Sep to 17 Dec 2026 |

Student project. Not affiliated with Groww.
