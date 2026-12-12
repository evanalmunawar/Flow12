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

const nodeTypes = { step: StepNode };
const WAKTU = new Intl.DateTimeFormat("id-ID", { dateStyle: "short", timeStyle: "medium" });
const errText = (e) => (typeof e === "string" ? e : e?.message || String(e));

function Editor({ workflow, onSaved, onDeleted, onDirty }) {
  const flow = useReactFlow();
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [name, setName] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("props");
  const [runs, setRuns] = useState([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const base = useRef(workflow);

  useEffect(() => {
    const loaded = toFlow(workflow);
    base.current = workflow;
    setNodes(loaded.nodes);
    setEdges(loaded.edges);
    setName(workflow.name);
    setEnabled(workflow.enabled);
    setDirty(false);
    setMessage(null);
    setConfirmDelete(false);
    api.history({ id: workflow.id }).then(setRuns).catch(() => setRuns([]));
    setTimeout(() => flow.fitView({ padding: 0.3, maxZoom: 1 }), 50);
  }, [workflow.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => onDirty(dirty), [dirty]); // eslint-disable-line react-hooks/exhaustive-deps

  const selected = nodes.find((n) => n.selected);
  const touch = () => setDirty(true);

  const patchNode = (id, patch) => {
    setNodes((all) => all.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)));
    touch();
  };

  const onConnect = useCallback(
    (c) => {
      if (c.source === c.target || wouldCycle(edges, c.source, c.target)) {
        setMessage({ kind: "error", text: "Sambungan ini membuat alur berputar, jadi ditolak." });
        return;
      }
      setEdges((all) => [
        ...all.filter((e) => !(e.source === c.source && e.sourceHandle === c.sourceHandle)),
        { id: `${c.source}:${c.sourceHandle}`, ...c },
      ]);
      setMessage(null);
      touch();
    },
    [edges, setEdges],
  );

  const addNode = (type) => {
    // Diletakkan di kanan node yang sedang dipilih (atau yang terakhir), agar alur terbaca kiri ke kanan.
    const anchor = selected ?? nodes[nodes.length - 1];
    const at = { x: (anchor?.position.x ?? 0) + 280, y: anchor?.position.y ?? 120 };
    while (nodes.some((n) => Math.abs(n.position.x - at.x) < 200 && Math.abs(n.position.y - at.y) < 90)) {
      at.y += 110;
    }
    const node = newNode(type, at);
    setNodes((all) => [...all.map((n) => ({ ...n, selected: false })), { ...node, selected: true }]);
    setTab("props");
    touch();
    setTimeout(() => flow.fitView({ padding: 0.3, maxZoom: 1, duration: 250 }), 30);
  };

  const retype = (id, type) =>
    patchNode(id, {
      form: { type, ...KINDS[type].blank() },
      label: KINDS[type].title,
    });

  const removeNode = (id) => {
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
    try {
      const saved = await api.save_workflow({ workflow: build() });
      base.current = saved;
      setDirty(false);
      onSaved(saved);
      return true;
    } catch (e) {
      setMessage({ kind: "error", text: errText(e) });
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
      setTab("history");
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

  const labels = useMemo(
    () => Object.fromEntries(nodes.map((n) => [n.id, n.data.label])),
    [nodes],
  );

  return (
    <div className="editor">
      <header className="topbar">
        <div className="title-group">
          <label className={`switch ${enabled ? "is-on" : ""}`} title="Jadwal dan pantau folder hanya berjalan saat aktif">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => {
                setEnabled(e.target.checked);
                touch();
              }}
            />
            <span>{enabled ? "● Aktif" : "○ Nonaktif"}</span>
          </label>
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
        <span className="spacer" />
        {message && <span className={`msg msg-${message.kind}`}>{message.text}</span>}
        <button className="btn" onClick={exportIt} title="Simpan salinan workflow ini sebagai file .json">
          Ekspor
        </button>
        <button className={`btn ${dirty ? "btn-attn" : ""}`} onClick={save} disabled={!dirty}>
          {dirty ? "Simpan" : "Tersimpan"}
        </button>
        <button className="btn btn-primary" onClick={run} disabled={busy}>
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M8 5v14l11-7z" />
          </svg>
          {busy ? "Berjalan…" : "Jalankan"}
        </button>
      </header>

      <div className="workspace">
        <aside className="palette" aria-label="Tambah node">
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
        </aside>

        <main
          className="canvas"
          onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const el = e.currentTarget.querySelector(".canvas-spotlight");
            if (!el) return;
            el.style.setProperty("--mx", `${e.clientX - r.left}px`);
            el.style.setProperty("--my", `${e.clientY - r.top}px`);
            el.classList.add("is-active");
          }}
          onMouseLeave={(e) => {
            e.currentTarget.querySelector(".canvas-spotlight")?.classList.remove("is-active");
          }}
        >
          <div className="canvas-spotlight" aria-hidden="true" />
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={(c) => {
              onNodesChange(c);
              if (c.some((x) => x.type === "position" && x.dragging === false)) touch();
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
          >
            <Background gap={22} size={1.2} color="#2A2A2A" />
            <Controls showInteractive={false} />
          </ReactFlow>
        </main>

        <aside className="side">
          <div className="tabs" role="tablist">
            <button role="tab" aria-selected={tab === "props"} onClick={() => setTab("props")}>
              Properti
            </button>
            <button role="tab" aria-selected={tab === "history"} onClick={() => setTab("history")}>
              Riwayat
            </button>
          </div>
          {tab === "props" ? (
            selected ? (
              <Inspector
                key={selected.id}
                node={selected}
                onChange={(patch) => patchNode(selected.id, patch)}
                onRetype={(type) => retype(selected.id, type)}
                onRemove={() => removeNode(selected.id)}
              />
            ) : (
              <p className="note pad">
                Pilih node untuk mengubah isinya. Tarik dari titik di kanan sebuah node ke titik di kiri node lain untuk
                menyambungkan alur.
              </p>
            )
          ) : (
            <History runs={runs} labels={labels} />
          )}
        </aside>
      </div>
    </div>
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
          Klik jenis node di sisi kiri kanvas.
        </li>
        <li>
          <strong>Sambungkan</strong>
          Tarik dari titik kanan sebuah node ke titik kiri node lain.
        </li>
        <li>
          <strong>Simpan &amp; jalankan</strong>
          Hasil tiap node muncul di tab Riwayat.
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

  /** Pindah workflow; kalau ada perubahan belum disimpan, minta klik sekali lagi. */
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
          <img className="logo" src="/icon.svg" alt="" aria-hidden="true" />
          Flow12
        </div>

        <div className="side-head">
          <h2>Workflow</h2>
          <div className="side-actions">
            <button className="btn btn-small" onClick={importFile} title="Impor workflow dari file .json">
              Impor
            </button>
            <button className="btn btn-small" onClick={() => setAdding(true)}>
              + Baru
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
                <span className="wf-name">{w.name}</span>
                <span className="wf-meta">
                  {w.enabled ? KINDS[w.nodes[w.entry_node]?.kind.type]?.title : "nonaktif"}
                  {w.id === currentId && dirty && <span className="unsaved"> · belum disimpan</span>}
                </span>
              </button>
            </li>
          ))}
          {!list.length && <li className="empty">Belum ada workflow.</li>}
        </ul>

        <button className="btn btn-ghost help-link" onClick={() => go(null)}>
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
