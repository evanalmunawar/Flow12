//! Entry point binary `flow12d`.
//!
//! Status saat ini: skeleton awal (model data + storage).
//! Scheduler, execution engine, dan IPC server akan ditambahkan
//! pada tahap berikutnya — lihat `docs/roadmap.md`.

use flow12d::storage::WorkflowStore;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(tracing_subscriber::EnvFilter::from_default_env())
        .init();

    let store = WorkflowStore::from_default_location()?;
    let workflows = store.load_all()?;

    tracing::info!(
        jumlah_workflow = workflows.len(),
        "flow12d dimulai, workflow termuat dari disk"
    );

    // TODO(v1): scheduler + execution engine + IPC server.
    // Untuk saat ini daemon langsung keluar setelah memuat workflow,
    // supaya skeleton ini bisa dites tanpa bergantung pada komponen
    // yang belum ada.
    Ok(())
}
