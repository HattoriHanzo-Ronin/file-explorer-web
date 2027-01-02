import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from "react-router";
import AppContextProvider, { useAppContext } from "./components/app-context-provider";
import { LoadingIndicator } from "./components/loading-window";
import AppLayout from "./components/app-layout";
import NAVIGATION_ROUTES from "./constants/navigation";
import HomePage from "./pages/home-page";
import LoginPage from "./pages/login-page";
import FilesPage from "./pages/files-page";
import TransfersPage from "./pages/transfers-page";
import NotFoundPage from "./pages/not-found-page";

export function AuthenticatedRoute() {
    const { isAuthenticated, isRestoring } = useAppContext();
    const { pathname, search, hash } = useLocation();
    if (isRestoring) {
        return <LoadingIndicator label="Restaurando sesión…" />;
    }

    if (!isAuthenticated) {
        return <Navigate to={NAVIGATION_ROUTES.LOGIN} state={{ from: `${pathname}${search}${hash}` }} replace />;
    }

    return <Outlet />;
}

export default function App() {
    const { HOME, LOGIN, FILES, TRANSFERS } = NAVIGATION_ROUTES;
    return (
        <AppContextProvider>
            <BrowserRouter>
                <Routes>
                    <Route element={<AppLayout />}>
                        <Route path={HOME} element={<HomePage />} />
                        <Route path={LOGIN} element={<LoginPage />} />
                        <Route element={<AuthenticatedRoute />}>
                            <Route path={FILES} element={<FilesPage />} />
                            <Route path={TRANSFERS} element={<TransfersPage />} />
                        </Route>
                        <Route path="*" element={<NotFoundPage />} />
                    </Route>
                </Routes>
            </BrowserRouter>
        </AppContextProvider>
    );
}
