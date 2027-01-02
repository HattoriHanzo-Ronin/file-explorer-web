import type { Dispatch, SetStateAction } from "react";
import type { ListViewMode, MessageParams } from "./ui";
import type { ExecuteApiRequest } from "./api-response";
import type LoadingManager from "../ui/loading-manager";

/** Shared web application state, following the Android context boundary */
export interface AppStateContextType {
    readonly viewMode: ListViewMode;
    readonly setViewMode: Dispatch<SetStateAction<ListViewMode>>;
    readonly isLoading: boolean;
    readonly setIsLoading: Dispatch<SetStateAction<boolean>>;
    readonly isAuthenticated: boolean;
    readonly setIsAuthenticated: Dispatch<SetStateAction<boolean>>;
}

export type AppContextType = AppStateContextType;

export interface OperationContextType {
    readonly loadingManager: LoadingManager;
    readonly executeApiRequest: ExecuteApiRequest;
}

export interface NotificationContextValue {
    readonly showMessage: (params: MessageParams) => void;
}
