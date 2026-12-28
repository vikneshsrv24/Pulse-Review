// Step 1: collect public posts. Usage: npm run collect -- [play_store app_store youtube reddit hacker_news]
// Each source is saved to data/raw/<source>.jsonl. Author names are never saved.
// A source that fails is reported and its old file is left alone.
import { mkdirSync, writeFileSync } from "node:fs";
import gplay from "google-play-scraper";
import { redact } from "../lib/clean.ts";
import type { Item, Product, Source } from "../lib/types.ts";

const APPS: { product: Product; play: string; ios: string; max: number }[] = [
  { product: "splitwise", play: "com.Splitwise.SplitwiseMobile", ios: "458023433", max: 6000 },
  { product: "gpay", play: "com.google.android.apps.nbu.paisa.user", ios: "1193357041", max: 15000 },
  { product: "phonepe", play: "com.phonepe.app", ios: "1170055821", max: 15000 },
];

// A mix on purpose: app videos draw comments about the app, everyday videos draw comments about people and money.
const SEARCHES = [
  "how to use splitwise", "splitwise app review hindi", "google pay split expense group", "phonepe split bill",
  "goa trip with friends expenses split", "flatmates sharing expenses bangalore",
  "friends not returning money india", "udhaar paise wapas dost",
  "splitwise india", "splitwise alternative india", "trip expense management with friends india",
];

const day = (d: string | number | Date) => new Date(d).toISOString().slice(0, 10);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function productOf(text: string): Product {
  if (/splitwise/i.test(text)) return "splitwise";
  if (/google\s?pay|g\s?pay/i.test(text)) return "gpay";
  if (/phone\s?pe/i.test(text)) return "phonepe";
  return "general";
}

async function json(url: string, init?: RequestInit) {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).host}: ${(await res.text()).slice(0, 160)}`);
  return res.json();
}

// Google Play does not say which country a review came from, so these are not India-only.
async function playStore(): Promise<Item[]> {
  const out: Item[] = [];
  await Promise.all(APPS.map(async (app) => {
    for (const lang of ["en", "hi"]) {
      let token: string | undefined;
      let got = 0;
      do {
        const page = await gplay.reviews({
          appId: app.play, lang, country: "in", sort: 2 /* newest */, num: 150, paginate: true, nextPaginationToken: token,
        } as Parameters<typeof gplay.reviews>[0]);
        for (const r of page.data) {
          if (!r.text) continue;
          out.push({
            id: `play-${r.id}`, source: "play_store", product: app.product, date: day(r.date), rating: r.score,
            text: redact(r.text), url: `https://play.google.com/store/apps/details?id=${app.play}&reviewId=${r.id}`,
          });
        }
        got += page.data.length;
        token = page.nextPaginationToken ?? undefined;
        if (page.data.length === 0) break;
        await sleep(200);
      } while (token && got < app.max);
      console.log(`  play_store ${app.product} ${lang}: ${got}`);
    }
  }));
  return out;
}

// Apple's public feed for India: at most 500 reviews per app, all from the India store.
// It sometimes answers with an empty page (all of them on 24 Dec 2026), so an empty page is tried again.
async function appStore(): Promise<Item[]> {
  const out: Item[] = [];
  for (const app of APPS) {
    let got = 0;
    for (let page = 1; page <= 10; page++) {
      let entries = [];
      for (let attempt = 0; attempt < 3 && entries.length === 0; attempt++) {
        if (attempt) await sleep(1000);
        const data = await json(`https://itunes.apple.com/in/rss/customerreviews/page=${page}/id=${app.ios}/sortby=mostrecent/json`);
        entries = [data?.feed?.entry ?? []].flat().filter((e) => e["im:rating"]);
      }
      for (const e of entries) {
        out.push({
          id: `ios-${e.id.label}`, source: "app_store", product: app.product, date: day(e.updated.label),
          rating: Number(e["im:rating"].label), text: redact(`${e.title.label}. ${e.content.label}`),
          url: `https://apps.apple.com/in/app/id${app.ios}?see-all=reviews`,
        });
      }
      got += entries.length;
      if (entries.length === 0) break;
      await sleep(300);
    }
    console.log(`  app_store ${app.product}: ${got}`);
  }
  return out;
}

