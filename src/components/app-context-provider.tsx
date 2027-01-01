import { createContext, useContext, useState } from "react";
import type { PropsWithChildren } from "react";
import type { AppContextType, AppStateContextType } from "../types/context";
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
    const value: AppStateContextType = {
        viewMode,
        setViewMode,
        isLoading,
        setIsLoading,
        isAuthenticated,
        setIsAuthenticated
    };

    return (
        <APP_STATE_CONTEXT.Provider value={value}>
            <NotificationProvider>
                <OperationProvider>{props.children}</OperationProvider>
            </NotificationProvider>
        </APP_STATE_CONTEXT.Provider>
    );
}
