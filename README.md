# File Explorer Web

File Explorer Web is the browser-based adaptation of the existing File Explorer Android application. Its objective is to progressively migrate remote file management while adapting the architecture, interface and user interactions to the web platform.

The project aims to preserve the Android application's architectural principles and API contracts while replacing platform-specific implementations with browser-appropriate capabilities.

## Project status

The UI foundation, HTTP communication layer and browser session management are implemented:

- A responsive workspace shell with desktop sidebar and mobile navigation.
- Public home and access pages, protected remote-file and transfer routes, and a not-found page.
- Automatic light and dark styling based on the browser/system preference, without a manual theme selector.
- Reusable dialogs, inline and application-level loading indicators, and dismissible notifications.
- Shared application state and an operation provider, following the Android application's boundaries.
- A typed `ApiClient` with an injected Axios implementation, centralized execution and public gateway configuration.
- Cookie-based authentication and CSRF protection.
- A centralized authentication manager with startup restoration, shared refresh and session-expiration handling.
- An accessible login form, saved-destination navigation and logout from the application header.
- Unit and browser interaction tests, alongside build, linting and formatting checks.

Remote file browsing and operation workflows, transfers and directory synchronization are not implemented yet. The HTTP client provides authentication, directory queries, remote mutations and thumbnail status methods, ready for those workflows to use. Protected routes wait for initial session restoration before rendering or redirecting to the login form. Login returns to the requested internal destination, including its query and fragment. Authenticated screens are placeholders for future integration; no sample files or simulated operations are presented as real functionality.

## Technology stack

The following versions are installed in the current project:

| Technology                | Installed version | Role                                |
| ------------------------- | ----------------- | ----------------------------------- |
| React / React DOM         | 19.3.1            | Browser UI and rendering            |
| Vite                      | 8.4.0             | Development server and build tool   |
| TypeScript                | 6.0.3             | Static typing                       |
| Vite React plugin         | 6.3.0             | React integration                   |
| ESLint                    | 10.17.0           | Code linting                        |
| TypeScript ESLint         | 8.79.0            | TypeScript linting                  |
| ESLint React Hooks plugin | 7.1.1             | React Hooks linting                 |
| Prettier                  | 3.10.1            | Code formatting                     |
| Axios                     | 1.23.0            | HTTP communication with the gateway |
| React Router              | 8.5.3             | Public and protected browser routes |

Axios implements the API communication layer. React Router handles the current public and protected routes. pnpm is the package manager; the local setup uses version 12.31.0. Dependency resolutions are recorded in `pnpm-lock.yaml`.

## Architecture overview

The application starts in `src/main.tsx`. `src/App.tsx` composes the providers, browser routes and their authentication guard. Its structure adapts the existing Android application rather than introducing a separate business architecture:

| Area                                      | Current responsibility                                                                          |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `src/components/app-context-provider.tsx` | Shared view, authenticated user, session restoration/error and loading state                    |
| `src/components/operation-provider.tsx`   | Injects API/authentication/loading managers, starts restoration and coordinates request renewal |
| `src/components`                          | Workspace layout, dialogs, loading indicators and notifications                                 |
| `src/pages`                               | Home, access, protected file and transfer placeholders, and not-found screens                   |
| `src/types`                               | Shared state and UI contracts                                                                   |
| `src/utils/auth`                          | Authentication lifecycle contract and cookie implementation under `impl`                        |
| `src/utils/api`                           | HTTP behavior contract and the Axios implementation under `impl`                                |
| `src/config`                              | Public API paths, base URL, timeouts and fallback errors                                        |
| `src/constants`                           | Navigation paths                                                                                |
| `src/ui`                                  | The Android `LoadingManager`, reused unchanged, and browser dialog focus handling               |
| `src/styles`                              | Shared design tokens, application layout and component/page styles                              |
| `public/assets`                           | Public assets, including the original application favicon                                       |

The favicon is the original Android application icon, copied unchanged to `public/assets/favicon.png` and served at `/assets/favicon.png`.

The dialog preserves Android's `visible`, `onAccept`, optional `onCancel` and `acceptDisabled` contract, using native HTML dialogs for the browser. The loading manager keeps the loading state active until all concurrent operations finish, including failure paths. Notifications support informational, success and error messages; errors remain until dismissed, while other messages auto-dismiss only when neither hovered nor focused.

As functionality is introduced, the application will progressively add:

- Separation between UI components, application state and business logic.
- Typed contracts with independent implementations and injected dependencies.
- Remote file and transfer management.
- WebSocket-based directory synchronization.

API requests follow this boundary:

```text
Browser application -> Spring Boot API gateway -> Node.js API -> FTP operations
```

The HTTP client communicates with the Spring Boot API gateway. The Node.js API remains responsible for business logic, permissions, persistence and FTP operations. Remote file requests go through that gateway; the browser does not connect directly to FTP or the internal Node.js API.

### API communication

