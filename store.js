/* Gundi – Datenspeicher auf dem Gerät (IndexedDB).
   Alle Einträge sind „Dokumente“ in Sammlungen (projects, shots, days, pack, takes, board, refs, gear, setplans).
   Später kommt ein Abgleich mit einem Server dazu (Team) – die Form der Daten bleibt dieselbe. */
'use strict';

const gid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-5);

const Store = {
  idb: null,
  docs: new Map(),        // "sammlung/id" → Objekt
  blobUrls: new Map(),    // Bild-ID → objectURL
  listeners: new Set(),
  persistent: true,

  async init() {
    try {
      this.idb = await new Promise((res, rej) => {
        const r = indexedDB.open('gundi', 1);
        r.onupgradeneeded = () => {
          const db = r.result;
          if (!db.objectStoreNames.contains('docs')) db.createObjectStore('docs');
          if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs');
        };
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      await new Promise((res, rej) => {
        const tx = this.idb.transaction('docs', 'readonly');
        const st = tx.objectStore('docs');
        const req = st.openCursor();
        req.onsuccess = () => {
          const c = req.result;
          if (c) { this.docs.set(c.key, c.value); c.continue(); } else res();
        };
        req.onerror = () => rej(req.error);
      });
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    } catch (e) {
      console.warn('IndexedDB nicht verfügbar – Daten nur bis zum Schließen', e);
      this.idb = null; this.persistent = false;
    }
  },

  _write(store, key, val) {
    if (!this.idb) return Promise.resolve();
    return new Promise((res, rej) => {
      const tx = this.idb.transaction(store, 'readwrite');
      if (val === undefined) tx.objectStore(store).delete(key); else tx.objectStore(store).put(val, key);
      tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error);
    });
  },

  all(col) {
    const out = [], pre = col + '/';
    for (const [k, v] of this.docs) if (k.startsWith(pre)) out.push(v);
    return out;
  },
  where(col, field, val) { return this.all(col).filter(d => d[field] === val); },
  get(col, id) { return this.docs.get(col + '/' + id) || null; },

  // opt.silent: keine Benachrichtigung (für Eingabefelder, damit der Fokus bleibt)
  put(col, obj, opt = {}) {
    if (!obj.id) obj.id = gid();
    if (!obj.createdAt) obj.createdAt = Date.now();
    obj.updatedAt = Date.now();
    this.docs.set(col + '/' + obj.id, obj);
    this._write('docs', col + '/' + obj.id, obj).catch(e => console.error(e));
    if (!opt.silent) this.emit(col);
    return obj;
  },
  del(col, id, opt = {}) {
    const d = this.get(col, id);
    this.docs.delete(col + '/' + id);
    this._write('docs', col + '/' + id, undefined).catch(e => console.error(e));
    if (d && d.blob) this.delBlob(d.blob);
    if (!opt.silent) this.emit(col);
  },

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  emit(col) { for (const fn of this.listeners) fn(col); },

  // ---------- Bilder ----------
  async putBlob(blob) {
    const id = 'b' + gid();
    await this._write('blobs', id, blob);
    if (!this.idb) this.blobUrls.set(id, URL.createObjectURL(blob));
    return id;
  },
  async blobUrl(id) {
    if (!id) return '';
    if (this.blobUrls.has(id)) return this.blobUrls.get(id);
    if (!this.idb) return '';
    const blob = await new Promise(res => {
      const req = this.idb.transaction('blobs', 'readonly').objectStore('blobs').get(id);
      req.onsuccess = () => res(req.result); req.onerror = () => res(null);
    });
    if (!blob) return '';
    const u = URL.createObjectURL(blob);
    this.blobUrls.set(id, u);
    return u;
  },
  async getBlob(id) {
    if (!this.idb) return null;
    return new Promise(res => {
      const req = this.idb.transaction('blobs', 'readonly').objectStore('blobs').get(id);
      req.onsuccess = () => res(req.result || null); req.onerror = () => res(null);
    });
  },
  delBlob(id) {
    // nur löschen, wenn kein anderes Dokument das Bild noch nutzt (z.B. Referenz → Moodboard)
    for (const v of this.docs.values()) if (v.blob === id) return;
    this._write('blobs', id, undefined).catch(() => {});
    const u = this.blobUrls.get(id); if (u) URL.revokeObjectURL(u);
    this.blobUrls.delete(id);
  },

  // ---------- Sicherung ----------
  async exportAll() {
    const docs = Object.fromEntries(this.docs);
    const blobs = {};
    const ids = new Set([...this.docs.values()].map(d => d.blob).filter(Boolean));
    for (const id of ids) {
      const b = await this.getBlob(id);
      if (b) blobs[id] = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
    }
    return { app: 'gundi', v: 1, exported: new Date().toISOString(), docs, blobs };
  },
  async importAll(data, replace = false) {
    if (!data || data.app !== 'gundi' || !data.docs) throw new Error('keine EXAKT-Planer-Sicherung');
    if (replace) { for (const k of [...this.docs.keys()]) { this.docs.delete(k); await this._write('docs', k, undefined); } }
    for (const [id, url] of Object.entries(data.blobs || {})) {
      const blob = await (await fetch(url)).blob();
      await this._write('blobs', id, blob);
    }
    for (const [k, v] of Object.entries(data.docs)) { this.docs.set(k, v); await this._write('docs', k, v); }
    this.emit('*');
  },
};

// Bild verkleinern, bevor es gespeichert wird (spart Platz auf dem Handy)
async function shrinkImage(file, max = 1600, quality = 0.82) {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const cv = document.createElement('canvas');
    cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
    cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
    return await new Promise(r => cv.toBlob(b => r(b || file), 'image/jpeg', quality));
  } catch (e) { return file; }
}
