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