`ApiClient` lives in `src/utils/api/api-client.ts`; `AxiosApiClient` receives its HTTP dependency through `ApiClientDependencies`. DTOs and response types preserve File Explorer's `success/data` and `success/error` results. Directory responses retain `Data-Version`; moves retain independent `Origin-Version` and `Destination-Version` values. Blank root-directory sentinels are omitted from HTTP requests as in Android.

Browser authentication uses the public gateway endpoints `/auth/web`, `/auth/web/refresh` and `/auth/web/csrf`, credentials enabled, and a shared CSRF bootstrap before writes. The gateway owns the HttpOnly access and refresh cookies; the browser client receives the authenticated user without reading or persisting authentication tokens. Successful logout clears the cached CSRF token. A rejected CSRF bootstrap can be requested again; a 403 invalidates the cache for the next call without automatically replaying a mutation.

The authentication response and refresh/logout signatures intentionally follow Spring's browser contract instead of Android's Bearer-token transport. Native transfer restoration, local filesystem adapters, authenticated native image sources and WebSocket lifecycle management are outside this HTTP layer.

Consumers use `useOperationContext().executeApiRequest((client) => client.getDirectory(dir), options)`. Foreground requests share `LoadingManager`; background requests skip the global indicator. Errors are displayed once by default, including their original code, message and validation details. `showError: false` suppresses feedback, and background requests are silent unless explicitly configured otherwise. Cancellation does not generate an error notification. A callback that throws still releases loading state and propagates its exception.

Server codes, messages and valid array or singleton validation details are preserved, with the HTTP status added when available. Generic fallback errors apply only when no structured API error is available. Login, session refresh and CSRF bootstrap requests use a ten-second timeout. Other requests keep Axios's unlimited timeout to preserve support for long remote operations; these settings are centralized in `src/config/api.ts`.

### Authentication and sessions

`AuthManager` defines the lifecycle contract; `CookieAuthManager` receives the API client and shared-state setters through its dependency contract. Authentication tokens remain in the gateway's HttpOnly cookies. Session state keeps the authenticated user and lifecycle metadata in memory; credentials and authentication tokens are not persisted in browser storage.

Startup restoration runs once through a shared refresh request, including under React StrictMode. Protected routes show a restoration indicator while it is pending. An absent session opens the login form without an expiration error. Connection failures leave a retry action available; failed refresh does not clear a known session unless authentication is definitively rejected.

Concurrent restoration callers share a single pending refresh. Login waits for an ongoing restoration before sending credentials. Session revisions let late unauthorized responses reuse an already completed renewal and prevent outdated authentication responses from changing the current session.

`executeApiRequest` renews the session after a 401 and retries the rejected request once. A second 401 clears local authentication and returns to login with expiration feedback. Foreground requests and their retries use the shared loading manager; session renewal is coordinated independently.

Logout revokes the gateway session and clears local state only after success or definitive expiration. If access has expired, it attempts one refresh and one additional logout. A connection failure keeps the known session available and exposes the failure for retry. Local `clearSession` invalidates application state; it does not claim to revoke HttpOnly cookies.

The login form supports validation details, password visibility, keyboard submission and restoration retry. Credentials remain in the form only while needed, and the password is cleared after the login response. Authentication behavior stays in the manager and request coordinator; screen components handle input and feedback.

### Web platform considerations

The interface is designed for browser and desktop interactions and adapts to mobile browsers. It takes familiar file-workspace patterns as a reference while keeping File Explorer's own visual identity. There is no local-storage browser; uploading files and directories by drag and drop is planned.

Android-specific features such as native sharing, Kotlin modules and unrestricted local filesystem access will not be migrated directly.

Local file interactions will use browser-native capabilities and supported file system APIs. Alternative workflows will be provided where browser support or permission restrictions require them. Browser sessions use gateway-managed HttpOnly cookies; native transfer implementations will require separate browser-specific workflows.

## Planned features

The following user-facing workflows are planned. Corresponding HTTP methods may already exist in `ApiClient`, but the application screens do not invoke them yet:

- Remote directory listing and navigation.
- List and grid visualization.
- Remote file thumbnails.
- File selection and directory search.
- Real-time directory synchronization through WebSockets.
- Remote directory creation and file renaming.
- Remote copy, move and delete operations.
- Contextual menus and keyboard shortcuts.
- Drag-and-drop file and directory uploads.
- Browser-native file and directory downloads.
- Transfer management and cancellation.

## Requirements

- Node.js 24; the current local setup uses 24.24.0.
- pnpm; the current local setup uses 12.31.0.
- A modern browser for development and manual verification.

The repository does not currently pin Node.js or pnpm through `engines` or `packageManager` fields. The versions above describe the current development setup.

Startup attempts to restore the browser session through the public gateway. A reachable Spring Boot gateway and its supporting services are required for authentication and remote calls. Public screens remain available when restoration fails, and the login form exposes recovery feedback.

## Installation

From the parent directory of the repository:

```bash
cd file-explorer-web
pnpm install --frozen-lockfile
pnpm dev
```

