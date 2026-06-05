/**
 * Scroll Lock Utility
 * -------------------
 * Manages scroll locking on the page container using a reference counter.
 * This prevents sibling overlays (e.g., Modals, Draw Reveals, Level Up celebrations)
 * from conflicting over scroll locking and leaving the view permanently frozen.
 */

let lockCount = 0;

export const lockScroll = () => {
  const scrollContainer = document.querySelector('[data-page-scroll="true"]');
  if (!scrollContainer || !(scrollContainer instanceof HTMLElement)) return;

  lockCount++;
  if (lockCount === 1) {
    scrollContainer.classList.add('scroll-locked');
  }
};

export const unlockScroll = () => {
  const scrollContainer = document.querySelector('[data-page-scroll="true"]');
  if (!scrollContainer || !(scrollContainer instanceof HTMLElement)) return;

  lockCount = Math.max(0, lockCount - 1);
  if (lockCount === 0) {
    scrollContainer.classList.remove('scroll-locked');
  }
};
