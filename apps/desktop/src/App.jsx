import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Background,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
} from "@xyflow/react";
import { api, canUseFiles, pickOpenPath, pickSavePath } from "./api";
import { newNode, toFlow, toWorkflow, wouldCycle } from "./convert";
import { KINDS, PALETTE } from "./kinds";
import StepNode from "./StepNode";
import Inspector from "./Inspector";
import { TEMPLATES } from "./templates";
import FloatingPanel from "./FloatingPanel";
import CommandSearch from "./CommandSearch";

const nodeTypes = { step: StepNode };
const WAKTU = new Intl.DateTimeFormat("id-ID", { dateStyle: "short", timeStyle: "medium" });
const errText = (e) => (typeof e === "string" ? e : e?.message || String(e));
const isTypingTarget = (el) => el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);

function Editor({ workflow, onSaved, onDeleted, onDirty }) {
  const flow = useReactFlow();
  const canvasRef = useRef(null);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [name, setName] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [dirty, setDirty] = useState(false);
  const [saveState, setSaveState] = useState("saved"); // "saved" | "saving" | "unsaved"
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [runs, setRuns] = useState([]);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Floating panels
  const [libraryOpen, setLibraryOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [panelOrder, setPanelOrder] = useState(["library", "inspector"]);
  const bringToFront = (id) => setPanelOrder((o) => [...o.filter((p) => p !== id), id]);

  // Execution console (bottom, resizable height)
  const [consoleTab, setConsoleTab] = useState("overview");
  const [consoleHeight, setConsoleHeight] = useState(150);
  const [consoleExpanded, setConsoleExpanded] = useState(false);
  const consoleDrag = useRef(null);

  const base = useRef(workflow);
  const historyStack = useRef([]);
  const futureStack = useRef([]);
  const skipHistory = useRef(false);

  useEffect(() => {
    const loaded = toFlow(workflow);
    base.current = workflow;
    setNodes(loaded.nodes);
    setEdges(loaded.edges);
    setName(workflow.name);
    setEnabled(workflow.enabled);
    setDirty(false);
    setSaveState("saved");
    setMessage(null);
    setConfirmDelete(false);
    historyStack.current = [];
    futureStack.current = [];
    api.history({ id: workflow.id }).then(setRuns).catch(() => setRuns([]));
    setTimeout(() => flow.fitView({ padding: 0.3, maxZoom: 1 }), 50);
  }, [workflow.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => onDirty(dirty), [dirty]); // eslint-disable-line react-hooks/exhaustive-deps

  const selected = nodes.find((n) => n.selected);
  const touch = () => {
    setDirty(true);
    setSaveState("unsaved");
  };

  const snapshot = () => ({
    nodes: nodes.map((n) => ({ ...n, data: { ...n.data } })),
    edges: edges.map((e) => ({ ...e })),
  });
  const pushHistory = () => {
    if (skipHistory.current) return;
    historyStack.current.push(snapshot());
    if (historyStack.current.length > 50) historyStack.current.shift();
    futureStack.current = [];
  };
  const undo = () => {
    if (!historyStack.current.length) return;
    const prev = historyStack.current.pop();
    futureStack.current.push(snapshot());
    skipHistory.current = true;
    setNodes(prev.nodes);
    setEdges(prev.edges);
    skipHistory.current = false;
    touch();
  };
  const redo = () => {
    if (!futureStack.current.length) return;
    const next = futureStack.current.pop();
    historyStack.current.push(snapshot());
    skipHistory.current = true;
    setNodes(next.nodes);
    setEdges(next.edges);
    skipHistory.current = false;
    touch();
  };

  const patchNode = (id, patch) => {
    pushHistory();
    setNodes((all) => all.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)));
    touch();
  };

  const onConnect = useCallback(
    (c) => {
      if (c.source === c.target || wouldCycle(edges, c.source, c.target)) {
        setMessage({ kind: "error", text: "Sambungan ini membuat alur berputar, jadi ditolak." });
        return;
      }
      pushHistory();
      setEdges((all) => [
        ...all.filter((e) => !(e.source === c.source && e.sourceHandle === c.sourceHandle)),
        { id: `${c.source}:${c.sourceHandle}`, ...c },
      ]);
      setMessage(null);
      touch();
    },
    [edges, setEdges], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const addNode = (type) => {
    pushHistory();
    const anchor = selected ?? nodes[nodes.length - 1];
    const at = { x: (anchor?.position.x ?? 0) + 280, y: anchor?.position.y ?? 120 };
    while (nodes.some((n) => Math.abs(n.position.x - at.x) < 200 && Math.abs(n.position.y - at.y) < 90)) {
      at.y += 110;
    }
    const node = newNode(type, at);
    setNodes((all) => [...all.map((n) => ({ ...n, selected: false })), { ...node, selected: true }]);
    setInspectorOpen(true);
    bringToFront("inspector");
    touch();
    setTimeout(() => flow.fitView({ padding: 0.3, maxZoom: 1, duration: 250 }), 30);
  };

  const retype = (id, type) =>
    patchNode(id, {
      form: { type, ...KINDS[type].blank() },
      label: KINDS[type].title,
    });

  const removeNode = (id) => {
    pushHistory();
    setNodes((all) => all.filter((n) => n.id !== id));
    setEdges((all) => all.filter((e) => e.source !== id && e.target !== id));
    touch();
  };

  const build = () => ({
    ...toWorkflow(base.current, nodes, edges),
    name: name.trim() || "Tanpa nama",
    enabled,
  });

  const save = async () => {
    setSaveState("saving");
    try {
      const saved = await api.save_workflow({ workflow: build() });
      base.current = saved;
      setDirty(false);
      setSaveState("saved");
      onSaved(saved);
      return true;
    } catch (e) {
      setMessage({ kind: "error", text: errText(e) });
      setSaveState("unsaved");
      return false;
    }
  };

  const run = async () => {
    setBusy(true);
    setMessage(null);
    try {
      if (dirty && !(await save())) return;
      const result = await api.run_workflow({ id: workflow.id });
      const status = Object.fromEntries(result.steps.map((s) => [s.node_id, s.status]));
      setNodes((all) => all.map((n) => ({ ...n, data: { ...n.data, status: status[n.id] } })));
      setRuns(await api.history({ id: workflow.id }));
      setConsoleTab("overview");
      setConsoleExpanded(true);
      setMessage({
        kind: result.status === "success" ? "ok" : "error",
        text: result.status === "success" ? "Selesai tanpa error." : "Eksekusi berhenti karena ada node yang gagal.",
      });
    } catch (e) {
      setMessage({ kind: "error", text: errText(e) });
    } finally {
      setBusy(false);
    }
  };

  const exportIt = async () => {
    if (!canUseFiles) {
      setMessage({ kind: "error", text: "Ekspor hanya tersedia di aplikasi desktop." });
      return;
    }
    try {
      if (dirty && !(await save())) return;
      const path = await pickSavePath(`${(name.trim() || "workflow").replace(/[\\/:*?"<>|]/g, "_")}.json`);
      if (!path) return;
      await api.export_workflow({ id: workflow.id, path });
      setMessage({ kind: "ok", text: "Workflow diekspor." });
    } catch (e) {
      setMessage({ kind: "error", text: errText(e) });
    }
  };

  const labels = useMemo(() => Object.fromEntries(nodes.map((n) => [n.id, n.data.label])), [nodes]);

  const commands = useMemo(() => {
    const nodeCmds = PALETTE.flatMap(([, kinds]) =>
      kinds.map((k) => ({
        id: `add-${k}`,
        label: `Tambah node: ${KINDS[k].title}`,
        group: KINDS[k].group,
        hint: "Node",
        action: () => addNode(k),
      })),
    );
    return [
      ...nodeCmds,
      { id: "run", label: "Jalankan workflow", group: "action", hint: "Ctrl+Enter", action: run },
      { id: "save", label: "Simpan workflow", group: "action", hint: "Ctrl+S", action: save },
      {
        id: "toggle-library",
        label: libraryOpen ? "Tutup Node Library" : "Buka Node Library",
        group: "default",
        hint: "Ctrl+Space",
        action: () => setLibraryOpen((v) => !v),
      },
      {
        id: "toggle-console",
        label: consoleExpanded ? "Perkecil Execution Console" : "Perbesar Execution Console",
        group: "default",
        action: () => setConsoleExpanded((v) => !v),
      },
      { id: "undo", label: "Undo", group: "default", hint: "Ctrl+Z", action: undo },
      { id: "redo", label: "Redo", group: "default", hint: "Ctrl+Shift+Z", action: redo },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [libraryOpen, consoleExpanded, nodes, selected]);

  useEffect(() => {
    const onKey = (e) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      if (e.code === "Space") {
        e.preventDefault();
        setLibraryOpen((v) => !v);
      } else if (e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen(true);
      } else if (e.key.toLowerCase() === "s") {
        e.preventDefault();
        save();
      } else if (e.key === "Enter") {
        e.preventDefault();
        run();
      } else if (e.key.toLowerCase() === "z" && e.shiftKey) {
        if (isTypingTarget(document.activeElement)) return;
        e.preventDefault();
        redo();
      } else if (e.key.toLowerCase() === "z") {
        if (isTypingTarget(document.activeElement)) return;
        e.preventDefault();
        undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty, nodes, edges, name, enabled]);

  const startConsoleResize = (e) => {
    consoleDrag.current = { startY: e.clientY, startH: consoleHeight };
    const onMove = (ev) => {
      if (!consoleDrag.current) return;
      const delta = consoleDrag.current.startY - ev.clientY;
      const h = Math.min(Math.max(consoleDrag.current.startH + delta, 46), 520);
      setConsoleHeight(h);
      setConsoleExpanded(h > 100);
    };
    const onUp = () => {
      consoleDrag.current = null;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const lastRun = runs[0];

  return (
    <div className="editor">
      <header className="topbar">
        <div className="title-group">
          <button
            type="button"
            className={`status-pill ${enabled ? "is-on" : ""}`}
            title="Jadwal dan pantau folder hanya berjalan saat aktif"
            onClick={() => {
              setEnabled((v) => !v);
              touch();
            }}
          >
            <span className="status-dot" />
            {enabled ? "Aktif" : "Nonaktif"}
          </button>
          <input
            className="title-input"
            aria-label="Nama workflow"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              touch();
            }}
          />
        </div>

        <button
          className={`btn btn-small btn-toggle ${libraryOpen ? "is-active" : ""}`}
          onClick={() => setLibraryOpen((v) => !v)}
          title="Node Library (Ctrl+Space)"
        >
          <LibraryIcon />
          Node Library
        </button>

        <button className="btn btn-small btn-search" onClick={() => setCmdOpen(true)} title="Cari (Ctrl+K)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.3-4.3" />
          </svg>
          <span>Cari</span>
          <kbd>Ctrl K</kbd>
        </button>

        <span className="spacer" />
        {message && <span className={`msg msg-${message.kind}`}>{message.text}</span>}

        <SaveStatus state={saveState} />

        <button className="btn" onClick={exportIt} title="Simpan salinan workflow ini sebagai file .json">
          Ekspor
        </button>
        <button className="btn btn-run" onClick={run} disabled={busy} title="Jalankan workflow (Ctrl+Enter)">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M8 5v14l11-7z" />
          </svg>
          {busy ? "Berjalan…" : "Jalankan"}
        </button>
      </header>

      <div className="workspace workspace-canvasfull">
        <main className="canvas" ref={canvasRef}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={(c) => {
              onNodesChange(c);
              if (c.some((x) => x.type === "position" && x.dragging === false)) {
                pushHistory();
                touch();
              }
              if (c.some((x) => x.type === "select" && x.selected)) {
                setInspectorOpen(true);
                bringToFront("inspector");
              }
              if (c.some((x) => x.type === "remove")) touch();
            }}
            onEdgesChange={(c) => {
              onEdgesChange(c);
              if (c.some((x) => x.type === "remove")) touch();
            }}
            onConnect={onConnect}
            deleteKeyCode={["Delete", "Backspace"]}
            colorMode="dark"
            defaultEdgeOptions={{ animated: false }}
            fitViewOptions={{ padding: 0.3 }}
          >
            <Background gap={22} size={1.2} color="#2A2A2A" />
            <Controls showInteractive={false} position="bottom-left" style={{ marginBottom: consoleHeight + 16 }} />
          </ReactFlow>

          {libraryOpen && (
            <FloatingPanel
              id="library"
              title="Node Library"
              icon={<LibraryIcon />}
              defaultSide="left"
              defaultWidth={232}
              defaultHeight={400}
              bounds={canvasRef}
              onClose={() => setLibraryOpen(false)}
              zIndex={panelOrder.indexOf("library") + 2}
              onFocus={bringToFront}
            >
              <div className="palette-float">
                {PALETTE.map(([title, kinds]) => (
                  <section key={title}>
                    <h3>{title}</h3>
                    {kinds.map((k) => (
                      <button key={k} className={`chip chip-${KINDS[k].group}`} onClick={() => addNode(k)}>
                        {KINDS[k].title}
                      </button>
                    ))}
                  </section>
                ))}
                <section className="palette-foot">
                  {confirmDelete ? (
                    <button className="btn btn-danger" onClick={() => onDeleted(workflow.id)}>
                      Yakin hapus?
                    </button>
                  ) : (
                    <button className="btn btn-ghost" onClick={() => setConfirmDelete(true)}>
                      Hapus workflow
                    </button>
                  )}
                </section>
              </div>
            </FloatingPanel>
          )}

          {inspectorOpen && selected && (
            <FloatingPanel
              id="inspector"
              title={`Inspector — ${selected.data.label}`}
              icon={<InspectorIcon />}
              defaultSide="right"
              defaultWidth={320}
              defaultHeight={420}
              bounds={canvasRef}
              onClose={() => setInspectorOpen(false)}
              zIndex={panelOrder.indexOf("inspector") + 2}
              onFocus={bringToFront}
            >
              <Inspector
                key={selected.id}
                node={selected}
                onChange={(patch) => patchNode(selected.id, patch)}
                onRetype={(type) => retype(selected.id, type)}
                onRemove={() => removeNode(selected.id)}
              />
            </FloatingPanel>
          )}

          {!selected && (
            <div className="canvas-hint">
              Pilih node untuk membuka Inspector, atau tekan <kbd>Ctrl</kbd>+<kbd>Space</kbd> untuk Node Library.
            </div>
          )}
        </main>
      </div>

      <section className={`exec-console ${consoleExpanded ? "is-expanded" : ""}`} style={{ height: consoleHeight }}>
        <div className="console-grip" onPointerDown={startConsoleResize} title="Seret untuk mengubah tinggi" />
        <header className="console-head">
          <button
            className="console-expand"
            onClick={() => {
              const next = !consoleExpanded;
              setConsoleExpanded(next);
              setConsoleHeight(next ? 320 : 46);
            }}
            title={consoleExpanded ? "Perkecil" : "Perbesar"}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className={consoleExpanded ? "flip" : ""}>
              <path d="M18 15l-6-6-6 6" />
            </svg>
          </button>
          <strong>Execution Console</strong>
          {lastRun && (
            <span className={`console-status dot-${lastRun.status}`}>
              {lastRun.status === "success" ? "Berhasil" : "Gagal"} · {WAKTU.format(new Date(lastRun.started_at))}
            </span>
          )}
          <div className="console-tabs" role="tablist">
            {["overview", "history"].map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={consoleTab === t}
                onClick={() => {
                  setConsoleTab(t);
                  setConsoleExpanded(true);
                  setConsoleHeight((h) => (h < 100 ? 320 : h));
                }}
              >
                {t === "overview" ? "Overview" : "Riwayat"}
              </button>
            ))}
          </div>
          <span className="spacer" />
        </header>
        {consoleExpanded && (
          <div className="console-body">
            {consoleTab === "overview" ? <ConsoleOverview run={lastRun} labels={labels} /> : <History runs={runs} labels={labels} />}
          </div>
        )}
      </section>

      <CommandSearch open={cmdOpen} onClose={() => setCmdOpen(false)} commands={commands} />
    </div>
  );
}

function SaveStatus({ state }) {
  const map = {
    saved: { label: "Tersimpan", cls: "save-saved" },
    saving: { label: "Menyimpan…", cls: "save-saving" },
    unsaved: { label: "Belum disimpan", cls: "save-unsaved" },
  };
  const s = map[state] || map.saved;
  return (
    <span className={`save-status ${s.cls}`} title="Status penyimpanan lokal">
      <span className="save-dot" />
      {s.label}
    </span>
  );
}

function ConsoleOverview({ run, labels }) {
  if (!run) return <p className="note pad">Belum ada eksekusi. Tekan Jalankan untuk melihat hasil di sini.</p>;
  return (
    <div className="console-overview">
      <div className={`overview-banner banner-${run.status}`}>
        <span className="dot" />
        <div>
          <strong>{run.status === "success" ? "Workflow selesai dengan sukses!" : "Workflow berhenti karena ada node yang gagal."}</strong>
          <small>
            {run.steps.length} node dieksekusi · {WAKTU.format(new Date(run.started_at))}
          </small>
        </div>
      </div>
      <ul className="overview-steps">
        {run.steps.map((s, i) => (
          <li key={i} className={`step-row row-${s.status}`}>
            <span className={`dot dot-${s.status}`} />
            <strong>{labels[s.node_id] ?? s.label}</strong>
            <em>{s.status === "success" ? "Success" : "Failed"}</em>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LibraryIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}
function InspectorIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M4 4h16v16H4z" />
      <path d="M4 9h16" />
    </svg>
  );
}
function ImportIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 3v12" />
      <path d="M7 10l5 5 5-5" />
      <path d="M4 20h16" />
    </svg>
  );
}
function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
function HelpIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.5 2.5 0 0 1 4.6 1.4c0 1.6-2.1 1.9-2.1 3.3" />
      <path d="M12 17.2h.01" />
    </svg>
  );
}

