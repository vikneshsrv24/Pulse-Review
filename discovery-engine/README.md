# Discovery engine: why do shared expenses stay open?

Part 1 of the graduation project. It builds on Review Pulse (the Groww project in the folder above), which is unchanged.

| Step | What happens | Why |
|---|---|---|
| 1. Collect | `npm run collect` reads public posts about Splitwise, Google Pay and PhonePe | One person's story isn't enough |
| 2. Filter | `npm run filter` removes duplicates and posts that aren't about shared expenses | Most payment-app reviews are about failed payments |
| 3. Tag | Not built yet: the product decisions come first | So reasons can be counted |
| 4. Compare | Not built yet | To choose one problem |
| 5. Check | Not built yet | AI makes mistakes, so it is tested against hand labels |

## Limits to remember

- Google Play doesn't say which country a review came from. So Play Store reviews are not India-only.
- Apple's public review feed for India came back empty for all three apps on 24 Dec 2026, so there are no App Store reviews.
- Reddit needs an approved API app. YouTube needs a free API key. Neither is collected yet.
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
