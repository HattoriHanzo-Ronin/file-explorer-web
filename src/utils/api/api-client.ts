import type { ApiResponse } from "../../types/api-response";
import type { LoginRequest, LoginResponse, RefreshTokenResponse } from "../../types/auth";
import type {
    CopyEntriesRequest,
    CopyEntriesResponse,
    CreateDirectoryRequest,
    CreateDirectoryResponse,
    DeleteEntriesRequest,
    DeleteEntriesResponse,
    GetDirectoryResponse,
    MoveEntriesRequest,
    MoveEntriesResponse,
    RenameEntryRequest,
    RenameEntryResponse,
    ThumbnailRequest,
    ThumbnailStatus
} from "../../types/ftp";
import type { UpdatePasswordRequest, UpdateUsernameRequest, UpdateUsernameResponse } from "../../types/users";

/**
 * HTTP operations against the public File Explorer API gateway
 *
 * @author HattoriHanzo-Ronin
 */
export default interface ApiClient {
    /**
     * Creates a browser session
     *
     * @param request.username Username
     * @param request.password Password
     * @returns Authenticated user; the gateway manages authentication cookies
     */
    login(request: LoginRequest): Promise<ApiResponse<LoginResponse>>;

    /**
     * Renews the browser session using its HttpOnly refresh cookie
     *
     * @returns Authenticated user
     */
    refreshToken(): Promise<ApiResponse<RefreshTokenResponse>>;

    /**
     * Closes the browser session
     *
     * @returns Logout response
     */
    logout(): Promise<ApiResponse<void>>;

    /**
     * Updates the current username
     *
     * @param request.id User identifier
     * @param request.username New username
     * @returns Updated username
     */
    updateUsername(request: UpdateUsernameRequest): Promise<ApiResponse<UpdateUsernameResponse>>;

    /**
     * Updates the current password
     *
     * @param request.currentPassword Current password
     * @param request.newPassword New password
     * @returns Update response
     */
    updatePassword(request: UpdatePasswordRequest): Promise<ApiResponse<void>>;

    /**
     * Returns the entries in a remote directory
     *
     * @param dir Remote directory, including the Android root sentinel
     * @returns Directory entries and their opaque version
     */
    getDirectory(dir?: string): Promise<ApiResponse<GetDirectoryResponse>>;

    /**
     * Returns remote thumbnail availability
     *
     * @param request.dir Remote directory
     * @param request.name Original file name including its extension
     * @returns Thumbnail status
     */
    getThumbnailStatus(request: ThumbnailRequest): Promise<ApiResponse<ThumbnailStatus>>;

    /**
     * Creates a remote directory
     *
     * @param request.dir Parent directory
     * @param request.name Directory name
     * @returns Updated directory and version
     */
    createDirectory(request: CreateDirectoryRequest): Promise<ApiResponse<CreateDirectoryResponse>>;

    /**
     * Copies remote entries
     *
     * @param request.dir Source directory
     * @param request.entries Entries to copy
     * @param request.destination Destination directory
     * @returns Updated destination directory and version
     */
    copyEntries(request: CopyEntriesRequest): Promise<ApiResponse<CopyEntriesResponse>>;

    /**
     * Moves remote entries
     *
     * @param request.dir Source directory
     * @param request.entries Entries to move
     * @param request.destination Destination directory
     * @returns Updated origin and destination directories with their versions
     */
    moveEntries(request: MoveEntriesRequest): Promise<ApiResponse<MoveEntriesResponse>>;

    /**
     * Renames a remote entry
     *
     * @param request.dir Parent directory
     * @param request.entry Entry to rename
     * @param request.newName New name
     * @returns Updated directory and version
     */
    renameEntry(request: RenameEntryRequest): Promise<ApiResponse<RenameEntryResponse>>;

    /**
     * Deletes remote entries
     *
     * @param request.dir Parent directory
     * @param request.entries Entries to delete
     * @returns Updated directory and version
     */
    deleteEntries(request: DeleteEntriesRequest): Promise<ApiResponse<DeleteEntriesResponse>>;
}
