import { forwardRef, useState } from "react";

/**
 * The one-time code, shown as a row of boxes, one digit each.
 *
 * Under the boxes there is ONE real text field, stretched over the whole row
 * and made invisible. The boxes only draw what that field holds. Six separate
 * fields look the same but break things people rely on:
 *
 *   - Pasting "123456" lands in one box, unless every box re-implements paste.
 *   - The phone's "From Mail: 123456" suggestion above the keyboard
 *     (autocomplete="one-time-code") fills one field, not six.
 *   - A screen reader announces six unlabelled fields instead of one "Code".
 *
 * With one field, typing, paste, autofill, backspace and select-all all work
 * the way the browser already does them. There is deliberately no maxLength:
 * it would cut a pasted "Your code: 123456" to its first six characters
 * before the digits could be picked out of it. The caret is kept at the end so the
 * highlighted box is always the one the next digit goes into.
 */
const CodeBoxes = forwardRef(function CodeBoxes(
	{ id, value, onChange, length = 6, invalid = false, describedBy, disabled = false, autoFocus = false },
	ref
) {
	const [focused, setFocused] = useState(false);
	const active = Math.min(value.length, length - 1);

	// Keep the caret after the last digit: clicking a middle box, or the arrow
	// keys, would otherwise put it where the boxes can't show it.
	const toEnd = (e) => {
		const el = e.currentTarget;
		const end = el.value.length;
		if (el.selectionStart !== end || el.selectionEnd !== end) el.setSelectionRange(end, end);
	};

	return (
		<div className="relative mt-1.5">
			<input
				id={id}
				ref={ref}
				type="text"
				inputMode="numeric"
				autoComplete="one-time-code"
				pattern="[0-9]*"
				autoFocus={autoFocus}
				disabled={disabled}
				value={value}
				onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, length))}
				onFocus={() => setFocused(true)}
				onBlur={() => setFocused(false)}
				onSelect={toEnd}
				onKeyUp={toEnd}
				aria-invalid={invalid ? "true" : undefined}
				aria-describedby={describedBy}
				// Invisible but still the thing you click, type into and tab to.
				className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
			/>
			<div aria-hidden="true" className="grid gap-2 sm:gap-2.5" style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}>
				{Array.from({ length }, (_, i) => {
					const digit = value[i] ?? "";
					const current = focused && i === active;
					return (
						<div
							key={i}
							data-filled={digit ? "true" : undefined}
							className={`code-box flex aspect-[5/6] max-h-16 items-center justify-center rounded-xl border bg-white text-[24px] font-semibold tabular-nums text-slate-900 transition-[border-color,box-shadow] duration-150 ${
								invalid
									? "border-red-300"
									: current
										? "border-measured shadow-[0_0_0_3px_rgba(43,78,216,0.18)]"
										: digit
											? "border-slate-400"
											: "border-slate-300"
							}`}
						>
							{digit}
							{current && !digit ? <span className="code-caret h-7 w-[2px] rounded-full bg-measured" /> : null}
						</div>
					);
				})}
			</div>
		</div>
	);
});

export default CodeBoxes;
