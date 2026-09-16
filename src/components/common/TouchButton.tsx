import type { ButtonHTMLAttributes, ReactNode } from "react";

// Apple HIG / Material minimum touch target: 44x44pt (iOS) / 48x48dp
// (Android) -- 44px is the common floor both guidelines agree on. Applies
// to icon-only action buttons (approve/void/edit/delete) where the visual
// glyph is much smaller than the tappable area needs to be; a 16px icon
// in a 20px box is fine for a mouse cursor, not for a thumb.
//
// min-h/min-w (not h/w) so a button that legitimately needs to be bigger
// (e.g. carries a label alongside the icon) isn't clamped down to 44px --
// this only raises the floor.
//
// 44px below xl keeps tablet controls touch-friendly. Mouse-driven desktop
// tables return to compact controls at xl and above.
export const TOUCH_TARGET_CLASS =
  "inline-flex min-h-11 min-w-11 items-center justify-center xl:min-h-0 xl:min-w-0";

type TouchButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
};

// Wrapper for icon-only admin action buttons (approve/void/merge/edit/
// delete). Use this instead of a bare <button> for anything in a table
// row or action bar that's just an icon -- it enforces the 44x44
// minimum regardless of what className the caller adds, since
// TOUCH_TARGET_CLASS is applied first and any conflicting caller class
// (e.g. a smaller explicit h-6) would only win if it also overrides
// min-h/min-w specifically, which callers shouldn't be doing here.
export default function TouchButton({
  children,
  className = "",
  ...rest
}: TouchButtonProps) {
  return (
    <button className={`${TOUCH_TARGET_CLASS} ${className}`} {...rest}>
      {children}
    </button>
  );
}
