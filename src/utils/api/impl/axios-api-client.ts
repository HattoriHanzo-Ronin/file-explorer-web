import { isAxiosError } from "axios";
import type { AxiosInstance, AxiosResponse } from "axios";
import API_PATHS from "../../../config/api-paths.ts";
import { API_CONFIG, API_ERRORS } from "../../../config/api.ts";
import type ApiClient from "../api-client.ts";
import type ApiClientDependencies from "../../../types/api/api-client.ts";
import type { ApiError, ApiValidationErrorDetail } from "../../../types/api-error.ts";
import type { ApiResponse } from "../../../types/api-response.ts";
import type { CsrfToken, LoginRequest, LoginResponse, RefreshTokenResponse } from "../../../types/auth.ts";
import type { RemoteDirectoryOperationResult } from "../../../types/file-operations.ts";
import type {
    CopyEntriesRequest,
    CreateDirectoryRequest,
    DeleteEntriesRequest,
    FtpEntry,
    MoveEntriesRequest,
    MoveEntriesResponse,
    RenameEntryRequest,
    ThumbnailRequest,
    ThumbnailStatus
} from "../../../types/ftp.ts";
import type { UpdatePasswordRequest, UpdateUsernameRequest, UpdateUsernameResponse } from "../../../types/users.ts";

const { AUTH, REFRESH, CSRF, USERS, PASSWORD, FTP, THUMBNAIL, MKDIR, COPY, MOVE, RENAME } = API_PATHS;
const { REQUEST_TIMEOUT_MS, AUTH_TIMEOUT_MS } = API_CONFIG;
const { NETWORK, HTTP, INVALID_RESPONSE, CANCELLED } = API_ERRORS;

/**
 * Cookie-authenticated HTTP client for the public Spring gateway
 *
 * @author HattoriHanzo-Ronin
 */
export default class AxiosApiClient implements ApiClient {
    private readonly httpClient: ApiClientDependencies<AxiosInstance>["httpClient"];
    private csrfRequest: Promise<CsrfToken> | undefined;