Open the URL printed by Vite. The development command binds the server to `0.0.0.0`.

### Gateway configuration

Copy the public example when configuring a local gateway:

```bash
cp .env.example .env
```

| Variable           | Purpose                                                                                       |
| ------------------ | --------------------------------------------------------------------------------------------- |
| `API_PROXY_TARGET` | Spring gateway origin used by Vite development and preview; remains server-side               |
| `VITE_API_URL`     | Optional public gateway base URL embedded in the browser build; empty uses the current origin |

With `API_PROXY_TARGET` configured, Vite forwards `/auth/web`, `/users` and `/ftp` to Spring, including nested endpoints. Production static deployments must route these paths to the gateway too, or set `VITE_API_URL` at build time. For a separate origin, configure Spring's allowed origins and credentialed CORS; browser cookie restrictions still apply.

The gateway issues Secure, HttpOnly authentication and CSRF cookies. Use HTTPS for deployed browser access; local development must use HTTPS or a trusted localhost context supported by the browser. The proxy retains normal upstream certificate verification. Keep internal service URLs and secrets out of `VITE_*` variables, which are public.

## Development commands

| Command             | Script                               | Purpose                                  |
| ------------------- | ------------------------------------ | ---------------------------------------- |
| `pnpm dev`          | `vite --host 0.0.0.0`                | Start the development server             |
| `pnpm build`        | `tsc -b && vite build`               | Check types and build production assets  |
| `pnpm preview`      | `vite preview`                       | Preview the production build locally     |
| `pnpm lint`         | `eslint --config eslint.config.js .` | Run ESLint                               |
| `pnpm format`       | `prettier --write .`                 | Apply formatting                         |
| `pnpm format:check` | `prettier --check .`                 | Check formatting without modifying files |

Additional test commands:

| Command             | Script                                 | Purpose                                                    |
| ------------------- | -------------------------------------- | ---------------------------------------------------------- |
| `pnpm test`         | `node --test "tests/**/*.test.ts"`     | Test loading, API and authentication behavior with Node.js |
| `pnpm test:browser` | `node --test tests/browser/*.test.mjs` | Test the UI in an external Chromium-compatible browser     |

`pnpm build` writes production assets to `dist`. Run it before `pnpm preview`.

## Code quality and testing

Run the existing validation commands:

```bash
pnpm lint
pnpm format:check
pnpm build
pnpm test
```

ESLint is configured in `eslint.config.js`; Prettier uses `.prettierrc` and `.prettierignore`.

Unit tests cover loading, API contracts and CSRF, plus login results, shared refresh, revision reuse, outdated authentication responses, expiration, logout retry and recovery after connection failures. Browser tests cover responsive layout, automatic light/dark styling and live system color-scheme changes, public and protected navigation, dialog focus and keyboard handling, notifications (including overlapping focus and hover), and shared loading state. Fixtures under `tests/components` exercise components and authenticated navigation without adding a fake login to the application. API and authentication integration tests start simulated gateways behind the real Vite proxy. They verify HttpOnly cookies, CSRF, StrictMode restoration, login validation and keyboard submission, reload restoration, destination preservation, logout/refresh failures, shared request renewal and expiration, alongside concurrent loading and error feedback. This validates the wire contract without claiming connectivity to a deployed gateway.

To run browser tests, start `pnpm dev` in another terminal and provide a Chromium-compatible executable:

```bash
BROWSER_PATH=/path/to/chromium pnpm test:browser
```

The browser suite uses the Chrome DevTools Protocol through Node.js, without additional test dependencies. `APP_URL` defaults to `http://127.0.0.1:5173`; set it if Vite uses another address. Without `BROWSER_PATH`, the browser suite is skipped. Set `SCREENSHOT_DIR` to an output directory to capture desktop and mobile views.

Tests live under `tests/`, outside application code. The browser suite uses Chromium and checks layouts at 320, 390, 768 and 1440 pixels; Firefox and Safari have not been verified yet.

### Shared UI conventions

- Use CSS custom properties from `src/styles/app.css` for shared colors and controls; keep static styles in `src/styles`.
- Use semantic elements, labeled controls, visible keyboard focus and the skip-to-content link.
- Use `AppDialog` for modal confirmations; it supports Escape, keyboard focus containment and return to the triggering control. Supply `onCancel` when cancellation must differ from acceptance.
- Use `LoadingIndicator` from `src/components/loading-window.tsx` inline and `LoadingManager.run` through the operation context for shared asynchronous loading state. The global indicator does not block navigation.
- Use `useNotifications().showMessage({ message, tone })` for operation feedback. Notifications do not take focus, can be dismissed, and expose status or alert semantics.
- Keep remote operations and browser adapters outside rendering components, preserving the Android application's typed contracts as each feature migrates.

Read `ai-context.md` before contributing. `AGENTS.md` and `CLAUDE.md` direct coding assistants to those conventions.

## License

This project is licensed under the [MIT License](LICENSE). The license file was copied unchanged from the File Explorer Android repository.
