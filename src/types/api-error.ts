import type { ResponseError, ValidationErrorDetail } from "./response";

export type ApiValidationErrorDetail = ValidationErrorDetail;

/** API failure with its original validation details and optional HTTP status */
export interface ApiError extends ResponseError {
    readonly status?: number;
    readonly details?: ApiValidationErrorDetail | ApiValidationErrorDetail[];
}
