import { createContext, useContext, useState } from "react";
import type { PropsWithChildren } from "react";
import type { AppContextType, AppStateContextType } from "../types/context";
import type { AuthUser } from "../types/auth";
import type { ApiError } from "../types/api-error";
import type { ListViewMode } from "../types/ui";
import NotificationProvider from "./notification-provider";
import OperationProvider from "./operation-provider";

const APP_STATE_CONTEXT = createContext<AppStateContextType | null>(null);

export function useAppStateContext(): AppStateContextType {
    const context = useContext(APP_STATE_CONTEXT);
    if (context === null) {
        throw new Error("useAppStateContext requires AppContextProvider");
    }

    return context;
}

export function useAppContext(): AppContextType {
    return useAppStateContext();
}

export default function AppContextProvider(props: PropsWithChildren) {
    const [viewMode, setViewMode] = useState<ListViewMode>("LARGE_ICONS");
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
    const [user, setUser] = useState<AuthUser | null>(null);
    const [isRestoring, setIsRestoring] = useState<boolean>(true);
    const [sessionError, setSessionError] = useState<ApiError | null>(null);
    const value: AppStateContextType = {
        viewMode,
        setViewMode,
        isLoading,
        setIsLoading,
        isAuthenticated,
        setIsAuthenticated,
        user,
        setUser,
        isRestoring,
        setIsRestoring,
        sessionError,
        setSessionError
    };

    return (
        <APP_STATE_CONTEXT.Provider value={value}>
            <NotificationProvider>
                <OperationProvider>{props.children}</OperationProvider>
            </NotificationProvider>
        </APP_STATE_CONTEXT.Provider>
    );
}
