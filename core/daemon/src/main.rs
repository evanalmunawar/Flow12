//! Entry point binary `flow12d`.
//!
//! Perintah:
//!   flow12d              daftar workflow
//!   flow12d new <nama>   buat workflow kosong
//!   flow12d run <id>     jalankan satu workflow
//!   flow12d daemon       jalankan jadwal & pantau file sampai dihentikan
//!
//! IPC server menyusul — lihat `docs/roadmap.md`.

use anyhow::{bail, Context};
use chrono::Local;
use flow12d::executor::{execute, execute_with, DefaultRunner, Execution, Status};
use flow12d::model::Workflow;
use flow12d::run_log;
use flow12d::scheduler::Scheduler;
use flow12d::storage::{data_dir, WorkflowStore};
use std::path::Path;
use std::thread;
use std::time::Duration;
use uuid::Uuid;

const TICK: Duration = Duration::from_secs(2);

fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(tracing_subscriber::EnvFilter::from_default_env())
        .init();

    let root = data_dir()?;
    let store = WorkflowStore::new(&root);
    let args: Vec<String> = std::env::args().skip(1).collect();
    let args: Vec<&str> = args.iter().map(String::as_str).collect();

    match args.as_slice() {
        [] => {
            for wf in store.load_all()? {
                println!("{}  {}", wf.id, wf.name);
            }
        }
        ["new", name] => {
            let mut wf = Workflow::new_empty(*name);
            store.save(&mut wf)?;
            println!("{}", wf.id);
        }
        ["run", id] => {
            let id = Uuid::parse_str(id).context("ID workflow tidak valid")?;
            let run = execute(&store.load(id)?, &DefaultRunner)?;
            report(&root, &run);
            if run.status == Status::Failed {
                bail!("eksekusi gagal");
            }
        }
        ["daemon"] => daemon(&root, &store)?,
        _ => bail!("pemakaian: flow12d [new <nama> | run <id> | daemon]"),
    }

    Ok(())
}

fn report(root: &Path, run: &Execution) {
    for step in &run.steps {
        println!("[{:?}] {}: {}", step.status, step.label, step.output);
    }
    if let Err(e) = run_log::append(root, run) {
        eprintln!("gagal menulis log eksekusi: {e}");
    }
}

/// Tiap eksekusi berjalan di thread sendiri supaya workflow yang lama tidak
/// menahan yang lain. Log ditulis hanya dari loop ini.
fn daemon(root: &Path, store: &WorkflowStore) -> anyhow::Result<()> {
    let mut scheduler = Scheduler::default();
    let mut running = Vec::new();
    println!("flow12d berjalan, tekan Ctrl+C untuk berhenti");

    loop {
        let (done, still): (Vec<_>, Vec<_>) = running
            .into_iter()
            .partition(|(_, handle): &(Uuid, thread::JoinHandle<_>)| handle.is_finished());
        running = still;
        for (id, handle) in done {
            match handle.join() {
                Ok(Ok(run)) => report(root, &run),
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
}
