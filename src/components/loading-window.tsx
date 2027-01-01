import type { LoadingIndicatorProps } from "../types/ui";
import { useAppContext } from "./app-context-provider";

export function LoadingIndicator(props: LoadingIndicatorProps) {
    return (
        <span className="loading-indicator" role="status">
            <span className="spinner" aria-hidden="true" />
            {props.label ?? "Cargando…"}
        </span>
    );
}

export default function LoadingWindow() {
    const { isLoading } = useAppContext();
    if (!isLoading) {
        return null;
    }

    return (
        <div className="loading-window">
            <LoadingIndicator label="Operación en curso…" />
        </div>
    );
}
