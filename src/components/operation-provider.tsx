import axios from "axios";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { PropsWithChildren } from "react";
import { API_CONFIG, API_ERRORS } from "../config/api";
import type AuthManager from "../utils/auth/auth-manager";
import CookieAuthManager from "../utils/auth/impl/cookie-auth-manager";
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
    const { setIsLoading, setIsAuthenticated, setUser, setSessionError, setIsRestoring } = useAppStateContext();
    const { showMessage } = useNotifications();
    const [apiClient] = useState<ApiClient>(
        () => new AxiosApiClient({ httpClient: axios.create({ baseURL: API_CONFIG.BASE_URL }) })
    );
    const [authManager] = useState<AuthManager>(function createAuthManager() {
        return new CookieAuthManager({ apiClient, setIsAuthenticated, setUser });
    });
    const [loadingManager] = useState<LoadingManager>(() => new LoadingManager(setIsLoading));

    const executeApiRequest = useCallback(
        async function executeApi<T>(
            request: (client: ApiClient) => Promise<ApiResponse<T>>,
            options: ApiRequestOptions = {}
        ): Promise<ApiResponse<T>> {
            const { CANCELLED, SESSION_INVALIDATED } = API_ERRORS;
            const { isBackground = false, showError = !isBackground } = options;
            const executeRequest = () => request(apiClient);
            const runRequest = isBackground ? executeRequest : () => loadingManager.run(executeRequest);
            const revision = authManager.getRevision();
            let result = await runRequest();
            if (!result.success && result.error.status === 401) {
                const restored = await authManager.restoreSessionResult({ requestRevision: revision });
                if (!restored.success && restored.error) {
                    result = { success: false, error: restored.error };
                    if (restored.error.status === 401) {
                        setSessionError(restored.error);
                    }
                }

                if (restored.success) {
                    result = await runRequest();
                    if (!result.success && result.error.status === 401) {
                        authManager.clearSession();
                        setSessionError(result.error);
                    }
                }
            }

            if (
                !result.success &&
                showError &&
                result.error.code !== CANCELLED.code &&
                result.error.code !== SESSION_INVALIDATED.code &&
                result.error.status !== 401 &&
                result.error.message
            ) {
                showMessage({ ...result.error, tone: "error" });
            }

            return result;
        },
        [apiClient, authManager, loadingManager, setSessionError, showMessage]
    );

    useEffect(() => {
        let active = true;
        void authManager
            .restoreSessionResult()
            .then((result) => {
                if (active && !result.success && result.error && result.error.status !== 401) {
                    setSessionError(result.error);
                }
            })
            .catch(() => {
                if (active) {
                    setSessionError(API_ERRORS.INVALID_RESPONSE);
                }
            })
            .finally(() => {
                if (active) {
                    setIsRestoring(false);
                }
            });
        return () => {
            active = false;
        };
    }, [authManager, setIsRestoring, setSessionError]);

    return (
        <OPERATION_CONTEXT.Provider value={{ authManager, loadingManager, executeApiRequest }}>
            {props.children}
        </OPERATION_CONTEXT.Provider>
    );
}
