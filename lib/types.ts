/** One line on the receipt that someone ate/drank/bought. Amounts are whole Rupiah. */
export interface Item {
  id: string;
  name: string;
  qty: number;
  /** line total as charged (after item-level discounts / add-ons) */
  total: number;
  note?: string;
}

export type AdjustmentType =
  | "tax"
  | "service"
  | "discount"
  | "delivery"
  | "rounding"
  | "other";

/** Bill-level charge or discount (negative). Shared over people, not assigned. */
export interface Adjustment {
  id: string;
  label: string;
  type: AdjustmentType;
  /** fixed amount; ignored when `percent` is set */
  amount: number;
  /** % of the item subtotal, recomputed when items change */
  percent?: number;
  /** proportional = by what each person ate (tax, service, discounts); equal = same for everyone (delivery) */
  split: "proportional" | "equal";
}

export interface Person {
  id: string;
  name: string;
  color: string;
  /** seed for the buddy avatar (components/Buddy.tsx) */
  avatar?: number;
}

/** itemId → personId → portions (1 = one share; 2 = ate two units of a qty 3 item, …) */
export type Assignments = Record<string, Record<string, number>>;

export interface ReceiptCheck {
  /** total printed on the receipt, if the AI found one */
  printedTotal: number | null;
  printedSubtotal: number | null;
  warnings: string[];
}

export type Step = "home" | "review" | "people" | "assign" | "result";

export interface Bill {
  id: string;
  title: string;
  createdAt: string;
  step: Step;
  /** OCR text the items came from (kept so the user can fix it and re-run the AI) */
  rawText: string;
  items: Item[];
  adjustments: Adjustment[];
  check: ReceiptCheck;
  people: Person[];
  assignments: Assignments;
  paid: Record<string, boolean>;
}

/** What /api/tidy answers with */
export interface TidyResult {
  merchant: string;
  items: { name: string; qty: number; total: number; note?: string }[];
  adjustments: {
    label: string;
    type: AdjustmentType;
    amount: number;
    percent?: number | null;
  }[];
  printedSubtotal: number | null;
  printedTotal: number | null;
  warnings: string[];
  model: string;
  passes: number;
}
