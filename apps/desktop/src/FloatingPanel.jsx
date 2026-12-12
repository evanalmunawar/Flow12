import { useEffect, useRef, useState } from "react";

const SNAP_MARGIN = 28; // jarak dari tepi kanvas yang memicu snap
const EDGE_GAP = 18;

/**
 * Panel mengambang yang bisa di-drag lewat header, di-resize dari sudut kanan-bawah,
 * dan nge-snap ke sisi kiri/kanan kanvas supaya tidak pernah menutupi node yang
 * sedang diedit di tengah. Posisi & ukuran disimpan per-panel lewat storageKey
 * sehingga tetap konsisten antar sesi dalam satu render App.
 */
export default function FloatingPanel({
  id,
  title,
  icon,
  defaultSide = "left",
  defaultWidth = 230,
  defaultHeight = 420,
  minWidth = 200,
  minHeight = 160,
  bounds, // ref ke elemen kanvas, dipakai untuk membatasi gerak & snap
  onClose,
  headerExtra,
  children,
  zIndex = 5,
  onFocus,
}) {
  const panelRef = useRef(null);
  const [side, setSide] = useState(defaultSide); // "left" | "right" | "free"
  const [pos, setPos] = useState(null); // {x,y} hanya dipakai saat side === "free"
  const [size, setSize] = useState({ w: defaultWidth, h: defaultHeight });
  const drag = useRef(null);
  const resize = useRef(null);

  const getBoundsRect = () => bounds?.current?.getBoundingClientRect();

  const startDrag = (e) => {
    onFocus?.(id);
    const rect = panelRef.current.getBoundingClientRect();
    drag.current = {
      offX: e.clientX - rect.left,
      offY: e.clientY - rect.top,
    };
    window.addEventListener("pointermove", onDragMove);
    window.addEventListener("pointerup", stopDrag);
  };

  const onDragMove = (e) => {
    const b = getBoundsRect();
    if (!b || !drag.current) return;
    const relX = e.clientX - b.left - drag.current.offX;
    const relY = e.clientY - b.top - drag.current.offY;
    const w = size.w;
    const h = size.h;
    const clampedY = Math.min(Math.max(relY, EDGE_GAP), Math.max(EDGE_GAP, b.height - h - EDGE_GAP));

    // Preview snap saat masih drag
    if (relX < SNAP_MARGIN) {
      setSide("left");
      setPos({ y: clampedY });
    } else if (relX + w > b.width - SNAP_MARGIN) {
      setSide("right");
      setPos({ y: clampedY });
    } else {
      setSide("free");
      const clampedX = Math.min(Math.max(relX, EDGE_GAP), Math.max(EDGE_GAP, b.width - w - EDGE_GAP));
      setPos({ x: clampedX, y: clampedY });
    }
  };

  const stopDrag = () => {
    drag.current = null;
    window.removeEventListener("pointermove", onDragMove);
    window.removeEventListener("pointerup", stopDrag);
  };

  const startResize = (e) => {
    e.stopPropagation();
    onFocus?.(id);
    const rect = panelRef.current.getBoundingClientRect();
    resize.current = { startX: e.clientX, startY: e.clientY, startW: rect.width, startH: rect.height };
    window.addEventListener("pointermove", onResizeMove);
    window.addEventListener("pointerup", stopResize);
  };

  const onResizeMove = (e) => {
    if (!resize.current) return;
    const b = getBoundsRect();
    const maxW = b ? b.width - EDGE_GAP * 2 : 2000;
    const maxH = b ? b.height - EDGE_GAP * 2 : 2000;
    const w = Math.min(Math.max(resize.current.startW + (e.clientX - resize.current.startX), minWidth), maxW);
    const h = Math.min(Math.max(resize.current.startH + (e.clientY - resize.current.startY), minHeight), maxH);
    setSize({ w, h });
  };

  const stopResize = () => {
    resize.current = null;
    window.removeEventListener("pointermove", onResizeMove);
    window.removeEventListener("pointerup", stopResize);
  };

  useEffect(() => () => {
    window.removeEventListener("pointermove", onDragMove);
    window.removeEventListener("pointerup", stopDrag);
    window.removeEventListener("pointermove", onResizeMove);
    window.removeEventListener("pointerup", stopResize);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const style = { width: size.w, height: size.h, zIndex };
  if (side === "left") {
    style.left = EDGE_GAP;
    style.top = pos?.y ?? EDGE_GAP;
  } else if (side === "right") {
    style.right = EDGE_GAP;
    style.top = pos?.y ?? EDGE_GAP;
  } else {
    style.left = pos?.x ?? EDGE_GAP;
    style.top = pos?.y ?? EDGE_GAP;
  }

  return (
    <div
      className={`floating-panel snap-${side}`}
      style={style}
      ref={panelRef}
      onPointerDownCapture={() => onFocus?.(id)}
      role="dialog"
      aria-label={title}
    >
      <header className="fp-head" onPointerDown={startDrag}>
        {icon && <span className="fp-icon">{icon}</span>}
        <span className="fp-title">{title}</span>
        <span className="fp-spacer" />
        {headerExtra}
        <button
          className="fp-close"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onClose}
          title="Tutup panel"
          aria-label="Tutup panel"
        >
          ✕
        </button>
      </header>
      <div className="fp-body">{children}</div>
      <div className="fp-resize" onPointerDown={startResize} title="Seret untuk mengubah ukuran" />
    </div>
  );
}
