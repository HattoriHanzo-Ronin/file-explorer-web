const API_URL: string = import.meta.env?.VITE_API_URL ?? "";

const API_CONFIG = Object.freeze({
    BASE_URL: API_URL.replace(/\/+$/, ""),
    REQUEST_TIMEOUT_MS: 0,
    AUTH_TIMEOUT_MS: 10000
} as const);

const API_ERRORS = Object.freeze({
    NETWORK: { code: "NETWORK_ERROR", message: "No se pudo conectar con el servidor" },
    HTTP: { code: "HTTP_ERROR", message: "No se pudo completar la petición" },
    INVALID_RESPONSE: { code: "INVALID_RESPONSE", message: "La respuesta de la API no es válida" },
    SESSION_INVALIDATED: { code: "SESSION_INVALIDATED", message: "La sesión ha cambiado. Vuelve a intentarlo." },
    CANCELLED: { code: "REQUEST_CANCELLED", message: "Solicitud cancelada" }
} as const);

export { API_CONFIG, API_ERRORS };