function History({ runs, labels }) {
  if (!runs.length) return <p className="note pad">Belum ada eksekusi.</p>;
  return (
    <ol className="history">
      {runs.map((run) => (
        <li key={run.id}>
          <details open={run === runs[0]}>
            <summary>
              <span className={`dot dot-${run.status}`} />
              {WAKTU.format(new Date(run.started_at))}
              <em>{run.status === "success" ? "berhasil" : "gagal"}</em>
            </summary>
            <ul>
              {run.steps.map((s, i) => (
                <li key={i} className={`step-row row-${s.status}`}>
                  <strong>{labels[s.node_id] ?? s.label}</strong>
                  <pre>{s.output.length > 600 ? `${s.output.slice(0, 600)}…` : s.output || "(kosong)"}</pre>
                </li>
              ))}
            </ul>
          </details>
        </li>
      ))}
    </ol>
  );
}

function Welcome({ onTemplate, onNew, onImport }) {
  return (
    <div className="welcome">
      <h1>Otomatisasi yang jalan di komputermu sendiri</h1>
      <p>Susun langkah-langkah di kanvas, sambungkan, lalu jalankan. Semua data tetap di perangkat ini.</p>

      <ol className="guide">
        <li>
          <strong>Buat workflow</strong>
          Mulai dari kosong atau dari contoh di bawah.
        </li>
        <li>
          <strong>Tambah node</strong>
          Buka Node Library (Ctrl+Space) atau tekan Ctrl+K untuk mencari.
        </li>
        <li>
          <strong>Sambungkan</strong>
          Tarik dari titik kanan sebuah node ke titik kiri node lain.
        </li>
        <li>
          <strong>Simpan &amp; jalankan</strong>
          Hasil tiap node muncul di Execution Console.
        </li>
      </ol>

      <h2>Mulai dari contoh</h2>
      <div className="templates">
        {TEMPLATES.map((t) => (
          <button key={t.title} className="tpl" onClick={() => onTemplate(t)}>
            <span className="badge">{t.badge}</span>
            <strong>{t.title}</strong>
            <span>{t.desc}</span>
          </button>
        ))}
      </div>

      <div className="welcome-actions">
        <button className="btn btn-primary" onClick={onNew}>
          Workflow kosong
        </button>
        <button className="btn" onClick={onImport}>
          Impor dari file
        </button>
      </div>
    </div>
  );
}

