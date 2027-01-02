/** Base operation failure */
export interface ResponseError {
    readonly code: string;
    readonly message: string;
}

/** Validation message and its optional associated field */
export interface ValidationErrorDetail {
    readonly field?: string;
    readonly message: string;
}

/** Successful operation response */
export type SuccessResponse<T> = { readonly success: true; readonly data: T };

/** Failed operation response */
export type ErrorResponse<TError extends ResponseError> = { readonly success: false; readonly error: TError };

/** Base operation response */
export type Response<T, TError extends ResponseError> = SuccessResponse<T> | ErrorResponse<TError>;

export interface RequestOptions {
    readonly isBackground?: boolean;
    readonly showError?: boolean;
}
