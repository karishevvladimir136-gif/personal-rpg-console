// WIZARD_POLISH_1 item 3: Enter inside a text field never submits a wizard step. In the owner's first real game an
// Enter in a field of the hero's sheet approved the hero (the form's implicit submission), the campaign was made and the
// wizard moved on with no way back. A textarea already takes Enter as a new line; a one-line input takes it as nothing;
// only the step's own button submits (a click, or Enter/Space on the focused button itself).

type EnterTarget = { tagName?: string; type?: string; isContentEditable?: boolean } | null;

/** Whether Enter on this element would submit its form implicitly: an input of any kind but a button (a text, number or
 * date field; a checkbox too — Chromium submits from one). A textarea, a select, a button and anything else are left alone. */
export function enterSubmitsFrom(target: EnterTarget): boolean {
  if (!target || target.tagName?.toUpperCase() !== "INPUT") return false;
  const type = (target.type ?? "text").toLowerCase();
  return !["submit", "button", "image", "reset"].includes(type);
}

/** A form's onKeyDown: Enter in a one-line field does nothing (an IME composition's Enter is left to the IME). */
export function guardEnter(event: { key: string; target: unknown; nativeEvent?: { isComposing?: boolean }; preventDefault: () => void }) {
  if (event.key !== "Enter" || event.nativeEvent?.isComposing) return;
  if (enterSubmitsFrom(event.target as EnterTarget)) event.preventDefault();
}
