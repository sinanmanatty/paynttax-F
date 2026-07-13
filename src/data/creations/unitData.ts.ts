import type { Unit } from "../types/creationTable";

export const unitData: Unit[] = [
  {
    id: 1,
    name: "Millilitre",
    short: "Mltr",
    parent: "--",
    conversion: "1",
    category: "VOLUME",
  },
  {
    id: 2,
    name: "Sq.Inch",
    short: "Sq.Inch",
    parent: "Sq.Centimetre",
    conversion: "6.452 Sq.Cm",
    category: "AREA",
  },
  {
    id: 3,
    name: "Number",
    short: "Nos",
    parent: "--",
    conversion: "1",
    category: "QUANTITY",
  },
  {
    id: 4,
    name: "Dozen",
    short: "Doz",
    parent: "Number",
    conversion: "12 Nos",
    category: "QUANTITY",
  },
];
