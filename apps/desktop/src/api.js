// Jembatan ke backend Tauri. Di browser biasa (tanpa Tauri) dipakai
// backend tiruan di memori, untuk pengembangan UI.

const inTauri = typeof window !== "undefined" && window.__TAURI_INTERNALS__;

let backend;
async function load() {
  if (!backend) {
    if (inTauri) {
      const { invoke } = await import("@tauri-apps/api/core");
      backend = (name, args) => invoke(name, args);
    } else {
      backend = (await import("./mockBackend")).default;
    }
  }
  return backend;
}

export const api = new Proxy(
  {},
  {
    get:
      (_, name) =>
      async (args = {}) =>
        (await load())(name, args),
  },
);
