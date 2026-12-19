// Garment line icons for New Order and the garment master (24x24, drawn with the current text colour).
// A garment with no chosen icon gets one from its name.
export const PATHS: Record<string, string> = {
  shirt: "M9 3 4 5 2 10l4 1.5V21h12v-9.500L22 10l-2-5-5-2-3 3zM12 6v15",
  tshirt: "M9 3 3 6l2 5 2.500-1V21h9V10l2.500 1 2-5-6-3a3 3 0 0 1-6 0z",
  trouser: "M6 3h12l1.500 18h-5L12 9l-2.500 12h-5zM6 6h12",
  shorts: "M5 5h14l1.500 12h-6L12 11l-2.500 6h-6zM5 8h14",
  kurta: "M9 3 5 5 3 12l3 1 1-3-1.500 11h13L17 10l1 3 3-1-2-7-4-2-3 2zM12 5v7",
  dress: "M9 3v4l1.500 4L5 21h14l-5.500-10L15 7V3M10.500 11h3",
  skirt: "M8 4h8v3H8zM8 7 4 20h16L16 7M10 10l-1 10M14 10l1 10",
  saree: "M8 3h5l1 6 5 12H5L8 9zM13 3c4 3 6 8 6 14M8 9h6",
  blouse: "M9 4 4 6l-1 6 4 1 1-3v8h8v-8l1 3 4-1-1-6-5-2c0 4-6 4-6 0z",
  suit: "M9 3 4 5l-1 16h18L20 5l-5-2-3 4zM9 3l1 8 2-4 2 4 1-8M12 13v8",
  robe: "M9 3 6 5 2 16l3 1 2-6-2 10h14l-2-10 2 6 3-1-4-11-3-2c0 3-6 3-6 0z",
  dhoti: "M7 3h10l2 18H5zM6.800 6h10.400M14 6l-4 15M5.400 17.500h13.200",
  bedsheet: "M3 5v15M3 16h18v4M21 16v-4a3 3 0 0 0-3-3h-7v7M5 11h3a1.500 1.500 0 0 1 0 3H5z",
  pillow: "M4 6c5 2 11 2 16 0-2 4-2 8 0 12-5-2-11-2-16 0 2-4 2-8 0-12z",
  blanket: "M4 4h16v13l-3 3H4zM20 17h-3v3M4 9h16M4 13h16",
  curtain: "M3 3h18M5 3v18c4-2 5-9 5-18M19 3v18c-4-2-5-9-5-18",
  towel: "M6 3h12v18H6zM6 15h12M6 18h12",
  shoe: "M3 8h5l3 4 8 2a2.500 2.500 0 0 1 2 2.500V18H3zM3 15h18M11 12l2-2M14 13l2-2",
  bag: "M5 8h14l1 13H4zM9 11V6a3 3 0 0 1 6 0v5",
  tie: "M9 3h6l-2 4 3 10-4 4-4-4 3-10zM11 7h2",
  cap: "M4 15a8 8 0 0 1 16 0zM20 15h2v2H12M12 7V5",
  socks: "M9 3h7v10l-5 7a3.500 3.500 0 0 1-6-4l4-4zM9 7h7",
  jacket: "M8 3 4 5 2 17l3 .500 2-7V21h10V10.500l2 7 3-.500-2-12-4-2-4 3zM12 6v15M9 15h1M14 15h1",
  other: "M12 8V7a2 2 0 1 0-2-2M12 8 3 15.500A1.500 1.500 0 0 0 4 18h16a1.500 1.500 0 0 0 1-2.500z",
};

export const GARMENT_ICON_KEYS = Object.keys(PATHS);

// First match wins, so the more specific names come first ("T-Shirt" before "Shirt").
const BY_NAME: [RegExp, string][] = [
  [/t[\s-]?shirt|polo|kids? wear|vest|banian/, "tshirt"],
  [/salwar|churidar|kurt|sherwani/, "kurta"],
  [/shirt|uniform/, "shirt"],
  [/short|bermuda|boxer/, "shorts"],
  [/trouser|pant|jean|legging|pyjama|pajama/, "trouser"],
  [/saree|sari|dupatta|shawl|stole/, "saree"],
  [/blouse|top/, "blouse"],
  [/skirt|lehenga/, "skirt"],
  [/dress|gown|frock/, "dress"],
  [/abaya|thobe|kandura|robe|burqa|pardha/, "robe"],
  [/dhoti|mundu|lungi/, "dhoti"],
  [/suit|blazer|coat\b|waistcoat/, "suit"],
  [/jacket|sweater|hoodie|jumper|coat/, "jacket"],
  [/pillow|cushion/, "pillow"],
  [/bed|mattress/, "bedsheet"],
  [/blanket|quilt|comforter|duvet|carpet|rug|mat\b/, "blanket"],
  [/curtain|drape/, "curtain"],
  [/towel|napkin|cloth/, "towel"],
  [/shoe|boot|sandal|sneaker|slipper/, "shoe"],
  [/bag|purse|backpack/, "bag"],
  [/\btie\b|necktie/, "tie"],
  [/cap\b|hat\b|helmet/, "cap"],
  [/sock|glove/, "socks"],
];

export function garmentIconKey(garment: { name?: string | null; icon?: string | null }): string {
  if (garment.icon && PATHS[garment.icon]) return garment.icon;
  const name = String(garment.name || "").toLowerCase();
  return BY_NAME.find(([pattern]) => pattern.test(name))?.[1] ?? "other";
}
