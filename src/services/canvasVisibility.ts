/**
 * Subscribes a heavy rendering element (e.g. WebGL <canvas> host) to both
 * document visibility changes and CSS content-visibility state transitions.
 */
export function subscribeCanvasVisibility(
  container: HTMLElement,
  onVisibilityChange: (visible: boolean) => void
): () => void {
  let isDocVisible = !document.hidden;
  let isContentVisible = true;

  const notify = () => {
    onVisibilityChange(isDocVisible && isContentVisible);
  };

  const handleVisibilityChange = () => {
    isDocVisible = !document.hidden;
    notify();
  };

  const handleContentVisibilityChange = (event: Event) => {
    const skipped = (event as Event & { skipped?: boolean }).skipped;
    if (typeof skipped === 'boolean') {
      isContentVisible = !skipped;
      notify();
    }
  };

  document.addEventListener('visibilitychange', handleVisibilityChange);
  container.addEventListener('contentvisibilityautostatechange', handleContentVisibilityChange);

  return () => {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    container.removeEventListener('contentvisibilityautostatechange', handleContentVisibilityChange);
  };
}
