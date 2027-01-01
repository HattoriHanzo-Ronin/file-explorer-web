import { useState } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router";
import AppContextProvider, { useAppContext } from "../../src/components/app-context-provider";
import { useOperationContext } from "../../src/components/operation-provider";
import { useNotifications } from "../../src/components/notification-provider";
import AppDialog from "../../src/components/dialog";
import LoadingWindow from "../../src/components/loading-window";
import { AuthenticatedRoute } from "../../src/App";
import FilesPage from "../../src/pages/files-page";
import LoginPage from "../../src/pages/login-page";
import TransfersPage from "../../src/pages/transfers-page";
import "../../src/styles/app.css";

const ROOT_ELEMENT = document.getElementById("root");

function Harness() {
    const { setIsAuthenticated } = useAppContext();
    const { loadingManager } = useOperationContext();
    const { showMessage } = useNotifications();
    const initialRoute =
        new URLSearchParams(window.location.search).get("route") === "/transfers" ? "/transfers" : "/files";
    const [visible, setVisible] = useState<boolean>(false);
    const [acceptDisabled, setAcceptDisabled] = useState<boolean>(false);
    const [result, setResult] = useState<string>("");
    const [completeOperation, setCompleteOperation] = useState<(() => void) | null>(null);

    return (
        <>
            <button
                type="button"
                onClick={() => {
                    setAcceptDisabled(false);
                    setVisible(true);
                }}
            >
                Open dialog
            </button>
            <button
                type="button"
                onClick={() => {
                    setAcceptDisabled(true);
                    setVisible(true);
                }}
            >
                Open disabled dialog
            </button>
            <output>{result}</output>
            <AppDialog
                visible={visible}
                title="Test confirmation"
                acceptDisabled={acceptDisabled}
                onCancel={() => {
                    setResult("cancelled");
                    setVisible(false);
                }}
                onAccept={() => {
                    setResult("accepted");
                    setVisible(false);
                }}
            >
                <input aria-label="Dialog input" />
            </AppDialog>
            <button type="button" onClick={() => showMessage({ message: "Operation finished", tone: "success" })}>
                Notify success
            </button>
            <button type="button" onClick={() => showMessage({ message: "Operation failed", tone: "error" })}>
                Notify error
            </button>
            <button
                type="button"
                onClick={() => {
                    void loadingManager.run(function () {
                        return new Promise<void>((resolve) => {
                            setCompleteOperation(() => resolve);
                        });
                    });
                }}
            >
                Start loading
            </button>
            <button type="button" onClick={() => completeOperation?.()}>
                Complete loading
            </button>
            <LoadingWindow />
            <button type="button" onClick={() => setIsAuthenticated(true)}>
                Authenticate fixture
            </button>
            <MemoryRouter initialEntries={[initialRoute]}>
                <Routes>
                    <Route path="/login" element={<LoginPage />} />
                    <Route element={<AuthenticatedRoute />}>
                        <Route path="/files" element={<FilesPage />} />
                        <Route path="/transfers" element={<TransfersPage />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        </>
    );
}

if (ROOT_ELEMENT === null) {
    throw new Error("Missing test root");
}

createRoot(ROOT_ELEMENT).render(
    <AppContextProvider>
        <Harness />
    </AppContextProvider>
);
