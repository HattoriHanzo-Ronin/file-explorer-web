import { createContext, useContext, useState } from "react";
import type { PropsWithChildren } from "react";
import type { OperationContextType } from "../types/context";
import LoadingManager from "../ui/loading-manager";
import { useAppStateContext } from "./app-context-provider";

const OPERATION_CONTEXT = createContext<OperationContextType | null>(null);

export function useOperationContext(): OperationContextType {
    const context = useContext(OPERATION_CONTEXT);
    if (context === null) {
        throw new Error("useOperationContext requires OperationProvider");
    }

    return context;
}

export default function OperationProvider(props: PropsWithChildren) {
    const { setIsLoading } = useAppStateContext();
    const [loadingManager] = useState<LoadingManager>(() => new LoadingManager(setIsLoading));

    return <OPERATION_CONTEXT.Provider value={{ loadingManager }}>{props.children}</OPERATION_CONTEXT.Provider>;
}
