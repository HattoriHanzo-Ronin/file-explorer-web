import type { KeyboardEvent } from "react";

const FOCUSABLE_ELEMENTS =
    'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function containDialogFocus(event: KeyboardEvent<HTMLDialogElement>): void {
    const { key, shiftKey, currentTarget } = event;
    if (key !== "Tab") {
        return;
    }

    const elements = Array.from(currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE_ELEMENTS)).filter(
        function (element) {
            return element.getClientRects().length > 0;
        }
    );
    const first = elements.at(0);
    const last = elements.at(-1);
    if (first === undefined || last === undefined) {
        event.preventDefault();
        currentTarget.focus();
        return;
    }

    if (shiftKey && (document.activeElement === first || document.activeElement === currentTarget)) {
        event.preventDefault();
        last.focus();
        return;
    }

    if (!shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
    }
}
