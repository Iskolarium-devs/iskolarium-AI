export type RewardKey =
  | "BADGE_VERIFIED_SCOUT"
  | "SMART_ALERT_BOOST"
  | "BADGE_GOLD_TORCH"
  | "PIN_FORUM_POST";

export interface RewardCatalogItem {
  key: RewardKey;
  name: string;
  tagline: string;
  description: string;
  cost: number;
  type: "PERMANENT" | "CONSUMABLE";
  badgeLabel?: string;
}

export const REWARDS_CATALOG: RewardCatalogItem[] = [
  {
    key: "BADGE_VERIFIED_SCOUT",
    name: "Verified Scout Badge",
    tagline: "Community Flair",
    description:
      "Displays a Verified Scout badge beside your name across Forum discussions, comments, and Announcement GCs.",
    cost: 100,
    type: "PERMANENT",
    badgeLabel: "Verified Scout",
  },
  {
    key: "SMART_ALERT_BOOST",
    name: "Early-Bird Deadline Alerts",
    tagline: "Smart Reminder Upgrade",
    description:
      "Unlocks 7-day, 3-day, and 24-hour email + in-app deadline alerts for every scholarship you track.",
    cost: 150,
    type: "PERMANENT",
  },
  {
    key: "BADGE_GOLD_TORCH",
    name: "Gold Torch Badge",
    tagline: "Prestige Flair",
    description:
      "Upgrades your profile flair to Gold Torch on the Top Contributors board, Forum posts, and Announcement GCs.",
    cost: 250,
    type: "PERMANENT",
    badgeLabel: "Gold Torch",
  },
  {
    key: "PIN_FORUM_POST",
    name: "Pinned Forum Question (48h)",
    tagline: "Visibility Boost",
    description:
      "Grants 1 Pin Credit to highlight one of your Forum questions at the top of the Community feed for 48 hours.",
    cost: 300,
    type: "CONSUMABLE",
  },
];
