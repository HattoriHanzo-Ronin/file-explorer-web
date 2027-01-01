import Icon from "../components/icon";
import { useAppContext } from "../components/app-context-provider";

export default function FilesPage() {
    const { viewMode, setViewMode } = useAppContext();
    return (
        <section>
            <div className="page-heading">
                <div>
                    <p className="eyebrow">ESPACIO REMOTO</p>
                    <h1>Mis archivos</h1>
                    <p>Organiza tu espacio desde el navegador.</p>
                </div>
                <div className="view-controls" role="group" aria-label="Vista de archivos">
                    <button
                        className="icon-button"
                        type="button"
                        aria-label="Vista de lista"
                        aria-pressed={viewMode === "LIST"}
                        onClick={() => setViewMode("LIST")}
                    >
                        <Icon name="list" />
                    </button>
                    <button
                        className="icon-button"
                        type="button"
                        aria-label="Vista de cuadrícula"
                        aria-pressed={viewMode !== "LIST"}
                        onClick={() => setViewMode("LARGE_ICONS")}
                    >
                        <Icon name="grid" />
                    </button>
                </div>
            </div>
            <div className="empty-state">
                <Icon name="folder" />
                <h2>Tu espacio remoto está en camino</h2>
                <p>El listado y las operaciones sobre archivos aún no están conectados a la API.</p>
            </div>
        </section>
    );
}
