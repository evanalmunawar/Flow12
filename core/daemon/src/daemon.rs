//! Loop daemon: jadwal, pantau file, dan permintaan IPC dari UI.

use crate::executor::{execute, execute_with, DefaultRunner, Execution};
use crate::ipc::{self, Request, Response};
use crate::run_log;
use crate::scheduler::Scheduler;
use crate::storage::WorkflowStore;
use anyhow::Context;
use chrono::Local;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::thread;
use std::time::Duration;
use uuid::Uuid;

const TICK: Duration = Duration::from_secs(2);

/// Berjalan sampai menerima [`Request::Stop`].
pub fn serve(root: &Path) -> anyhow::Result<()> {
    let store = WorkflowStore::new(root);
    let stop = Arc::new(AtomicBool::new(false));

    let (dir, flag): (PathBuf, _) = (root.to_path_buf(), stop.clone());
    ipc::serve(root, move |request| answer(&dir, &flag, request))
        .context("gagal membuka IPC, mungkin daemon lain sudah berjalan")?;

    let mut scheduler = Scheduler::default();
    let mut running = Vec::new();

    while !stop.load(Ordering::SeqCst) {
        let (done, still): (Vec<_>, Vec<_>) = running
            .into_iter()
            .partition(|(_, handle): &(Uuid, thread::JoinHandle<_>)| handle.is_finished());
        running = still;
        for (id, handle) in done {
            match handle.join() {
                Ok(Ok(run)) => record(root, &run),
                Ok(Err(e)) => eprintln!("workflow {id} tidak valid: {e}"),
                Err(_) => eprintln!("workflow {id} berhenti tidak wajar"),
            }
            scheduler.finished(id);
        }

        // Dimuat ulang tiap putaran supaya perubahan workflow langsung berlaku.
        for job in scheduler.tick(&store.load_all()?, Local::now()) {
            let id = job.workflow.id;
            let handle =
                thread::spawn(move || execute_with(&job.workflow, &DefaultRunner, &job.input));
            running.push((id, handle));
        }
        thread::sleep(TICK);
    }
    Ok(())
}

/// Mencatat hasil eksekusi ke log.
pub fn record(root: &Path, run: &Execution) {
    if let Err(e) = run_log::append(root, run) {
        eprintln!("gagal menulis log eksekusi: {e}");
    }
}

fn answer(root: &Path, stop: &AtomicBool, request: Request) -> Response {
    match request {
        Request::Ping => Response::Ok,
        Request::Stop => {
            stop.store(true, Ordering::SeqCst);
            Response::Ok
        }
        Request::Run { id } => {
            let result = WorkflowStore::new(root)
                .load(id)
                .map_err(|e| e.to_string())
                .and_then(|wf| execute(&wf, &DefaultRunner).map_err(|e| e.to_string()));
            match result {
                Ok(execution) => {
                    record(root, &execution);
                    Response::Run { execution }
                }
                Err(message) => Response::Error { message },
            }
        }
    }
}