export default function App() {
  const [list, setList] = useState([]);
  const [currentId, setCurrentId] = useState(null);
  const [daemon, setDaemon] = useState(null);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [notice, setNotice] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [pendingId, setPendingId] = useState(undefined);

  const fail = (e) => setNotice({ kind: "error", text: errText(e) });

  const refresh = useCallback(async () => {
    try {
      setList(await api.list_workflows());
    } catch (e) {
      setNotice({ kind: "error", text: errText(e) });
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    let alive = true;
    const poll = async () => {
      try {
        const up = await api.daemon_running();
        if (alive) setDaemon(up);
      } catch {
        if (alive) setDaemon(false);
      }
    };
    poll();
    const timer = setInterval(poll, 3000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  const current = list.find((w) => w.id === currentId);

  const go = (id) => {
    if (id === currentId) return;
    if (dirty && pendingId !== id) {
      setPendingId(id);
      setNotice({ kind: "info", text: "Ada perubahan yang belum disimpan. Klik sekali lagi untuk membuangnya." });
      return;
    }
    setPendingId(undefined);
    setNotice(null);
    setDirty(false);
    setCurrentId(id);
  };

  const create = async (e) => {
    e.preventDefault();
    try {
      const wf = await api.new_workflow({ name: newName.trim() || "Workflow baru" });
      setNewName("");
      setAdding(false);
      await refresh();
      go(wf.id);
    } catch (err) {
      fail(err);
    }
  };

  const fromTemplate = async (t) => {
    try {
      const blank = await api.new_workflow({ name: t.title });
      await api.save_workflow({
        workflow: {
          ...blank,
          enabled: t.enabled,
          entry_node: t.entry,
          nodes: Object.fromEntries(t.nodes.map((node) => [node.id, node])),
        },
      });
      await refresh();
      setDirty(false);
      setCurrentId(blank.id);
      if (!t.enabled) {
        setNotice({ kind: "info", text: "Contoh ini nonaktif. Periksa isinya, lalu aktifkan kalau sudah sesuai." });
      }
    } catch (err) {
      fail(err);
    }
  };

  const importFile = async () => {
    if (!canUseFiles) {
      setNotice({ kind: "error", text: "Impor hanya tersedia di aplikasi desktop." });
      return;
    }
    try {
      const path = await pickOpenPath();
      if (!path) return;
      const wf = await api.import_workflow({ path });
      await refresh();
      setDirty(false);
      setCurrentId(wf.id);
      setNotice({
        kind: "info",
        text: "Workflow diimpor dalam keadaan nonaktif. Periksa perintah dan jadwalnya sebelum mengaktifkan.",
      });
    } catch (err) {
      fail(err);
    }
  };

  const toggleDaemon = async () => {
    try {
      await (daemon ? api.stop_daemon() : api.start_daemon());
      setTimeout(async () => setDaemon(await api.daemon_running()), 600);
    } catch (e) {
      fail(e);
    }
  };

  return (
    <div className="app">
      <nav className="sidebar">
        <div className="brand">
          <span className="logo-wrap">
            <img className="logo" src="/icon.svg" alt="" aria-hidden="true" />
          </span>
          <span className="brand-text">
            Flow12
            <span className="brand-sub">Otomatisasi lokal</span>
          </span>
        </div>

        <div className="side-head">
          <h2>Workflow</h2>
          <div className="side-actions">
            <button className="btn btn-icon" onClick={importFile} title="Impor workflow dari file .json">
              <ImportIcon />
            </button>
            <button className="btn btn-icon btn-icon-primary" onClick={() => setAdding(true)} title="Workflow baru">
              <PlusIcon />
            </button>
          </div>
        </div>
        {adding && (
          <form className="new-form" onSubmit={create}>
            <input autoFocus placeholder="Nama workflow" value={newName} onChange={(e) => setNewName(e.target.value)} />
            <button className="btn btn-primary btn-small">Buat</button>
          </form>
        )}
        <ul className="wf-list">
          {list.map((w) => (
            <li key={w.id}>
              <button className={w.id === currentId ? "is-current" : ""} onClick={() => go(w.id)}>
                <span className={`wf-status ${w.enabled ? "is-on" : ""}`} />
                <span className="wf-main">
                  <span className="wf-name">{w.name}</span>
                  <span className="wf-meta">
                    {w.enabled ? KINDS[w.nodes[w.entry_node]?.kind.type]?.title : "nonaktif"}
                    {w.id === currentId && dirty && <span className="unsaved"> · belum disimpan</span>}
                  </span>
                </span>
              </button>
            </li>
          ))}
          {!list.length && <li className="empty">Belum ada workflow.</li>}
        </ul>

        <button className="btn btn-ghost help-link" onClick={() => go(null)}>
          <HelpIcon />
          Contoh &amp; cara pakai
        </button>

        <div className="daemon">
          <span className={`dot ${daemon ? "dot-success" : "dot-failed"}`} />
          <div>
            <strong>{daemon === null ? "Memeriksa…" : daemon ? "Daemon aktif" : "Daemon mati"}</strong>
            <small>{daemon ? "Jadwal & pantau folder jalan" : "Jadwal & pantau folder berhenti"}</small>
          </div>
          <button className="btn btn-small" onClick={toggleDaemon}>
            {daemon ? "Hentikan" : "Mulai"}
          </button>
        </div>
      </nav>

      {notice && (
        <div className={`toast ${notice.kind === "info" ? "toast-info" : ""}`} role="alert">
          {notice.text}
          <button onClick={() => setNotice(null)}>Tutup</button>
        </div>
      )}

      {current ? (
        <ReactFlowProvider>
          <Editor
            workflow={current}
            onDirty={setDirty}
            onSaved={(saved) => setList((all) => all.map((w) => (w.id === saved.id ? saved : w)))}
            onDeleted={async (id) => {
              await api.delete_workflow({ id });
              setDirty(false);
              setCurrentId(null);
              refresh();
            }}
          />
        </ReactFlowProvider>
      ) : (
        <Welcome onTemplate={fromTemplate} onNew={() => setAdding(true)} onImport={importFile} />
      )}
    </div>
  );
}
