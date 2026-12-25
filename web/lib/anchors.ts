// The home page renders each application twice: a table row (md and up) and a
// card (below md). Ids must be unique, so each has its own, and links pick the
// one that is visible. Browser-only: call it from event handlers or client state.
export const TABLE_MIN_WIDTH = '(min-width: 48rem)'; // Tailwind's md breakpoint

export const rowAnchorId = (id: number) => `app-${id}`;
export const cardAnchorId = (id: number) => `app-card-${id}`;

// An archived application is only listed under its filter (RF17).
export function applicationHref(id: number, archived = false): string {
  const anchor = window.matchMedia(TABLE_MIN_WIDTH).matches ? rowAnchorId(id) : cardAnchorId(id);
  return `/${archived ? '?archived=1' : ''}#${anchor}`;
}
