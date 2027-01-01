import { Link, Navigate, useLocation } from "react-router";
import NAVIGATION_ROUTES from "../constants/navigation";
import { useAppContext } from "../components/app-context-provider";
import Icon from "../components/icon";
import "../styles/pages/access-page.css";

export default function LoginPage() {
    const { isAuthenticated } = useAppContext();
    const navigationState: unknown = useLocation().state;
    const { HOME, FILES, TRANSFERS } = NAVIGATION_ROUTES;
    const destination =
        typeof navigationState === "object" &&
        navigationState !== null &&
        "from" in navigationState &&
        navigationState.from === TRANSFERS
            ? TRANSFERS
            : FILES;
    if (isAuthenticated) {
        return <Navigate to={destination} replace />;
    }

    return (
        <section className="access-page" aria-labelledby="access-title">
            <div className="access-icon">
                <Icon name="lock" />
            </div>
            <p className="eyebrow">TU ESPACIO REMOTO</p>
            <h1 id="access-title">Todo empieza con una conexión.</h1>
            <p>El acceso a tus archivos se realizará con tu cuenta de File Explorer.</p>
            <div className="access-notice">
                <Icon name="info" />
                <div>
                    <h2>Estamos preparando el acceso</h2>
                    <p>
                        La autenticación y la restauración de sesión se incorporarán en una próxima etapa. Por ahora no
                        se solicitan ni se guardan credenciales.
                    </p>
                </div>
            </div>
            <Link className="button button-secondary" to={HOME}>
                Volver al inicio
                <Icon name="arrow" />
            </Link>
        </section>
    );
}
