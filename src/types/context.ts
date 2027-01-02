import type AuthManager from "../utils/auth/auth-manager";
import type { AuthUser } from "./auth";
import type { ApiError } from "./api-error";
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
    readonly user: AuthUser | null;
    readonly setUser: Dispatch<SetStateAction<AuthUser | null>>;
    readonly isRestoring: boolean;
    readonly setIsRestoring: Dispatch<SetStateAction<boolean>>;
    readonly sessionError: ApiError | null;
    readonly setSessionError: Dispatch<SetStateAction<ApiError | null>>;
    readonly isAuthenticated: boolean;
    readonly setIsAuthenticated: Dispatch<SetStateAction<boolean>>;
}

export type AppContextType = AppStateContextType;

export interface OperationContextType {
    readonly authManager: AuthManager;
    readonly loadingManager: LoadingManager;
    readonly executeApiRequest: ExecuteApiRequest;
}

export interface NotificationContextValue {
    readonly showMessage: (params: MessageParams) => void;
}
