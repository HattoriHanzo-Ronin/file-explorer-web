import type { ApiError } from "./api-error";

export type UserRole = "ADMIN" | "FTP" | "NET";

export interface LoginRequest {
    readonly username: string;
    readonly password: string;
}

/** Authenticated user and granted roles, matching File Explorer */
export interface AuthUser {
    readonly id: string;
    readonly username: string;
    readonly roles: UserRole[];
    readonly scope?: UserRole[];
}

/** Browser authentication response; authentication tokens remain in HttpOnly cookies */
export interface LoginResponse {
    readonly user: AuthUser;
}

export type RefreshTokenResponse = LoginResponse;

export interface CsrfToken {
    readonly token: string;
    readonly headerName: string;
    readonly parameterName: string;
}

/** Login outcome retaining the gateway failure for the form */
export type LoginResult = { readonly success: true } | { readonly success: false; readonly error: ApiError };

/** Session restoration outcome retaining gateway or invalidation failures */
export type SessionRestoreResult = { readonly success: true } | { readonly success: false; readonly error?: ApiError };

export interface SessionRestoreParams {
    readonly requestRevision?: number;
}
