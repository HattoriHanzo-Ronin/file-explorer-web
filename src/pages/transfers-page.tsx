import Icon from "../components/icon";

export default function TransfersPage() {
    return (
        <section>
            <div className="page-heading">
                <div>
                    <p className="eyebrow">ACTIVIDAD</p>
                    <h1>Transferencias</h1>
                    <p>Un lugar para seguir tus subidas y descargas.</p>
                </div>
            </div>
            <div className="empty-state">
                <Icon name="transfer" />
                <h2>Las transferencias llegarán pronto</h2>
                <p>
                    La subida por arrastre, las descargas y la cancelación se incorporarán al conectar las operaciones
                    remotas.
                </p>
            </div>
        </section>
    );
}
