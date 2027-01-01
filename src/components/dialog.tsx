import { useEffect, useId, useRef } from "react";
import type { DialogProps } from "../types/ui";
import containDialogFocus from "../ui/dialog-focus";
import "../styles/components/dialog.css";

export default function AppDialog(props: DialogProps) {
    const { visible, title, children, onAccept, onCancel, acceptDisabled = false, acceptText = "Aceptar" } = props;
    const dialogRef = useRef<HTMLDialogElement>(null);
    const titleId = useId();

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!visible || dialog === null) {
            return undefined;
        }

        const previousFocus = document.activeElement;
        dialog.showModal();
        return () => {
            dialog.close();
            if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
                previousFocus.focus();
            }
        };
    }, [visible]);

    return (
        <dialog
            ref={dialogRef}
            className="app-dialog"
            onKeyDown={containDialogFocus}
            tabIndex={-1}
            aria-labelledby={titleId}
            onCancel={(event) => {
                event.preventDefault();
                if (onCancel) {
                    onCancel();
                    return;
                }

                if (!acceptDisabled) {
                    onAccept();
                }
            }}
        >
            <div className="dialog-body">
                <h2 id={titleId}>{title}</h2>
                <div className="dialog-content">{children}</div>
            </div>
            <div className="dialog-actions">
                {onCancel && (
                    <button className="button button-secondary" onClick={onCancel} type="button">
                        Cancelar
                    </button>
                )}
                <button className="button button-primary" onClick={onAccept} disabled={acceptDisabled} type="button">
                    {acceptText}
                </button>
            </div>
        </dialog>
    );
}
