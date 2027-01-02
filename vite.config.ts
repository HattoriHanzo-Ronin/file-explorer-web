import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import API_PATHS from "./src/config/api-paths.ts";

export default defineConfig(({ mode }) => {
    const { API_PROXY_TARGET } = loadEnv(mode, process.cwd(), "API_");
    const { AUTH, USERS, FTP } = API_PATHS;
    const proxy = API_PROXY_TARGET
        ? Object.fromEntries([AUTH, USERS, FTP].map((path) => [path, { target: API_PROXY_TARGET, changeOrigin: true }]))
        : undefined;
    return {
        plugins: [react()],
        preview: { proxy },
        server: {
            proxy,
            fs: {
                deny: [
                    ".env",
                    ".env.*",
                    "*.{crt,pem,key,p12,pfx,cer,der}",
                    ".npmrc",
                    ".yarnrc.yml",
                    "**/.git/**",
                    "**/docs/**",
                    "**/*.log"
                ]
            }
        }
    };
});
