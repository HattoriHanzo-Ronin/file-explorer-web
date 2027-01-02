import { useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import NAVIGATION_ROUTES from "../constants/navigation";
import containDialogFocus from "../ui/dialog-focus";
import Icon from "./icon";
import { useAppContext } from "./app-context-provider";
import { useOperationContext } from "./operation-provider";
import { useNotifications } from "./notification-provider";
import { API_ERRORS } from "../config/api";
import LoadingWindow from "./loading-window";
import "../styles/app/shell.css";

interface NavigationProps {
    readonly onNavigate?: () => void;
}

function getPageTitle(pathname: string): string {
    const { HOME, LOGIN, FILES, TRANSFERS } = NAVIGATION_ROUTES;
    switch (pathname) {
        case HOME:
            return "Tu espacio";
        case LOGIN:
            return "Acceso";
        case FILES:
            return "Mis archivos";
        case TRANSFERS:
            return "Transferencias";
        default:
            return "Página no encontrada";
    }
}

function Brand(props: NavigationProps) {
    return (
        <Link
            className="brand"
            to={NAVIGATION_ROUTES.HOME}
            aria-label="File Explorer · Inicio"
            onClick={props.onNavigate}
        >
            <span className="brand-icon">
                <Icon name="folder" />
            </span>
            <span>
                File Explorer<span className="brand-platform">WEB WORKSPACE</span>
            </span>
        </Link>
    );
}

function Navigation(props: NavigationProps) {
    const { HOME, FILES, TRANSFERS } = NAVIGATION_ROUTES;
    return (
        <nav className="main-navigation" aria-label="Navegación principal" onClick={props.onNavigate}>
            <p className="section-label">ESPACIO DE TRABAJO</p>
            <NavLink to={HOME} end>
                <Icon name="home" />
                Inicio
            </NavLink>
            <NavLink to={FILES}>
                <Icon name="folder" />
                Mis archivos
            </NavLink>
            <NavLink to={TRANSFERS}>
                <Icon name="transfer" />
                Transferencias
            </NavLink>
        </nav>
    );
}

function MobileNavigation(props: { readonly onClose: () => void }) {
    const { onClose } = props;
    const dialogRef = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (dialog === null) {
            return undefined;
        }

        const previousFocus = document.activeElement;
        dialog.showModal();
        return () => {
            dialog.close();
            if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
                previousFocus.focus();
            }
        };
    }, []);

    useEffect(() => {
        const query = window.matchMedia("(min-width: 801px)");
        function closeAtDesktop({ matches }: MediaQueryListEvent): void {
            if (matches) {
                onClose();
            }
        }

        query.addEventListener("change", closeAtDesktop);
        return () => query.removeEventListener("change", closeAtDesktop);
    }, [onClose]);

    return (
        <dialog
            ref={dialogRef}
            className="mobile-navigation"
            onKeyDown={containDialogFocus}
            tabIndex={-1}
            aria-label="Menú de navegación"
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}
            onClick={({ target, currentTarget }) => {
                if (target === currentTarget) {
                    onClose();
                }
            }}
        >
            <div className="mobile-navigation-header">
                <Brand onNavigate={onClose} />
                <button type="button" className="icon-button" aria-label="Cerrar menú" onClick={onClose}>
                    <Icon name="close" />
                </button>
            </div>
            <Navigation onNavigate={onClose} />
        </dialog>
    );
}

export default function AppLayout() {
    const { SESSION_INVALIDATED, INVALID_RESPONSE } = API_ERRORS;
    const { isAuthenticated, user, isRestoring } = useAppContext();
    const { authManager } = useOperationContext();
    const { showMessage } = useNotifications();
    const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);
    const logoutPending = useRef<boolean>(false);
    const { pathname } = useLocation();
    const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
    const contentRef = useRef<HTMLElement>(null);
    const pageTitle = getPageTitle(pathname);
    const closeMenu = useCallback(() => setIsMenuOpen(false), []);

    useEffect(() => {
        document.title = `${pageTitle} · File Explorer`;
        contentRef.current?.focus();
    }, [pathname, pageTitle]);

    async function logout(): Promise<void> {
        if (logoutPending.current) {
            return;
        }

        logoutPending.current = true;
        setIsLoggingOut(true);
        try {
            const result = await authManager.logout();
            if (!result.success && result.error.status !== 401 && result.error.code !== SESSION_INVALIDATED.code) {
                showMessage({ ...result.error, tone: "error" });
            }
        } catch {
            showMessage({ ...INVALID_RESPONSE, tone: "error" });
        } finally {
            logoutPending.current = false;
            setIsLoggingOut(false);
        }
    }

    return (
        <div className="app-shell">
            <a className="skip-link" href="#main-content">
                Saltar al contenido
            </a>
            <aside className="sidebar">
                <Brand />
                <Navigation />
                <div className="sidebar-note">
                    <Icon name="cloud" />
                    <p>
                        Un espacio conectado<span>Tus archivos remotos, desde el navegador.</span>
                    </p>
                </div>
                <div className="sidebar-footer">
                    <span className="status-dot" />
                    Versión web · En desarrollo
                </div>
            </aside>
            <div className="app-main">
                <header className="app-header">
                    <div className="header-location">
                        <button
                            className="icon-button menu-toggle"
                            type="button"
                            aria-label="Abrir menú"
                            aria-expanded={isMenuOpen}
                            aria-haspopup="dialog"
                            onClick={() => setIsMenuOpen(true)}
                        >
                            <Icon name="menu" />
                        </button>
                        <Icon name="home" />
                        <span>Workspace</span>
                        <span className="breadcrumb-divider">/</span>
                        <strong>{pageTitle}</strong>
                    </div>
                    {isAuthenticated ? (
                        <div className="session-actions">
                            <span className="session-badge">
                                <Icon name="check" />
                                {user?.username ?? "Sesión activa"}
                            </span>
                            <button
                                className="button button-secondary button-small"
                                type="button"
                                disabled={isLoggingOut}
                                onClick={() => void logout()}
                            >
                                {isLoggingOut ? "Cerrando sesión…" : "Cerrar sesión"}
                            </button>
                        </div>
                    ) : isRestoring ? (
                        <span className="session-badge" role="status">
                            Restaurando sesión…
                        </span>
                    ) : (
                        <Link className="button button-secondary button-small" to={NAVIGATION_ROUTES.LOGIN}>
                            Acceder
                            <Icon name="arrow" />
                        </Link>
                    )}
                </header>
                <main ref={contentRef} id="main-content" className="page-content" tabIndex={-1}>
                    <Outlet />
                </main>
                <footer className="app-footer">
                    <span>FILE EXPLORER</span>
                    <span>Tu espacio. A tu manera.</span>
                </footer>
            </div>
            {isMenuOpen && <MobileNavigation onClose={closeMenu} />}
            <LoadingWindow />
        </div>
    );
}