// Official YouTube Data API: search for videos, then read their top-level comments.
async function youtube(): Promise<Item[]> {
  const api = (path: string, params: Record<string, string>) => {
    const headers: Record<string, string> = {};
    if (process.env.YOUTUBE_API_KEY) headers["x-goog-api-key"] = process.env.YOUTUBE_API_KEY;
    return json(`https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams(params)}`, { headers });
  };
  const videos = new Map<string, string>();
  for (const q of SEARCHES) {
    const r = await api("search", { part: "snippet", type: "video", regionCode: "IN", maxResults: "10", q });
    for (const v of r.items) videos.set(v.id.videoId, v.snippet.title);
  }
  const out: Item[] = [];
  for (const [videoId, title] of videos) {
    let pageToken = "";
    for (let p = 0; p < 2; p++) {
      let r;
      try {
        r = await api("commentThreads", { part: "snippet", videoId, maxResults: "100", textFormat: "plainText", ...(pageToken && { pageToken }) });
      } catch (e) {
        if (/commentsDisabled|disabled comments/i.test((e as Error).message)) break;
        throw e;
      }
      for (const c of r.items) {
        const s = c.snippet.topLevelComment.snippet;
        out.push({
          id: `yt-${c.id}`, source: "youtube", product: productOf(`${s.textDisplay} ${title}`), date: day(s.publishedAt),
          rating: null, text: redact(s.textDisplay), url: `https://www.youtube.com/watch?v=${videoId}&lc=${c.id}`,
        });
      }
      pageToken = r.nextPageToken ?? "";
      if (!pageToken) break;
    }
  }
  console.log(`  youtube: ${out.length} comments from ${videos.size} videos`);
  return out;
}

// Official Reddit API only. Reddit asks apps to be approved first, so this needs its own id and secret.
async function reddit(): Promise<Item[]> {
  const { REDDIT_CLIENT_ID: id, REDDIT_CLIENT_SECRET: secret } = process.env;
  if (!id || !secret) throw new Error("needs an approved Reddit API app (REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET)");
  const agent = { "User-Agent": "expense-discovery-engine/1.0" };
  const { access_token } = await json("https://www.reddit.com/api/v1/access_token", {
    method: "POST", body: new URLSearchParams({ grant_type: "client_credentials" }),
    headers: { ...agent, Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}` },
  });
  const out: Item[] = [];
  for (const sub of ["india", "personalfinanceindia", "IndiaInvestments", "bangalore", "mumbai", "delhi", "Indian_Academia", "TwoXIndia"]) {
    for (const q of ["splitwise", "flatmate expenses", "friends owe money trip"]) {
      const r = await json(`https://oauth.reddit.com/r/${sub}/search?${new URLSearchParams({ q, restrict_sr: "1", limit: "100" })}`, {
        headers: { ...agent, Authorization: `Bearer ${access_token}` },
      });
      for (const { data: p } of r.data.children) {
        const text = `${p.title}. ${p.selftext ?? ""}`;
        out.push({
          id: `rd-${p.id}`, source: "reddit", product: productOf(text), date: day(p.created_utc * 1000), rating: null,
          text: redact(text), url: `https://www.reddit.com${p.permalink}`,
        });
      }
      await sleep(700);
    }
  }
  return out;
}

// Hacker News public search API. Mostly not India, so it is only a comparison group.
async function hackerNews(): Promise<Item[]> {
  const out: Item[] = [];
  for (let page = 0; page < 5; page++) {
    const r = await json(`https://hn.algolia.com/api/v1/search?query=splitwise&tags=comment&hitsPerPage=100&page=${page}`);
    for (const h of r.hits) {
      const text = String(h.comment_text ?? "").replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&#x2F;/g, "/").replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/&amp;/g, "&");
      out.push({
        id: `hn-${h.objectID}`, source: "hacker_news", product: "splitwise", date: day(h.created_at), rating: null,
        text: redact(text), url: `https://news.ycombinator.com/item?id=${h.objectID}`,
      });
    }
    if (r.hits.length < 100) break;
  }
  return out;
}

const COLLECTORS: Partial<Record<Source, () => Promise<Item[]>>> = {
  play_store: playStore, app_store: appStore, youtube, reddit, hacker_news: hackerNews,
};

const asked = process.argv.slice(2) as Source[];
mkdirSync("data/raw", { recursive: true });
let failed = false;
for (const [name, run] of Object.entries(COLLECTORS)) {
  if (asked.length && !asked.includes(name as Source)) continue;
  try {
    const items = await run();
    if (!items.length) throw new Error("no posts came back");
    writeFileSync(`data/raw/${name}.jsonl`, items.map((i) => JSON.stringify(i)).join("\n") + "\n");
    console.log(`${name}: saved ${items.length}`);
  } catch (e) {
    failed = true;
    console.log(`${name}: NOT collected. ${(e as Error).message}`);
  }
}
if (failed) process.exitCode = 1;
