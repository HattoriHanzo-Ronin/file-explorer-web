import axios from "axios";
import { createContext, useCallback, useContext, useState } from "react";
import type { PropsWithChildren } from "react";
import { API_CONFIG, API_ERRORS } from "../config/api";
import type ApiClient from "../utils/api/api-client";
import AxiosApiClient from "../utils/api/impl/axios-api-client";
import type { ApiRequestOptions, ApiResponse } from "../types/api-response";
import { useNotifications } from "./notification-provider";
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
    const { showMessage } = useNotifications();
    const [apiClient] = useState<ApiClient>(
        () => new AxiosApiClient({ httpClient: axios.create({ baseURL: API_CONFIG.BASE_URL }) })
    );
    const [loadingManager] = useState<LoadingManager>(() => new LoadingManager(setIsLoading));

    const executeApiRequest = useCallback(
        async function executeApi<T>(
            request: (client: ApiClient) => Promise<ApiResponse<T>>,
            options: ApiRequestOptions = {}
        ): Promise<ApiResponse<T>> {
            const { isBackground = false, showError = !isBackground } = options;
            const executeRequest = () => request(apiClient);
            const result = await (isBackground ? executeRequest() : loadingManager.run(executeRequest));
            if (
                !result.success &&
                showError &&
                result.error.code !== API_ERRORS.CANCELLED.code &&
                result.error.message
            ) {
                showMessage({ ...result.error, tone: "error" });
            }

            return result;
        },
        [apiClient, loadingManager, showMessage]
    );

    return (
        <OPERATION_CONTEXT.Provider value={{ loadingManager, executeApiRequest }}>
            {props.children}
        </OPERATION_CONTEXT.Provider>
    );
}
