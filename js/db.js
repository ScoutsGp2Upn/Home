// Almacenamiento local (IndexedDB): registros y fotos por usuario
const DB = (() => {
  let dbp;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open('bitacora_scouts', 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        d.createObjectStore('records', { keyPath: 'key' }).createIndex('owner', 'owner');
        d.createObjectStore('photos', { keyPath: 'key' }).createIndex('owner', 'owner');
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  async function run(store, mode, fn) {
    const d = await open();
    return new Promise((res, rej) => {
      const t = d.transaction(store, mode);
      const req = fn(t.objectStore(store));
      t.oncomplete = () => res(req ? req.result : undefined);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    });
  }
  return {
    put: (store, obj) => run(store, 'readwrite', s => s.put(obj)),
    get: (store, key) => run(store, 'readonly', s => s.get(key)),
    del: (store, key) => run(store, 'readwrite', s => s.delete(key)),
    byOwner: (store, owner) => run(store, 'readonly', s => s.index('owner').getAll(owner))
  };
})();
