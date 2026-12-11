//! Log eksekusi: satu baris JSON per eksekusi di `logs/flow12d.log`
//! (lihat `docs/file-conventions.md`).

use crate::executor::Execution;
use std::io::Write;
use std::path::{Path, PathBuf};

pub fn log_path(data_dir: &Path) -> PathBuf {
    data_dir.join("logs").join("flow12d.log")
}

pub fn append(data_dir: &Path, execution: &Execution) -> std::io::Result<()> {
    let path = log_path(data_dir);
    std::fs::create_dir_all(data_dir.join("logs"))?;
    let mut line = serde_json::to_string(execution)?;
    line.push('\n');
    std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(path)?
        .write_all(line.as_bytes())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::executor::{execute, DefaultRunner};
    use crate::model::Workflow;

    #[test]
    fn tiap_eksekusi_menambah_satu_baris() {
        let tmp = tempfile::tempdir().unwrap();
        let run = execute(&Workflow::new_empty("Tes"), &DefaultRunner).unwrap();
        append(tmp.path(), &run).unwrap();
        append(tmp.path(), &run).unwrap();

        let isi = std::fs::read_to_string(log_path(tmp.path())).unwrap();
        assert_eq!(isi.lines().count(), 2);
        let balik: Execution = serde_json::from_str(isi.lines().next().unwrap()).unwrap();
        assert_eq!(balik.id, run.id);
    }
}
