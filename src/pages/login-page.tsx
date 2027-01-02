import { useRef, useState } from "react";
import type { SubmitEvent } from "react";
import { Link, Navigate, useLocation } from "react-router";
import NAVIGATION_ROUTES from "../constants/navigation";
import { API_ERRORS } from "../config/api";
import { useAppContext } from "../components/app-context-provider";
import { useOperationContext } from "../components/operation-provider";
import { LoadingIndicator } from "../components/loading-window";
import type { ApiError } from "../types/api-error";
import Icon from "../components/icon";
import "../styles/pages/access-page.css";

function getDestination(state: unknown): string {
    const { FILES, TRANSFERS } = NAVIGATION_ROUTES;
    if (state !== null && typeof state === "object" && "from" in state && typeof state.from === "string") {
        try {
            const destination = new URL(state.from, window.location.origin);
            if (
                destination.origin === window.location.origin &&
                !state.from.includes("\\") &&
                [FILES, TRANSFERS].some((path) => destination.pathname === path)
            ) {
                return `${destination.pathname}${destination.search}${destination.hash}`;
            }
        } catch {
            return FILES;
        }
    }

    return FILES;
}

export default function LoginPage() {
    const { INVALID_RESPONSE, SESSION_INVALIDATED } = API_ERRORS;
    const { isAuthenticated, isRestoring, sessionError, setSessionError } = useAppContext();
    const { authManager } = useOperationContext();
    const { state } = useLocation();
    const [username, setUsername] = useState<string>("");
    const [password, setPassword] = useState<string>("");
    const [showPassword, setShowPassword] = useState<boolean>(false);
    const [pending, setPending] = useState<boolean>(false);
    const [error, setError] = useState<ApiError | null>(null);
    const submitting = useRef<boolean>(false);
    const busy = pending || isRestoring;
    const failure = error ?? sessionError;
    const details =
        failure?.details === undefined ? [] : Array.isArray(failure.details) ? failure.details : [failure.details];
    const usernameErrors = details.filter(({ field }) => field === "username");
    const passwordErrors = details.filter(({ field }) => field === "password");

    async function login(event: SubmitEvent<HTMLFormElement>): Promise<void> {
        event.preventDefault();
        if (submitting.current || isRestoring) {
            return;
        }

        submitting.current = true;
        setPending(true);
        setError(null);
        setSessionError(null);
        try {
            const result = await authManager.login({ username, password });
            setPassword("");
            if (!result.success && result.error.code !== SESSION_INVALIDATED.code) {
                setError(result.error);
            }
        } catch {
            setError(INVALID_RESPONSE);
        } finally {
            submitting.current = false;
            setPending(false);
        }
    }

    async function restoreSession(): Promise<void> {
        if (submitting.current || isRestoring) {
            return;
        }

        submitting.current = true;
        setPending(true);
        setError(null);
        try {
            const result = await authManager.restoreSessionResult();
            setSessionError(!result.success && result.error?.status !== 401 ? (result.error ?? null) : null);
        } catch {
            setError(INVALID_RESPONSE);
        } finally {
            submitting.current = false;
            setPending(false);
        }
    }

    if (isAuthenticated) {
        return <Navigate to={getDestination(state)} replace />;
    }

    return (
        <section className="access-page" aria-labelledby="access-title">
            <div className="access-icon">
                <Icon name="lock" />
            </div>
            <p className="eyebrow">TU ESPACIO REMOTO</p>
            <h1 id="access-title">Todo empieza con una conexión.</h1>
            <p>Accede con tu cuenta de File Explorer.</p>
            {failure && (
                <div className="access-notice" role="alert">
                    <Icon name="info" />
                    <div>
                        {failure.status === 401 && sessionError && (
                            <p>Tu sesión ha caducado. Inicia sesión de nuevo.</p>
                        )}
                        <p>{failure.message}</p>
                        <span className="access-error-code">{failure.code}</span>
                        {details.length > 0 && (
                            <ul>
                                {details.map(function ({ field, message }, index) {
                                    return (
                                        <li key={index}>
                                            {field ? `${field}: ` : ""}
                                            {message}
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                        {sessionError && sessionError.status !== 401 && (
                            <button
                                className="button button-secondary"
                                type="button"
                                disabled={busy}
                                onClick={() => void restoreSession()}
                            >
                                Reintentar sesión
                            </button>
                        )}
                    </div>
                </div>
            )}
            {isRestoring && <LoadingIndicator label="Restaurando sesión…" />}
            <form className="access-form" onSubmit={(event) => void login(event)} aria-busy={busy}>
                <label htmlFor="login-username">Usuario</label>
                <input
                    id="login-username"
                    name="username"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    value={username}
                    disabled={busy}
                    aria-invalid={usernameErrors.length > 0}
                    aria-describedby={usernameErrors.length > 0 ? "username-error" : undefined}
                    onChange={({ currentTarget }) => setUsername(currentTarget.value)}
                />
                {usernameErrors.length > 0 && (
                    <p id="username-error" className="field-error">
                        {usernameErrors.map(({ message }) => message).join(" ")}
                    </p>
                )}
                <label htmlFor="login-password">Contraseña</label>
                <div className="password-field">
                    <input
                        id="login-password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        required
                        value={password}
                        disabled={busy}
                        aria-invalid={passwordErrors.length > 0}
                        aria-describedby={passwordErrors.length > 0 ? "password-error" : undefined}
                        onChange={({ currentTarget }) => setPassword(currentTarget.value)}
                    />
                    <button
                        className="button button-text"
                        type="button"
                        disabled={busy}
                        aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                        aria-pressed={showPassword}
                        onClick={() => setShowPassword((current) => !current)}
                    >
                        {showPassword ? "Ocultar" : "Mostrar"}
                    </button>
                </div>
                {passwordErrors.length > 0 && (
                    <p id="password-error" className="field-error">
                        {passwordErrors.map(({ message }) => message).join(" ")}
                    </p>
                )}
                <button className="button button-primary" type="submit" disabled={busy}>
                    {pending ? <LoadingIndicator label="Procesando…" /> : "Iniciar sesión"}
                </button>
            </form>
            <Link className="button button-text" to={NAVIGATION_ROUTES.HOME}>
                Volver al inicio
                <Icon name="arrow" />
            </Link>
        </section>
    );
}
