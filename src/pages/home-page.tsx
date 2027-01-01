import { useState } from "react";
import { Link } from "react-router";
import NAVIGATION_ROUTES from "../constants/navigation";
import AppDialog from "../components/dialog";
import Icon from "../components/icon";
import { useAppContext } from "../components/app-context-provider";
import "../styles/pages/home-page.css";

export default function HomePage() {
    const { isAuthenticated } = useAppContext();
    const [isAboutVisible, setIsAboutVisible] = useState<boolean>(false);
    const { FILES, LOGIN } = NAVIGATION_ROUTES;

    return (
        <div className="home-page">
            <div className="page-heading">
                <div>
                    <p className="eyebrow">UN LUGAR PARA TODO</p>
                    <h1>Tu espacio de archivos</h1>
                    <p>Una nueva forma de conectar con lo que guardas.</p>
                </div>
                <span className="preview-badge">Vista inicial</span>
            </div>
            <section className="welcome-panel" aria-labelledby="welcome-title">
                <div className="welcome-copy">
                    <span className="pill">
                        <span className="status-dot" />
                        DEL MÓVIL A LA WEB
                    </span>
                    <h2 id="welcome-title">
                        Todo en su sitio.
                        <br />
                        <span>Estés donde estés.</span>
                    </h2>
                    <p>
                        El espacio remoto de File Explorer, pensado para tu navegador. Una interfaz propia, con más
                        espacio para tus archivos.
                    </p>
                    <div className="welcome-actions">
                        <Link className="button button-primary" to={isAuthenticated ? FILES : LOGIN}>
                            {isAuthenticated ? "Abrir mis archivos" : "Ir al acceso"}
                            <Icon name="arrow" />
                        </Link>
                        <button type="button" className="button button-text" onClick={() => setIsAboutVisible(true)}>
                            Sobre este espacio
                            <Icon name="info" />
                        </button>
                    </div>
                </div>
                <div className="workspace-illustration" aria-hidden="true">
                    <div className="orbit orbit-one" />
                    <div className="orbit orbit-two" />
                    <div className="illustration-dot dot-one" />
                    <div className="illustration-dot dot-two" />
                    <div className="file-card file-card-back">
                        <Icon name="file" />
                    </div>
                    <div className="folder-art">
                        <div className="folder-art-tab" />
                        <Icon name="folder" />
                        <span>Tu espacio remoto</span>
                        <div className="folder-art-lines">
                            <span />
                            <span />
                        </div>
                    </div>
                    <div className="floating-label">
                        <span className="brand-icon">
                            <Icon name="cloud" />
                        </span>
                        Hecho para conectar
                    </div>
                </div>
            </section>
            <section aria-labelledby="workspace-title" className="workspace-section">
                <div className="section-heading">
                    <h2 id="workspace-title">Un espacio que crece contigo</h2>
                    <span>EN EL HORIZONTE</span>
                </div>
                <div className="feature-grid">
                    <article className="feature-card">
                        <span className="feature-icon">
                            <Icon name="folder" />
                        </span>
                        <h3>Archivos remotos</h3>
                        <p>Navega, organiza y encuentra tus archivos con vistas de lista y cuadrícula.</p>
                        <span className="feature-status">Próximamente</span>
                    </article>
                    <article className="feature-card">
                        <span className="feature-icon">
                            <Icon name="transfer" />
                        </span>
                        <h3>Arrastra. Sube. Listo.</h3>
                        <p>Sube archivos y carpetas desde tu equipo y gestiona tus transferencias.</p>
                        <span className="feature-status">Próximamente</span>
                    </article>
                    <article className="feature-card">
                        <span className="feature-icon">
                            <Icon name="refresh" />
                        </span>
                        <h3>Siempre al día</h3>
                        <p>Los cambios de tus directorios, sincronizados mientras trabajas.</p>
                        <span className="feature-status">Próximamente</span>
                    </article>
                </div>
            </section>
            <div className="development-note">
                <Icon name="info" />
                <p>
                    Estamos construyendo la experiencia web. El acceso remoto y las transferencias estarán disponibles
                    en las próximas etapas.
                </p>
            </div>
            <AppDialog
                visible={isAboutVisible}
                title="El mismo File Explorer. Un nuevo espacio."
                acceptText="Entendido"
                onAccept={() => setIsAboutVisible(false)}
            >
                <p>
                    Esta es la adaptación web de File Explorer para Android. Conserva sus principios de arquitectura y
                    sus contratos de API, con una interfaz diseñada para ratón, teclado y pantallas táctiles.
                </p>
                <p>
                    Aquí trabajarás con archivos remotos. Para subir contenido se incorporará el arrastre de archivos y
                    carpetas desde tu equipo, sin un explorador de almacenamiento local.
                </p>
                <p>
                    Esta primera versión establece la interfaz y la navegación. Todavía no conecta con el servidor ni
                    realiza operaciones sobre archivos.
                </p>
            </AppDialog>
        </div>
    );
}
