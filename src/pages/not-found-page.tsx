import { Link } from "react-router";
import NAVIGATION_ROUTES from "../constants/navigation";

export default function NotFoundPage() {
    return (
        <section className="empty-state">
            <p className="eyebrow">404</p>
            <h1>Este lugar no existe</h1>
            <p>La dirección no corresponde a una página de File Explorer.</p>
            <Link className="button button-primary" to={NAVIGATION_ROUTES.HOME}>
                Volver al inicio
            </Link>
        </section>
    );
}
