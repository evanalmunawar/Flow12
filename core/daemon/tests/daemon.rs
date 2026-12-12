//! Test daemon dan IPC dari sisi UI.

use flow12d::daemon;
use flow12d::executor::Status;
use flow12d::ipc::{send, Request, Response};
use flow12d::model::Workflow;
use flow12d::run_log;
use flow12d::storage::WorkflowStore;
use std::time::{Duration, Instant};

#[test]
fn ping_run_dan_stop_lewat_ipc() {
    let tmp = tempfile::tempdir().unwrap();
    let root = tmp.path().to_path_buf();
    let mut wf = Workflow::new_empty("Tes");
    WorkflowStore::new(&root).save(&mut wf).unwrap();

    assert!(send(&root, &Request::Ping).is_err());
    let dir = root.clone();
    let thread = std::thread::spawn(move || daemon::serve(&dir));
    let mulai = Instant::now();
    while send(&root, &Request::Ping).is_err() {
        assert!(mulai.elapsed() < Duration::from_secs(10), "daemon tidak naik");
        std::thread::sleep(Duration::from_millis(50));
    }

    // Daemon kedua di folder yang sama ditolak.
    assert!(daemon::serve(&root).is_err());

    match send(&root, &Request::Run { id: wf.id }).unwrap() {
        Response::Run { execution } => assert_eq!(execution.status, Status::Success),
        other => panic!("{other:?}"),
    }
    assert_eq!(run_log::recent(&root, wf.id, 5).unwrap().len(), 1);

    send(&root, &Request::Stop).unwrap();
    thread.join().unwrap().unwrap();
}
