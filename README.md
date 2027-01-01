# File Explorer Web

File Explorer Web is the browser-based adaptation of the existing File Explorer Android application. Its objective is to progressively migrate remote file management while adapting the architecture, interface and user interactions to the web platform.

The project aims to preserve the Android application's architectural principles and API contracts while replacing platform-specific implementations with browser-appropriate capabilities.

## Project status

The project is at its initial foundation stage. It currently provides a React application shell, a placeholder home page, CSS styles and configured development, build, linting and formatting tools.

Authentication, backend integration, remote file operations, transfers and directory synchronization are not implemented yet. The architecture and features below describe planned work and will be updated as development progresses.

## Technology stack

The following versions are installed in the current project:

| Technology                | Installed version | Role                               |
| ------------------------- | ----------------- | ---------------------------------- |
| React / React DOM         | 19.3.1            | Browser UI and rendering           |
| Vite                      | 8.4.0             | Development server and build tool  |
| TypeScript                | 6.0.3             | Static typing                      |
| Vite React plugin         | 6.3.0             | React integration                  |
| ESLint                    | 10.17.0           | Code linting                       |
| TypeScript ESLint         | 8.79.0            | TypeScript linting                 |
| ESLint React Hooks plugin | 7.1.1             | React Hooks linting                |
| Prettier                  | 3.10.1            | Code formatting                    |
| Axios                     | 1.23.0            | Available for future HTTP requests |
| React Router              | 8.5.3             | Available for future routing       |

Axios and React Router are installed but are not used by the current application shell. pnpm is the package manager; the local setup uses version 12.31.0. Dependency resolutions are recorded in `pnpm-lock.yaml`.

## Architecture overview

The current application starts in `src/main.tsx`, renders `src/App.tsx` and displays the home page from `src/pages/home-page.tsx`. Static styles live in `src/styles`.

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

The interface will be designed for browser and desktop interactions. Android-specific features such as native sharing, Kotlin modules and unrestricted local filesystem access will not be migrated directly.

Local file interactions will use browser-native capabilities and supported file system APIs. Alternative workflows will be provided where browser support or permission restrictions require them. Android session storage and native transfer implementations will require web-specific counterparts; their implementation details are not defined yet.

## Planned features

All features in this section are planned:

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

The placeholder application runs without a backend. Future remote functionality will require access to the Spring Boot API gateway and its supporting services. No backend URL, API proxy or application environment variables are configured yet.

## Installation

From the repository directory:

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

`pnpm build` writes production assets to `dist`. Run it before `pnpm preview`.

## Code quality and testing

Run the existing validation commands:

```bash
pnpm lint
pnpm format:check
pnpm build
```

ESLint is configured in `eslint.config.js`; Prettier uses `.prettierrc` and `.prettierignore`. These configurations were copied from `api-cpanel`.

There is no automated test suite, test runner or `test` script configured yet. Build and static checks do not replace behavioral tests. As tests are introduced, they should live under `tests/` and mirror the source structure, following the project conventions.

Read `ai-context.md` before contributing. `AGENTS.md` and `CLAUDE.md` direct coding assistants to those conventions.

## License

This project is licensed under the [MIT License](LICENSE). The license file was copied unchanged from the File Explorer Android repository.
