export interface UpdateUsernameRequest {
    readonly id: string;
    readonly username: string;
}

export interface UpdateUsernameResponse {
    readonly username: string;
}

export interface UpdatePasswordRequest {
    readonly currentPassword: string;
    readonly newPassword: string;
}
