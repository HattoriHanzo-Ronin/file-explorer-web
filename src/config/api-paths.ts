const API_PATHS = Object.freeze({
    AUTH: "/auth/web",
    REFRESH: "/auth/web/refresh",
    CSRF: "/auth/web/csrf",
    USERS: "/users",
    PASSWORD: "/users/password",
    FTP: "/ftp",
    THUMBNAIL: "/ftp/thumbnail",
    MKDIR: "/ftp/mkdir",
    COPY: "/ftp/copy",
    MOVE: "/ftp/move",
    RENAME: "/ftp/rename"
} as const);

export default API_PATHS;
