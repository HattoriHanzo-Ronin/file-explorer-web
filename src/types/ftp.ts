import type { RemoteDirectoryOperationResult, RemoteMoveOperationResult } from "./file-operations";

export type FtpEntryType = "DIR" | "FILE";

/** File or directory returned by the remote API */
export interface FtpEntry {
    readonly name: string;
    readonly type: FtpEntryType;
    readonly supportsThumbnail?: boolean;
}

interface FtpDirectoryRequest {
    readonly dir?: string;
}

export interface ThumbnailRequest extends FtpDirectoryRequest {
    readonly name: string;
}

export type ThumbnailStatus = "AVAILABLE" | "UNAVAILABLE" | "PENDING";

export interface CreateDirectoryRequest extends FtpDirectoryRequest {
    readonly name: string;
}

export interface MoveEntriesRequest extends FtpDirectoryRequest {
    readonly entries: FtpEntry[];
    readonly destination: string;
}

export type CopyEntriesRequest = MoveEntriesRequest;

export interface RenameEntryRequest extends FtpDirectoryRequest {
    readonly entry: FtpEntry;
    readonly newName: string;
}

export interface DeleteEntriesRequest extends FtpDirectoryRequest {
    readonly entries: FtpEntry[];
}

export type GetDirectoryResponse = RemoteDirectoryOperationResult;
export type CreateDirectoryResponse = RemoteDirectoryOperationResult;
export type MoveEntriesResponse = RemoteMoveOperationResult;
export type CopyEntriesResponse = RemoteDirectoryOperationResult;
export type RenameEntryResponse = RemoteDirectoryOperationResult;
export type DeleteEntriesResponse = RemoteDirectoryOperationResult;
