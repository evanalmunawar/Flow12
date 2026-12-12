import { useEffect, useMemo, useRef, useState } from "react";

/** Command palette ringan: cari node untuk ditambahkan, dibuka dengan Ctrl+K. */
export default function CommandSearch({ open, onClose, commands }) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQ("");
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = term ? commands.filter((c) => c.label.toLowerCase().includes(term) || c.group?.toLowerCase().includes(term)) : commands;
    return list.slice(0, 40);
  }, [q, commands]);

  if (!open) return null;

  const run = (cmd) => {
    cmd?.action();
    onClose();
  };

  return (
    <div className="cmdsearch-overlay" onClick={onClose}>
      <div className="cmdsearch" onClick={(e) => e.stopPropagation()}>
        <div className="cmdsearch-input-row">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.3-4.3" />
          </svg>
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            placeholder="Cari node atau perintah…"
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, results.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                run(results[active]);
              } else if (e.key === "Escape") {
                onClose();
              }
            }}
          />
          <kbd>Esc</kbd>
        </div>
        <ul className="cmdsearch-list">
          {results.map((c, i) => (
            <li key={c.id}>
              <button className={i === active ? "is-active" : ""} onMouseEnter={() => setActive(i)} onClick={() => run(c)}>
                <span className={`cmd-dot cmd-dot-${c.group || "default"}`} />
                <span className="cmd-label">{c.label}</span>
                {c.hint && <span className="cmd-hint">{c.hint}</span>}
              </button>
            </li>
          ))}
          {!results.length && <li className="cmd-empty">Tidak ada hasil.</li>}
        </ul>
      </div>
    </div>
  );
}
