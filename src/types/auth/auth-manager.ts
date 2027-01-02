import type ApiClient from "../../utils/api/api-client";
import type { AppStateContextType } from "../context";

export default interface AuthManagerDependencies {
    readonly apiClient: ApiClient;
    readonly setIsAuthenticated: AppStateContextType["setIsAuthenticated"];
    readonly setUser: AppStateContextType["setUser"];
}
