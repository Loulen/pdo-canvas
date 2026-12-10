// The few icons the screen draws, in the shape `@pdo/extension-ui` expects of
// an icon (a `lucide-react` icon's props), so no icon library is bundled.
import type { Icon } from "@pdo/extension-ui";
import type { ReactNode } from "react";

function icon(paths: ReactNode): Icon {
  return function SvgIcon({ size = 14, strokeWidth = 2, className, "aria-hidden": ariaHidden = true }) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden={ariaHidden}
      >
        {paths}
      </svg>
    );
  };
}

export const PlusIcon = icon(
  <>
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </>,
);

export const CloseIcon = icon(
  <>
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </>,
);

export const GridIcon = icon(
  <>
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <path d="M12 3v18" />
    <path d="M3 12h18" />
  </>,
);

export const OpenIcon = icon(
  <>
    <path d="M15 3h6v6" />
    <path d="M10 14 21 3" />
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
  </>,
);

export const TerminalIcon = icon(
  <>
    <path d="m4 17 6-6-6-6" />
    <path d="M12 19h8" />
  </>,
);
