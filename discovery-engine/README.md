# Discovery engine: why do shared expenses stay open?

Part 1 of the graduation project. It builds on Review Pulse (the Groww project in the folder above), which is unchanged.

| Step | What happens | Why |
|---|---|---|
| 1. Collect | `npm run collect` reads public posts about Splitwise, Google Pay and PhonePe | One person's story isn't enough |
| 2. Filter | `npm run filter` removes duplicates and posts that aren't about shared expenses | Most payment-app reviews are about failed payments |
| 3. Tag | `npm run tag` asks Gemini whether settling worked, at which step it stopped and why | So reasons can be counted |
| 4. Compare | `npm run publish-results` counts the tags and writes the file the website shows | To see which step loses the most people |
| 5. Check | A person labels the 20 posts in `data/golden-items.jsonl`, and `lib/agreement.ts` compares | AI makes mistakes |

Two reports can be published from the same comments:

- Report 1 (`npm run publish-results`) keeps complaints about price, adverts and free limits apart from settling.
- Report 2 (`npm run tag -- limits`, then `npm run publish-results -- limits`) counts a free limit that stops people adding an expense as stuck at "Split it". It uses `data/golden-labels-report-2.jsonl`, where 6 of the 20 labels were changed after seeing the AI's answers, so its agreement score is not independent.

The journey steps live in `config/steps.json`. Tagging refuses to start until they are filled in. The prompt is in `lib/prompt.ts`, and `lib/check.ts` corrects the AI's answers.

## Website

`npm run dev` shows it locally. On Vercel, set the root directory to `discovery-engine` and add `GEMINI_API_KEY`. Without a key the saved results still show.

## Limits to remember

- Google Play doesn't say which country a review came from. So Play Store reviews are not India-only.
- Apple's public feed gives the newest 500 reviews from the India App Store. It was empty on 24 Dec 2026 and worked on 28 Dec 2026, so the collector tries an empty page again.
- Reddit needs an approved API app, so posts are pasted by hand. YouTube comments were collected on 28 Dec 2026: of 1,743, only 31 mentioned splitting, because most were about lending money to friends. Personal loans are left out.
- Google Pay and PhonePe reviews are only the newest 30,000 each. Almost none mention splitting.
- `data/raw/` stays on the collecting computer (19 MB). Run `npm run collect` to rebuild it. Behind a proxy, set `NODE_USE_ENV_PROXY=1`.
- `data/dropped-sample.jsonl` holds 100 filtered-out posts, for checking that the filter isn't losing useful ones.
- Author names are never saved. Emails, phone numbers and UPI IDs are removed from the text.

## Adding posts by hand (Reddit)

Put posts in a text file, separated by a line with only `---`. Leave usernames out.

```
https://www.reddit.com/r/india/comments/...
2026-11-02
The text of the post or comment.
---
```

Then run `npm run paste -- posts.txt` and `npm run filter`. Hand-picked posts show which reasons exist, not how common they are, so they are never mixed into the counts from reviews.

`data/articles.jsonl` works the same way: short quotes from public Indian pages. `voice` says whether it is a person's own experience or a writer's view. Quotes were read through a fetch tool, so check them against the page before using one in the deck.
