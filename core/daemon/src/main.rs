//! Entry point binary `flow12d`.
//!
//! Perintah:
//!   flow12d              daftar workflow
//!   flow12d new <nama>   buat workflow kosong
//!   flow12d run <id>     jalankan satu workflow
//!
//! Scheduler dan IPC server menyusul — lihat `docs/roadmap.md`.

use anyhow::{bail, Context};
use flow12d::executor::{execute, DefaultRunner, Status};
use flow12d::model::Workflow;
use flow12d::run_log;
use flow12d::storage::{data_dir, WorkflowStore};
use uuid::Uuid;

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
            for step in &run.steps {
                println!("[{:?}] {}: {}", step.status, step.label, step.output);
            }
            run_log::append(&root, &run).context("gagal menulis log eksekusi")?;
            if run.status == Status::Failed {
                bail!("eksekusi gagal");
            }
        }
        _ => bail!("pemakaian: flow12d [new <nama> | run <id>]"),
    }

    Ok(())
}
