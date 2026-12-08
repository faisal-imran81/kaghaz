export const siteConfig = {
  name: "Kaghaz",
  nameUrdu: "کاغذ",
  description:
    "Kaghaz reads Pakistani utility bills and university notices and turns them into due dates, amounts and tasks.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  repo: "https://github.com/faisal-imran81/kaghaz",
} as const;
