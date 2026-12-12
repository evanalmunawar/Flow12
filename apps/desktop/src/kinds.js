// Jenis node: nama tampilan, kategori, dan nilai awal formulir.

export const KINDS = {
  TriggerManual: { title: "Manual", group: "trigger", blank: () => ({}) },
  TriggerSchedule: {
    title: "Jadwal",
    group: "trigger",
    blank: () => ({ cron_expr: "0 9 * * *" }),
  },
  TriggerFileWatch: {
    title: "Pantau folder",
    group: "trigger",
    blank: () => ({ path: "", pattern: "" }),
  },
  RunShellCommand: {
    title: "Jalankan program",
    group: "action",
    blank: () => ({ command: "", argsText: "", working_dir: "" }),
  },
  ReadFile: { title: "Baca file", group: "action", blank: () => ({ path: "" }) },
  WriteFile: {
    title: "Tulis file",
    group: "action",
    blank: () => ({ path: "", content: "{{prev.output}}" }),
  },
  ListFiles: {
    title: "Daftar file",
    group: "action",
    blank: () => ({ path: "", pattern: "" }),
  },
  HttpRequest: {
    title: "Permintaan HTTP",
    group: "action",
    blank: () => ({ url: "https://", method: "GET", headersText: "", body: "" }),
  },
  Condition: {
    title: "Kondisi",
    group: "logic",
    blank: () => ({ expression: "prev.length > 0" }),
  },
  Transform: {
    title: "Olah data",
    group: "logic",
    blank: () => ({ expression: "prev.trim()" }),
  },
};

export const TRIGGERS = Object.keys(KINDS).filter((k) => KINDS[k].group === "trigger");
export const PALETTE = [
  ["Aksi", Object.keys(KINDS).filter((k) => KINDS[k].group === "action")],
  ["Logika", Object.keys(KINDS).filter((k) => KINDS[k].group === "logic")],
];

/** Ringkasan satu baris untuk kartu node. */
export function summary(form) {
  const text =
    form.cron_expr ||
    form.command ||
    form.url ||
    form.path ||
    form.expression ||
    "";
  return text.split("\n")[0];
}
