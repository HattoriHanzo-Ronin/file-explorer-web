import type { PropsWithChildren } from "react";
import type { ApiError } from "./api-error";

export type ListViewMode = "LIST" | "SMALL_ICONS" | "LARGE_ICONS";
export type NotificationTone = "info" | "success" | "error";

export interface MessageParams extends Partial<ApiError> {
    readonly message: string;
    readonly tone?: NotificationTone;
}

export interface NotificationMessage extends MessageParams {
    readonly id: number;
}

export type DialogProps = PropsWithChildren<{
    readonly visible: boolean;
    readonly acceptDisabled?: boolean;
    readonly title: string;
    readonly onCancel?: () => void;
    readonly onAccept: () => void;
    readonly acceptText?: string;
}>;

export interface LoadingIndicatorProps {
    readonly label?: string;
}