    constructor(dependencies: ApiClientDependencies<AxiosInstance>) {
        const { httpClient } = dependencies;
        this.httpClient = httpClient;
        httpClient.defaults.withCredentials = true;
        httpClient.defaults.timeout = REQUEST_TIMEOUT_MS;
        httpClient.defaults.headers.common.Accept = "application/json";
        httpClient.interceptors.request.use(async (config) => {
            const method = config.method?.toUpperCase() ?? "GET";
            if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
                const { headerName, token } = await this.getCsrf();
                config.headers.set(headerName, token);
            }

            return config;
        });
    }

    login(request: LoginRequest) {
        return this.executeRequest(async () => {
            const { data } = await this.httpClient.post<LoginResponse>(AUTH, request, { timeout: AUTH_TIMEOUT_MS });
            return data;
        });
    }

    refreshToken() {
        return this.executeRequest(async () => {
            const { data } = await this.httpClient.post<RefreshTokenResponse>(REFRESH, undefined, {
                timeout: AUTH_TIMEOUT_MS
            });
            return data;
        });
    }

    logout() {
        return this.executeRequest(async () => {
            await this.httpClient.delete<void>(AUTH);
            this.csrfRequest = undefined;
        });
    }

    updateUsername(request: UpdateUsernameRequest) {
        return this.executeRequest(async () => {
            const { data } = await this.httpClient.put<UpdateUsernameResponse>(USERS, {
                ...request,
                username: request.username.trim()
            });
            return data;
        });
    }

    updatePassword(request: UpdatePasswordRequest) {
        return this.executeRequest(async () => {
            await this.httpClient.patch<void>(PASSWORD, request);
        });
    }

    getDirectory(dir?: string) {
        return this.executeRequest(async () => {
            const response = await this.httpClient.get<unknown>(FTP, { params: { dir: this.normalizeDir(dir) } });
            return this.readDirectory(response);
        });
    }

    getThumbnailStatus(request: ThumbnailRequest) {
        return this.executeRequest<ThumbnailStatus>(async () => {
            const { dir, name } = request;
            const { status, headers } = await this.httpClient.head(`${THUMBNAIL}/${encodeURIComponent(name)}`, {
                params: { dir: this.normalizeDir(dir) },
                validateStatus: (value) => [200, 204, 404].includes(value)
            });
            if (status === 404) {
                return "PENDING";
            }

            if (status === 204) {
                return "UNAVAILABLE";
            }

            const contentType = headers["content-type"];
            return typeof contentType === "string" && contentType.startsWith("image/webp")
                ? "AVAILABLE"
                : "UNAVAILABLE";
        });
    }

    createDirectory(request: CreateDirectoryRequest) {
        return this.executeRequest(async () => {
            const response = await this.httpClient.post<unknown>(MKDIR, {
                ...request,
                dir: this.normalizeDir(request.dir)
            });
            return this.readDirectory(response);
        });
    }

    copyEntries(request: CopyEntriesRequest) {
        return this.executeRequest(async () => {
            const response = await this.httpClient.post<unknown>(COPY, {
                ...request,
                dir: this.normalizeDir(request.dir),
                destination: this.normalizeDir(request.destination)
            });
            return this.readDirectory(response);
        });
    }

    moveEntries(request: MoveEntriesRequest) {
        if (this.normalizeDir(request.dir) === this.normalizeDir(request.destination)) {
            return Promise.resolve<ApiResponse<MoveEntriesResponse>>({
                success: false,
                error: { code: "INVALID_DESTINATION", message: "El directorio de origen y destino es el mismo" }
            });
        }

        return this.executeRequest(async () => {
            const { data, headers } = await this.httpClient.post<unknown>(MOVE, {
                ...request,
                dir: this.normalizeDir(request.dir),
                destination: this.normalizeDir(request.destination)
            });
            if (data === null || typeof data !== "object" || !("origin" in data) || !("destination" in data)) {
                throw new Error("Invalid move response");
            }

            return {
                origin: {
                    entries: this.readEntries(data.origin),
                    version: this.readVersion(headers, "origin-version")
                },
                destination: {
                    entries: this.readEntries(data.destination),
                    version: this.readVersion(headers, "destination-version")
                }
            };
        });
    }

    renameEntry(request: RenameEntryRequest) {
        return this.executeRequest(async () => {
            const response = await this.httpClient.post<unknown>(RENAME, {
                ...request,
                dir: this.normalizeDir(request.dir)
            });
            return this.readDirectory(response);
        });
    }

    deleteEntries(request: DeleteEntriesRequest) {
        return this.executeRequest(async () => {
            const response = await this.httpClient.delete<unknown>(FTP, {
                data: { ...request, dir: this.normalizeDir(request.dir) }
            });
            return this.readDirectory(response);
        });
    }

    private getCsrf(): Promise<CsrfToken> {
        this.csrfRequest ??= this.httpClient
            .get<unknown>(CSRF, { timeout: AUTH_TIMEOUT_MS })
            .then(({ data }) => {
                if (
                    data === null ||
                    typeof data !== "object" ||
                    !("token" in data) ||
                    typeof data.token !== "string" ||
                    !data.token ||
                    !("headerName" in data) ||
                    typeof data.headerName !== "string" ||
                    !data.headerName ||
                    !("parameterName" in data) ||
                    typeof data.parameterName !== "string"
                ) {
                    throw new Error("Invalid CSRF response");
                }

                const { token, headerName, parameterName } = data;
                return { token, headerName, parameterName };
            })
            .catch((failure: unknown) => {
                this.csrfRequest = undefined;
                throw failure;
            });
        return this.csrfRequest;
    }

    private normalizeDir(dir?: string): string | undefined {
        return dir?.trim() ? dir : undefined;
    }

    private readDirectory(response: AxiosResponse<unknown>): RemoteDirectoryOperationResult {
        const { data, headers } = response;
        return { entries: this.readEntries(data), version: this.readVersion(headers) };
    }

    private readVersion(headers: AxiosResponse<unknown>["headers"], name = "data-version"): string {
        const version = headers[name];
        if (typeof version !== "string") {
            throw new Error("Directory response is missing its version");
        }

        return version;
    }

    private readEntries(value: unknown): FtpEntry[] {
        if (!Array.isArray(value) || !value.every(this.isFtpEntry)) {
            throw new Error("Invalid directory entries");
        }

        return value;
    }

    private isFtpEntry(value: unknown): value is FtpEntry {
        return (
            value !== null &&
            typeof value === "object" &&
            "name" in value &&
            typeof value.name === "string" &&
            "type" in value &&
            (value.type === "DIR" || value.type === "FILE") &&
            (!("supportsThumbnail" in value) ||
                value.supportsThumbnail === undefined ||
                typeof value.supportsThumbnail === "boolean")
        );
    }

    private async executeRequest<T>(request: () => Promise<T>): Promise<ApiResponse<T>> {
        try {
            return { success: true, data: await request() };
        } catch (failure) {
            if (isAxiosError<unknown>(failure)) {
                const { response, code } = failure;
                if (response) {
                    const { data, status } = response;
                    if (status === 403) {
                        this.csrfRequest = undefined;
                    }

                    const error = this.readApiError(data) ?? ([502, 503, 504].includes(status) ? NETWORK : HTTP);
                    return { success: false, error: { ...error, status } };
                }

                return { success: false, error: code === "ERR_CANCELED" ? CANCELLED : NETWORK };
            }

            return { success: false, error: this.readApiError(failure) ?? INVALID_RESPONSE };
        }
    }

    private readApiError(body: unknown): ApiError | undefined {
        let value = body;
        if (typeof value === "string") {
            try {
                value = JSON.parse(value);
            } catch {
                return undefined;
            }
        }

        if (
            value === null ||
            typeof value !== "object" ||
            !("code" in value) ||
            typeof value.code !== "string" ||
            !("message" in value) ||
            typeof value.message !== "string"
        ) {
            return undefined;
        }

        const { code, message } = value;
        const details = "details" in value ? value.details : undefined;
        if (Array.isArray(details)) {
            return { code, message, details: details.filter(this.isValidationDetail) };
        }

        return this.isValidationDetail(details) ? { code, message, details } : { code, message };
    }

    private isValidationDetail(value: unknown): value is ApiValidationErrorDetail {
        return (
            value !== null &&
            typeof value === "object" &&
            "message" in value &&
            typeof value.message === "string" &&
            (!("field" in value) || value.field === undefined || typeof value.field === "string")
        );
    }
}
