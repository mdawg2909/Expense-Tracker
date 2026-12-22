/**
 * Move between tabs from a link. The app can run inside a host page (a Claude
 * artifact) that may treat link taps as leaving the page, so the switch is
 * made here and the link's own navigation is cancelled. The href stays, so the
 * link still works with scripting off and reads as a link.
 */
export const go = (tab: string) => (e: MouseEvent) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault();
  if (location.hash !== `#${tab}`) location.hash = tab;
};
