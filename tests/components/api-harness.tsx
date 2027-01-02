import { StrictMode, useRef, useState } from "react";
import { MemoryRouter, Route, Routes } from "react-router";
import { AuthenticatedRoute } from "../../src/App";
import AppLayout from "../../src/components/app-layout";
import FilesPage from "../../src/pages/files-page";
import LoginPage from "../../src/pages/login-page";
import { createRoot } from "react-dom/client";
import AppContextProvider, { useAppContext } from "../../src/components/app-context-provider";
import { useOperationContext } from "../../src/components/operation-provider";
import type ApiClient from "../../src/utils/api/api-client";
import type { ApiRequestOptions, ApiResponse } from "../../src/types/api-response";
import "../../src/styles/app.css";

const ROOT_ELEMENT = document.getElementById("root");

function ApiHarness() {
    const { isRestoring } = useAppContext();
    const { executeApiRequest } = useOperationContext();
    const requestSequence = useRef<number>(0);
    const [completed, setCompleted] = useState<number>(0);
    const [result, setResult] = useState<string>("idle");

    async function run<T>(
        request: (client: ApiClient) => Promise<ApiResponse<T>>,
        options?: ApiRequestOptions
    ): Promise<void> {
        setResult("pending");
        try {
            setResult(JSON.stringify(await executeApiRequest(request, options)));
        } catch {
            setResult("callback-error");
        } finally {
            setCompleted((count) => count + 1);
        }
    }

    return (
        <>
            <div data-fixture-ready={!isRestoring}>
                <h1>API integration fixture</h1>
                <button
                    type="button"
                    onClick={() => {
                        void run((client) => client.login({ username: "tester", password: "fixture-password" }));
                    }}
                >
                    Login
                </button>
                <button
                    type="button"
                    onClick={() => void run((client) => client.getDirectory(`slow-${++requestSequence.current}`))}
                >
                    Read slow
                </button>
                <button
                    type="button"
                    onClick={() => {
                        void run((client) => client.getDirectory(`slow-${++requestSequence.current}`), {
                            isBackground: true
                        });
                    }}
                >
                    Read background
                </button>
                <button type="button" onClick={() => void run((client) => client.getDirectory("error"))}>
                    Read error
                </button>
                <button
                    type="button"
                    onClick={() => void run((client) => client.getDirectory("error"), { isBackground: true })}
                >
                    Background error
                </button>
                <button
                    type="button"
                    onClick={() => void run((client) => client.getDirectory("error"), { showError: false })}
                >
                    Silent error
                </button>
                <button
                    type="button"
                    onClick={() => {
                        void run((client) => client.getDirectory("error"), { isBackground: true, showError: true });
                    }}
                >
                    Visible background error
                </button>
                <button
                    type="button"
                    onClick={() => void run((client) => client.createDirectory({ dir: " ", name: "Nueva" }))}
                >
                    Create directory
                </button>
                <button
                    type="button"
                    onClick={() => {
                        void run(async () => {
                            throw new Error("Fixture callback failed");
                        });
                    }}
                >
                    Throw callback
                </button>
                <button
                    type="button"
                    onClick={() => {
                        void run(async function () {
                            return {
                                success: false,
                                error: { code: "REQUEST_CANCELLED", message: "Solicitud cancelada" }
                            };
                        });
                    }}
                >
                    Cancelled request
                </button>
                <output data-completed={completed}>{result}</output>
            </div>
            <div id="fixture-route">
                <MemoryRouter initialEntries={["/files"]}>
                    <Routes>
                        <Route element={<AppLayout />}>
                            <Route path="/login" element={<LoginPage />} />
                            <Route element={<AuthenticatedRoute />}>
                                <Route path="/files" element={<FilesPage />} />
                            </Route>
                        </Route>
                    </Routes>
                </MemoryRouter>
            </div>
        </>
    );
}

if (ROOT_ELEMENT === null) {
    throw new Error("Missing test root");
}

createRoot(ROOT_ELEMENT).render(
    <StrictMode>
        <AppContextProvider>
            <ApiHarness />
        </AppContextProvider>
    </StrictMode>
);
