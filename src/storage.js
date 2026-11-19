// 冲突友好的本地持久化：带 revision，写回时若外源更新则合并而非盲写
const KEY = 'pm-workbench-v1';

export function loadState(fallback) {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { state: fallback(), rev: 0 };
    const s = JSON.parse(raw);
    if (!s?.projects) return { state: fallback(), rev: 0 };
    return { state: s, rev: s._rev || 0 };
  } catch {
    return { state: fallback(), rev: 0 };
  }
}

/** 写入；若本地 rev 落后于磁盘，合并 projects 后仍写入（以当前 UI 为权威，但保留磁盘上其他项目） */
export function saveState(state, rev) {
  let diskRev = 0; let disk = null;
  try { disk = JSON.parse(localStorage.getItem(KEY) || 'null'); diskRev = disk?._rev || 0; } catch {}
  let next = { ...state, _rev: (Math.max(rev, diskRev) || 0) + 1, _savedAt: new Date().toISOString() };
  if (disk && diskRev > rev && Array.isArray(disk.projects)) {
    // 冲突：保留当前 currentId 与 settings/theme，合并未在当前列表中的磁盘项目
    const ids = new Set(next.projects.map((p) => p.id));
    const extras = disk.projects.filter((p) => !ids.has(p.id));
    if (extras.length) next = { ...next, projects: [...next.projects, ...extras] };
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    return { ok: true, rev: next._rev, conflict: diskRev > rev };
  } catch (e) {
    return { ok: false, error: e.message, rev };
  }
}

export { KEY as STORAGE_KEY };
