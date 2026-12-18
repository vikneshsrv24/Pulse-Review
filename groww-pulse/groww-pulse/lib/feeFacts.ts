// Official fee facts the AI is allowed to use. Nothing outside this list goes into the fee explainer.
// Source pages were checked on the date below. Re-check them before each weekly run.

export const LAST_CHECKED = "18 December 2026";

export const SOURCE_LINKS = [
  {
    title: "Groww pricing (official)",
    url: "https://groww.in/pricing",
  },
  {
    title: "Groww Help: How much does Groww charge for stocks?",
    url: "https://groww.in/help/stocks,-f&o,-ipo-&-mtf/sx-demat-account/how-much-does-groww-charge-for-stocks-1",
  },
];

export const FEE_FACTS = `
OFFICIAL FACTS (from Groww's pricing page and Groww Help Centre). Use ONLY these facts.
- Groww's brokerage on stocks is ₹20 or 0.1% of the order value per executed order, whichever is lower. The minimum brokerage is ₹5.
- Brokerage is charged on each executed order, so buying and then selling is two orders.
- On top of brokerage, every trade carries regulatory and statutory charges. These are collected for the government, the exchange and SEBI, not kept by Groww, and every broker in India collects them.
- These charges include Securities Transaction Tax (STT), stamp duty (on buys), exchange transaction charges, SEBI turnover fees, and 18% GST.
- GST at 18% is added on brokerage and on other service charges such as exchange transaction charges and DP charges. GST is not added on STT or stamp duty.
- When you sell shares from your demat holdings, a DP (depository) charge applies per sell transaction: ₹16.50 Groww fee plus ₹3.50 depository fee (₹3.25 for female investors), plus GST. Groww waives its part when the sale value is under ₹100.
- The full breakdown of every charge on a trade is shown in the contract note for that day. Groww also has a brokerage calculator on its pricing page.
`.trim();
