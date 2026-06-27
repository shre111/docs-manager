export function initials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "?";
}

const AVATAR_COLORS = [
  "bg-rose-500",
  "bg-amber-500",
  "bg-emerald-500",
  "bg-sky-500",
  "bg-violet-500",
  "bg-fuchsia-500",
  "bg-cyan-600",
  "bg-indigo-500",
];

function hashKey(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return hash;
}

export function colorFor(key: string): string {
  return AVATAR_COLORS[hashKey(key) % AVATAR_COLORS.length];
}

// Concrete hex colors for live collaboration carets/avatars (CSS values, not classes).
const CARET_COLORS = [
  "#ef4444",
  "#f59e0b",
  "#10b981",
  "#0ea5e9",
  "#8b5cf6",
  "#d946ef",
  "#0891b2",
  "#6366f1",
];

export function caretColorFor(key: string): string {
  return CARET_COLORS[hashKey(key) % CARET_COLORS.length];
}

export function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export const ROLE_LABEL: Record<string, string> = {
  EDITOR: "Editor",
  COMMENTER: "Commenter",
  VIEWER: "Viewer",
  owner: "Owner",
  editor: "Editor",
  commenter: "Commenter",
  viewer: "Viewer",
};
