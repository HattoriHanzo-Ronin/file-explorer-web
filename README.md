# File Explorer Web

File Explorer Web is the browser-based adaptation of the existing File Explorer Android application. Its objective is to progressively migrate remote file management while adapting the architecture, interface and user interactions to the web platform.

The project aims to preserve the Android application's architectural principles and API contracts while replacing platform-specific implementations with browser-appropriate capabilities.

## Project status

The first UI foundation is implemented:

- A responsive workspace shell with desktop sidebar and mobile navigation.
- Public home and access pages, protected remote-file and transfer routes, and a not-found page.
- Automatic light and dark styling based on the browser/system preference, without a manual theme selector.
- Reusable dialogs, inline and application-level loading indicators, and dismissible notifications.
- Shared application state and an operation provider, following the Android application's boundaries.
- Unit and browser interaction tests, alongside build, linting and formatting checks.

Authentication, backend integration, remote file operations, transfers and directory synchronization are not implemented yet. Protected routes redirect to the access page, which explains the current status without collecting credentials. Authenticated screens are placeholders for future integration; no sample files or simulated operations are presented as real functionality.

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
| Axios                     | 1.23.0            | Available for future HTTP requests  |
| React Router              | 8.5.3             | Public and protected browser routes |

Axios is installed for future API integration. React Router handles the current public and protected routes. pnpm is the package manager; the local setup uses version 12.31.0. Dependency resolutions are recorded in `pnpm-lock.yaml`.

## Architecture overview

The application starts in `src/main.tsx`. `src/App.tsx` composes the providers, browser routes and their authentication guard. Its structure adapts the existing Android application rather than introducing a separate business architecture:

| Area                                      | Current responsibility                                                                               |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `src/components/app-context-provider.tsx` | Shared view, authentication and loading state, with no Android storage or permission dependencies    |
| `src/components/operation-provider.tsx`   | Creates and injects the loading manager; API and authentication services will be added progressively |
| `src/components`                          | Workspace layout, dialogs, loading indicators and notifications                                      |
| `src/pages`                               | Home, access, protected file and transfer placeholders, and not-found screens                        |
| `src/types`                               | Shared state and UI contracts                                                                        |
| `src/constants`                           | Navigation paths                                                                                     |
| `src/ui`                                  | The Android `LoadingManager`, reused unchanged, and browser dialog focus handling                    |
| `src/styles`                              | Shared design tokens, application layout and component/page styles                                   |
| `public/assets`                           | Public assets, including the original application favicon                                            |

The favicon is the original Android application icon, copied unchanged to `public/assets/favicon.png` and served at `/assets/favicon.png`, following the asset layout used by `api-cpanel`.

The dialog preserves Android's `visible`, `onAccept`, optional `onCancel` and `acceptDisabled` contract, using native HTML dialogs for the browser. The loading manager keeps the loading state active until all concurrent operations finish, including failure paths. Notifications support informational, success and error messages; errors remain until dismissed, while other messages auto-dismiss only when neither hovered nor focused.

As functionality is introduced, the application will progressively add:

- An API client and centralized request management.
- An authentication manager and browser-based session management.
- Separation between UI components, application state and business logic.
- Typed contracts with independent implementations and injected dependencies.
- Remote file and transfer management.
- WebSocket-based directory synchronization.

The intended backend flow is:

```text
Browser application -> Spring Boot API gateway -> Node.js API -> FTP operations
```

The browser will communicate with the Spring Boot API gateway. The Node.js API remains responsible for business logic, permissions, persistence and FTP operations. The browser will access remote files through the API rather than connecting directly to the FTP service.

### Web platform considerations

The interface is designed for browser and desktop interactions and adapts to mobile browsers. It takes familiar file-workspace patterns as a reference while keeping File Explorer's own visual identity. There is no local-storage browser; uploading files and directories by drag and drop is planned.

Android-specific features such as native sharing, Kotlin modules and unrestricted local filesystem access will not be migrated directly.

Local file interactions will use browser-native capabilities and supported file system APIs. Alternative workflows will be provided where browser support or permission restrictions require them. Android session storage and native transfer implementations will require web-specific counterparts; their implementation details are not defined yet.

## Planned features

All features in this section are planned; the UI foundation does not yet implement these operations:

- Authentication and session management.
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

The UI foundation runs without a backend. Future remote functionality will require access to the Spring Boot API gateway and its supporting services. No backend URL, API proxy or application environment variables are configured yet.

## Installation

From the parent directory of the repository:

```bash
cd file-explorer-web
pnpm install --frozen-lockfile
pnpm dev
```

Open the URL printed by Vite. The development command binds the server to `0.0.0.0`.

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

| Command             | Script                                 | Purpose                                                     |
| ------------------- | -------------------------------------- | ----------------------------------------------------------- |
| `pnpm test`         | `node --test tests/ui/*.test.ts`       | Test loading-manager behavior using the Node.js test runner |
| `pnpm test:browser` | `node --test tests/browser/*.test.mjs` | Test the UI in an external Chromium-compatible browser      |

`pnpm build` writes production assets to `dist`. Run it before `pnpm preview`.

## Code quality and testing

Run the existing validation commands:

```bash
pnpm lint
pnpm format:check
pnpm build
pnpm test
```

ESLint is configured in `eslint.config.js`; Prettier uses `.prettierrc` and `.prettierignore`. These configurations were copied from `api-cpanel`.

Unit tests cover loading results, overlapping operations and cleanup after failures. Browser tests cover responsive layout, automatic light/dark styling and live system color-scheme changes, public and protected navigation, dialog focus and keyboard handling, notifications (including overlapping focus and hover), and shared loading state. They use a separate fixture under `tests/components` to exercise components and authenticated navigation without adding a fake login to the application.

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
