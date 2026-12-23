export type MarketplaceRole = "customer" | "dealer" | "admin";

export type Actor = {
  subject: string;
  role: MarketplaceRole;
  demo: boolean;
  accountType?: string;
};
