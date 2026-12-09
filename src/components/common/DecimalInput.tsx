// A number field that keeps what was typed while it has focus. Binding an input straight to
// Number(value) loses the decimal point as it is typed ("2." becomes 2, so 2.5 turns into 25).
import { useState, type InputHTMLAttributes } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type" | "inputMode"> & {
  value: number | null | undefined;
  /** null while the field is empty. */
  onValueChange: (next: number | null) => void;
  /** Digits allowed after the point; 0 = whole numbers only. */
  decimals?: number;
  /** Show the placeholder instead of 0. */
  blankZero?: boolean;
};

export default function DecimalInput({ value, onValueChange, decimals = 2, blankZero = false, onBlur, ...rest }: Props) {
  const current = value ?? null;
  const [typed, setTyped] = useState<{ text: string; value: number | null } | null>(null);
  const settled = current === null || (blankZero && current === 0) ? "" : String(current);
  // The typed text stays only while it still stands for the value (a "Full" button or a reload wins).
  const keep = typed !== null && (typed.value === current || (typed.value === null && !current));
  const allowed = decimals > 0 ? new RegExp(`^\\d*(\\.\\d{0,${decimals}})?$`) : /^\d*$/;
  return (
    <input {...rest} inputMode={decimals > 0 ? "decimal" : "numeric"} value={keep ? typed.text : settled}
      onChange={(e) => {
        const text = e.target.value.replace(/,/g, "");
        if (!allowed.test(text)) return;
        const next = text === "" || text === "." ? null : Number(text);
        setTyped({ text, value: next });
        onValueChange(next);
      }}
      onBlur={(e) => { setTyped(null); onBlur?.(e); }} />
  );
}
