import type { ApiResponse } from "../../types/api-response";
import type { LoginRequest, LoginResult, SessionRestoreParams, SessionRestoreResult } from "../../types/auth";

/**
 * Browser authentication state and session lifecycle
 *
 * @author HattoriHanzo-Ronin
 */
export default interface AuthManager {
    /**
     * Authenticates a user with credentials
     *
     * @param credentials.username Username
     * @param credentials.password Password
     * @returns Login outcome with the original API failure
     */
    login(credentials: LoginRequest): Promise<LoginResult>;

    /**
     * Restores the session through the gateway's refresh cookie
     *
     * @param params.requestRevision Revision of the request requiring renewal
     * @returns Session restoration result
     */
    restoreSessionResult(params?: SessionRestoreParams): Promise<SessionRestoreResult>;

    /**
     * Closes the current session, renewing once if needed
     *
     * @returns Logout outcome
     */
    logout(): Promise<ApiResponse<void>>;

    /**
     * Clears the current authentication session
     */
    clearSession(): void;

    /**
     * Returns the current authentication revision
     *
     * @returns Authentication revision
     */
    getRevision(): number;
}
