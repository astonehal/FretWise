import type { ReactNode } from 'react';

// Decorative line icons. The text beside each one carries the meaning, so all are hidden from
// assistive technology.
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function LibraryIcon() {
  return (
    <Icon>
      <path d="M9 18V6l11-2v12" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="17" cy="16" r="3" />
    </Icon>
  );
}

export function PracticeIcon() {
  return (
    <Icon>
      <circle cx="12" cy="12" r="9" />
      <path d="M10 8.5v7l6-3.5z" />
    </Icon>
  );
}

export function ReviewIcon() {
  return (
    <Icon>
      <path d="M3 10v4M7 6v12M11 3v18M15 8v8M19 5v14M22 11v2" />
    </Icon>
  );
}

export function NotFoundIcon() {
  return (
    <Icon>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4M9 9l4 4M13 9l-4 4" />
    </Icon>
  );
}

export function FolderIcon() {
  return (
    <Icon>
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </Icon>
  );
}

export function UpIcon() {
  return (
    <Icon>
      <path d="M12 20V5M5 12l7-7 7 7" />
    </Icon>
  );
}

export function RootIcon() {
  return (
    <Icon>
      <path d="M3 11l9-7 9 7M6 10v10h12V10" />
    </Icon>
  );
}

export function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
      <path
        className="brand-pick"
        d="M16 30C9 23 3 15 3 9.5 3 4 9 2 16 2s13 2 13 7.5C29 15 23 23 16 30Z"
      />
      <path className="brand-wave" d="M8 11v4M12 8v10M16 11v5M20 7v12M24 11v4" />
    </svg>
  );
}
