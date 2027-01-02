import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { PropsWithChildren } from "react";
import type { NotificationContextValue } from "../types/context";
import type { MessageParams, NotificationMessage } from "../types/ui";
import Icon from "./icon";
import "../styles/components/notification.css";

const NOTIFICATION_CONTEXT = createContext<NotificationContextValue | null>(null);
const NOTIFICATION_DURATION_MS = 6000;

interface NotificationProps {
    readonly notification: NotificationMessage;
    readonly onDismiss: (id: number) => void;
}

export function useNotifications(): NotificationContextValue {
    const context = useContext(NOTIFICATION_CONTEXT);
    if (context === null) {
        throw new Error("useNotifications requires NotificationProvider");
    }

    return context;
}

function Notification(props: NotificationProps) {
    const {
        notification: { id, message, tone = "info", code, details },
        onDismiss
    } = props;
    const [isHovered, setIsHovered] = useState<boolean>(false);
    const [isFocused, setIsFocused] = useState<boolean>(false);
    const isPaused = isHovered || isFocused;
    const validationDetails = details === undefined ? [] : Array.isArray(details) ? details : [details];

    useEffect(() => {
        if (tone === "error" || isPaused) {
            return undefined;
        }

        const timeout = window.setTimeout(() => onDismiss(id), NOTIFICATION_DURATION_MS);
        return () => window.clearTimeout(timeout);
    }, [id, isPaused, onDismiss, tone]);

    return (
        <div
            className={`notification notification-${tone}`}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            onFocus={() => setIsFocused(true)}
            onBlur={({ currentTarget, relatedTarget }) => {
                if (!currentTarget.contains(relatedTarget)) {
                    setIsFocused(false);
                }
            }}
        >
            <Icon name={tone === "success" ? "check" : "info"} />
            <div className="notification-content" role={tone === "error" ? "alert" : "status"}>
                <p>{message}</p>
                {code && <span className="notification-code">{code}</span>}
                {validationDetails.length > 0 && (
                    <ul>
                        {validationDetails.map(function ({ field, message: detail }, index) {
                            return (
                                <li key={index}>
                                    {field ? `${field}: ` : ""}
                                    {detail}
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
            <button
                type="button"
                className="icon-button"
                aria-label="Cerrar notificación"
                onClick={() => onDismiss(id)}
            >
                <Icon name="close" />
            </button>
        </div>
    );
}

export default function NotificationProvider(props: PropsWithChildren) {
    const [notifications, setNotifications] = useState<NotificationMessage[]>([]);
    const nextId = useRef<number>(0);
    const showMessage = useCallback((params: MessageParams): void => {
        const id = ++nextId.current;
        setNotifications((current) => [...current, { ...params, id }]);
    }, []);
    const dismissMessage = useCallback((id: number): void => {
        setNotifications((current) => current.filter(({ id: messageId }) => messageId !== id));
    }, []);

    return (
        <NOTIFICATION_CONTEXT.Provider value={{ showMessage }}>
            {props.children}
            <section className="notification-region" aria-label="Notificaciones">
                {notifications.map(function (notification) {
                    return (
                        <Notification key={notification.id} notification={notification} onDismiss={dismissMessage} />
                    );
                })}
            </section>
        </NOTIFICATION_CONTEXT.Provider>
    );
}
