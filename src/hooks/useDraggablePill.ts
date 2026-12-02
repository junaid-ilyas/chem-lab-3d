import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';

interface Point {
  x: number;
  y: number;
}

interface DragState extends Point {
  pointerId: number;
  startX: number;
  startY: number;
  moved: boolean;
}

interface UseDraggablePillOptions {
  enabled: boolean;
  containerRef: RefObject<HTMLElement | null>;
  pillRef: RefObject<HTMLElement | null>;
}

export const useDraggablePill = ({
  enabled,
  containerRef,
  pillRef,
}: UseDraggablePillOptions) => {
  const [position, setPosition] = useState<Point | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const suppressClickRef = useRef(false);

  const readPosition = useCallback((): Point | null => {
    const container = containerRef.current;
    const pill = pillRef.current;
    if (!container || !pill) return null;

    const containerRect = container.getBoundingClientRect();
    const pillRect = pill.getBoundingClientRect();
    return {
      x: pillRect.left - containerRect.left,
      y: pillRect.top - containerRect.top,
    };
  }, [containerRef, pillRef]);

  useLayoutEffect(() => {
    if (!enabled || position) return;
    const measuredPosition = readPosition();
    if (measuredPosition) setPosition(measuredPosition);
  }, [enabled, position, readPosition]);

  useEffect(() => {
    const clampPosition = () => {
      const container = containerRef.current;
      const pill = pillRef.current;
      if (!container || !pill) return;

      const containerRect = container.getBoundingClientRect();
      const pillRect = pill.getBoundingClientRect();
      setPosition((previous) => {
        if (!previous) return previous;
        return {
          x: Math.max(0, Math.min(previous.x, containerRect.width - pillRect.width)),
          y: Math.max(0, Math.min(previous.y, containerRect.height - pillRect.height)),
        };
      });
    };

    window.addEventListener('resize', clampPosition);
    return () => window.removeEventListener('resize', clampPosition);
  }, [containerRef, pillRef]);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (!enabled || event.button !== 0) return;

      const target = event.target;
      if (
        target instanceof Element &&
        target.closest('button') &&
        target.closest('button') !== event.currentTarget
      ) {
        return;
      }

      const origin = position ?? readPosition();
      if (!origin) return;

      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        x: origin.x,
        y: origin.y,
        moved: false,
      };
      suppressClickRef.current = false;
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    [enabled, position, readPosition]
  );

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      const drag = dragRef.current;
      if (!enabled || !drag || drag.pointerId !== event.pointerId) return;

      const deltaX = event.clientX - drag.startX;
      const deltaY = event.clientY - drag.startY;
      if (!drag.moved && Math.hypot(deltaX, deltaY) < 4) return;

      drag.moved = true;
      suppressClickRef.current = true;

      const container = containerRef.current;
      const pill = pillRef.current;
      if (!container || !pill) return;

      const containerRect = container.getBoundingClientRect();
      const pillRect = pill.getBoundingClientRect();
      setPosition({
        x: Math.max(0, Math.min(drag.x + deltaX, containerRect.width - pillRect.width)),
        y: Math.max(0, Math.min(drag.y + deltaY, containerRect.height - pillRect.height)),
      });
    },
    [containerRef, enabled, pillRef]
  );

  const onPointerUp = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragRef.current = null;
  }, []);

  const onPointerCancel = useCallback(() => {
    dragRef.current = null;
    suppressClickRef.current = false;
  }, []);

  const onClick = useCallback(
    (event: React.MouseEvent<HTMLElement>, activate: () => void) => {
      if (suppressClickRef.current) {
        event.preventDefault();
        event.stopPropagation();
        suppressClickRef.current = false;
        return;
      }
      activate();
    },
    []
  );

  return {
    position,
    positionStyle: position
      ? { left: `${position.x}px`, top: `${position.y}px`, right: 'auto' as const }
      : undefined,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onClick,
  };
};
