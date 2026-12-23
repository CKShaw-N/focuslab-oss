// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

/** Small, code-native pixel illustrations: no bitmap downloads or 3D effects. */
export function PixelModuleArt({ moduleId, className }: { moduleId: string; className?: string }) {
  const palace = moduleId === "memory-palace";
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className={className}
      viewBox="0 0 32 32"
      shapeRendering="crispEdges"
    >
      <g fill="#28331b">
        <path d="M4 26h24v2H4zM6 28h20v1H6z" />
        <path d="M2 8h2v2H2zM27 5h2v2h-2zM25 25h2v2h-2z" />
      </g>
      {palace ? (
        <>
          <path fill="#a3b879" d="M5 12h7v14H5zM20 12h7v14h-7zM12 8h8v18h-8z" />
          <path
            fill="#c4ff00"
            d="M4 8h2v4H4zM7 8h2v4H7zM10 8h2v4h-2zM20 8h2v4h-2zM23 8h2v4h-2zM26 8h2v4h-2zM12 5h2v3h-2zM15 5h2v3h-2zM18 5h2v3h-2zM16 1h1v4h-1zM17 1h5v2h-5z"
          />
          <path
            fill="#11170d"
            d="M7 15h3v4H7zM22 15h3v4h-3zM15 10h2v3h-2zM14 20h4v6h-4zM15 18h2v2h-2z"
          />
          <path fill="#edf4db" d="M7 15h1v2H7zM22 15h1v2h-1zM15 10h1v1h-1z" />
          <path fill="#c4ff00" d="M14 27h4v2h-4zM12 29h6v2h-6z" />
        </>
      ) : (
        <>
          <path fill="#a3b879" d="M4 13h10v1h4v-1h10v13H18v1h-4v-1H4z" />
          <path fill="#edf4db" d="M6 14h7v1h2v9h-2v-1H6zM17 15h2v-1h7v9h-7v1h-2z" />
          <path fill="#526b35" d="M8 17h5v1H8zM8 20h5v1H8zM19 17h5v1h-5zM19 20h5v1h-5z" />
          <path fill="#c4ff00" d="M7 3h15v2h2v5h-2v2h-8v2h-2v-2H7V10H5V5h2z" />
          <path fill="#11170d" d="M9 7h2v2H9zM14 7h2v2h-2zM19 7h2v2h-2z" />
          <path fill="#c4ff00" d="M15 25h2v5l-1-1-1 1z" />
        </>
      )}
    </svg>
  );
}
