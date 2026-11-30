import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

function IconBase(props: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    />
  );
}

export function CRMSyncIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M20 7v5h-5M4 17v-5h5" />
      <path d="M5.6 9a7 7 0 0 1 11.6-2L20 12M4 12l2.8 5a7 7 0 0 0 11.6-2" />
    </IconBase>
  );
}

export function SalesforceBadgeIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M7.2 17.5a4.2 4.2 0 0 1-1.6-8.1A5.3 5.3 0 0 1 15.7 8a4.2 4.2 0 1 1 1.1 8.3H7.2Z" />
      <path d="M9 12.5h6M10 10.5v4" />
    </IconBase>
  );
}

export function HubSpotBadgeIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="13" r="3" />
      <circle cx="18" cy="6" r="1.5" />
      <circle cx="6" cy="8" r="1" />
      <path d="m14.1 10.9 2.8-3.8M9 11 6.8 8.8M12 10V5" />
      <circle cx="12" cy="4" r="1" />
    </IconBase>
  );
}

export function TranscriptIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M5 4.5h14v11H9l-4 4v-15Z" />
      <path d="M8 8h8M8 11.5h6" />
    </IconBase>
  );
}

export function MicIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="9" y="3" width="6" height="12" rx="3" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6" />
    </IconBase>
  );
}

export function SparklesIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m12 3 1.2 5.8L19 10l-5.8 1.2L12 17l-1.2-5.8L5 10l5.8-1.2L12 3Z" />
      <path d="m19 15 .6 2.4L22 18l-2.4.6L19 21l-.6-2.4L16 18l2.4-.6L19 15ZM5 3l.5 2L7.5 5.5l-2 .5L5 8l-.5-2-2-.5 2-.5L5 3Z" />
    </IconBase>
  );
}

export function ActionCheckboxIcon({
  checked,
  ...props
}: IconProps & { checked: boolean }) {
  return (
    <IconBase {...props}>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      {checked && <path d="m8 12 2.5 2.5L16.5 9" />}
    </IconBase>
  );
}

export function TimelineActivityIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7v5l3 2" />
    </IconBase>
  );
}

export function FilterTabsIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 6h16M7 12h10M10 18h4" />
    </IconBase>
  );
}

export function EnvelopeIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m4 7 8 6 8-6" />
    </IconBase>
  );
}

export function PhoneIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M7 3h3l2 5-2 1.5a14 14 0 0 0 4.5 4.5L16 12l5 2v3c0 1.1-.9 2-2 2C10.7 19 5 13.3 5 5c0-1.1.9-2 2-2Z" />
    </IconBase>
  );
}

export function CalendarIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
    </IconBase>
  );
}

export function NoteIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M5 3h11l3 3v15H5V3Z" />
      <path d="M8 11h8M8 15h8M15 3v4h4" />
    </IconBase>
  );
}

export function SendIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m21 3-7.5 18-3.8-7.7L2 9.5 21 3Z" />
      <path d="M9.7 13.3 21 3" />
    </IconBase>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m5 12 4 4L19 6" />
    </IconBase>
  );
}
