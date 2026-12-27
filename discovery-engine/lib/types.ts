export type Source = "play_store" | "app_store" | "youtube" | "reddit" | "hacker_news" | "article";
export type Product = "splitwise" | "gpay" | "phonepe" | "general";

// One public post, with no author name kept.
export type Item = {
  id: string;
  source: Source;
  product: Product;
  date: string; // YYYY-MM-DD, or "" when the source does not say
  rating: number | null; // stores only
  text: string;
  url: string;
  voice?: "user" | "writer"; // articles only: a person's own experience, or a writer or expert's view
};

// One step of the journey from "I paid" to "everyone has paid me back". SRV writes these in config/steps.json.
export type Step = { key: string; name: string; meaning: string };

// What the AI records for one post.
export type Tag = {
  id: string;
  relevant: boolean; // says something about sharing or settling money between people
  pricing: boolean; // complains about price, adverts or free limits; counted apart from settling
  outcome: "settled" | "stuck" | "unclear";
  step: string; // a step key, or "none"
  reason: string; // what helped or got in the way, in a few plain words
  group_type: string;
  writer: "paid" | "owes" | "unclear";
  quote: string; // copied word for word from the post
  confidence: "high" | "medium" | "low";
};
export type CheckedTag = Tag & { problems: string[] };
