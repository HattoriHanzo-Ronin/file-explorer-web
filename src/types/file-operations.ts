import type { FtpEntry } from "./ftp";

/** Updated contents and version of a remote directory */
export interface RemoteDirectoryOperationResult {
    readonly entries: FtpEntry[];
    readonly version: string;
}

/** Updated origin and destination directories after a move */
export interface RemoteMoveOperationResult {
    readonly origin: RemoteDirectoryOperationResult;
    readonly destination: RemoteDirectoryOperationResult;
}
