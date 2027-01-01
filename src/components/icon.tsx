import type { SVGProps } from "react";

const ICON_PATHS = Object.freeze({
    folder: "M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10H3Z",
    home: "m3 11 9-8 9 8M5 10v11h5v-7h4v7h5V10",
    transfer: "M7 3v16m-4-4 4 4 4-4M17 21V5m-4 4 4-4 4 4",
    arrow: "M5 12h14m-6-6 6 6-6 6",
    close: "m6 6 12 12M6 18 18 6",
    menu: "M4 6h16M4 12h16M4 18h16",
    lock: "M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5Zm7 5v2",
    cloud: "M7 18H6a4 4 0 0 1-1-8 7 7 0 0 1 13-1 4.5 4.5 0 0 1 0 9h-1m-5 3V11m-4 4 4-4 4 4",
    info: "M12 11v6m0-10v1M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0",
    check: "m5 12 4 4L19 6",
    refresh: "M20 7v5h-5M4 17v-5h5m-4-4a8 8 0 0 1 14-2l1 3M4 15l1 3a8 8 0 0 0 14-2",
    grid: "M3 3h7v7H3Zm11 0h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z",
    list: "M8 5h13M8 12h13M8 19h13M3 5h1M3 12h1M3 19h1",
    file: "M6 3h8l4 4v14H6Zm8 0v5h4M9 12h6m-6 4h6"
} as const);

interface IconProps extends SVGProps<SVGSVGElement> {
    readonly name: keyof typeof ICON_PATHS;
}

export default function Icon(props: IconProps) {
    const { name, ...attributes } = props;
    return (
        <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
            {...attributes}
        >
            <path d={ICON_PATHS[name]} />
        </svg>
    );
}
