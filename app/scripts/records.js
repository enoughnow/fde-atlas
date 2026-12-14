'use strict';
const tr = (zh, en) => (language === 'en' ? en : zh);
const studyPrefix = 'atlas.study.v1.';
const viewKey = (s, id) => studyPrefix + 'visit.' + s + '.' + id;
const getKey = (s, id) => basePrefix + (s === rootMap ? '' : s + '.') + id;
const validNode = (s, id) => Object.hasOwn(atlas, s) && Object.hasOwn(atlas[s].en, id);
function saved(key) {
  try {
    return JSON.parse(readSetting(key));
  } catch {
    return null;
  }
}
function allSettings() {
  const entries = new Map();
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(basePrefix) || key?.startsWith(studyPrefix))
        entries.set(key, localStorage.getItem(key));
    }
  } catch {
    reportStorageError();
  }
  for (const [k, v] of memorySettings)
    if (v === null) entries.delete(k);
    else entries.set(k, v);
  return entries;
}
function getMapProgress(slug) {
  const data = atlas[slug].en,
    counts = { done: 0, learning: 0, skip: 0, total: Object.keys(data).length };
  for (const id in data) {
    const st = readSetting(getKey(slug, id));
    if (Object.hasOwn(stateLabels, st)) counts[st]++;
  }
  return counts;
}
function getVisits(type) {
  const records = allSettings(),
    items = [];
  for (const slug in atlas)
    for (const id in atlas[slug].en) {
      const status = records.get(getKey(slug, id)) || '',
        record = records.get(viewKey(slug, id));
      if (!record && status !== 'learning') continue;
      let v = {};
      if (record)
        try {
          v = JSON.parse(record) || {};
        } catch {}
      if (
        (type === 'learning' && status !== 'learning') ||
        (type === 'pinned' && !v.pinned) ||
        (type === 'recent' && !v.time && status !== 'learning')
      )
        continue;
      items.push({ ...v, pinned: !!v.pinned, slug, id, time: v.time || 0, status });
    }
  return items.sort((a, b) => b.time - a.time);
}
function togglePin({ slug, id }) {
  const key = viewKey(slug, id),
    v = saved(key) || {};
  v.pinned = !v.pinned;
  writeSetting(key, JSON.stringify(v));
  renderOverview();
}
function resumeVisit(v) {
  const x = saved(viewKey(v.slug, v.id)) || v;
  const s = {
    ...x,
    map: v.slug,
    article: v.id,
    locate: x.branch == null || x.width !== viewportWidth(),
    lang: x.lang || language,
  };
  navigate(s);
}
function locateVisit(v) {
  navigate({ map: v.slug, focus: v.id });
}
let saveTimer = 0,
  saveSince = 0,
  activeSince = 0,
  visitDirty = false;
function viewportWidth() {
  return document.documentElement.clientWidth;
}
function saveVisit() {
  if (busy || !reader.open || !activeId || catalog.open) return;
  visitDirty = true;
  if (!saveSince) saveSince = Date.now();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(
    () => flushVisit(),
    Math.max(10, Math.min(370, 1500 - Date.now() + saveSince)),
  );
}
function flushVisit(force = false) {
  clearTimeout(saveTimer);
  saveSince = 0;
  if (busy || !reader.open || !validNode(currentMap, activeId) || !activeSince) return;
  if (!force && !visitDirty && Date.now() - activeSince < 800) return;
  const key = viewKey(currentMap, activeId),
    prev = saved(key) || {};
  const view = snapshot();
  if (!view.article) return;
  const v = {
    time: Date.now(),
    pinned: !!prev.pinned,
    width: viewportWidth(),
    branch: view.branch,
    y: view.y,
    lang: language,
    position: view.position,
    origin: view.origin || '',
  };
  writeSetting(key, JSON.stringify(v));
  visitDirty = false;
}
function backupKeys() {
  const legal = new Set([preferenceKey]);
  for (const [slug, v] of Object.entries(atlas)) {
    legal.add(studyPrefix + 'tree.' + slug);
    for (const id of Object.keys(v.en)) {
      legal.add(noteKey(slug, id));
      legal.add(getKey(slug, id));
      legal.add(viewKey(slug, id));
    }
    for (const n of v.map.nodes)
      if (n.type === 'todo' || n.type === 'checklist')
        for (const it of n.items || [n]) legal.add(getKey(slug, 'check.' + it.id));
  }
  return legal;
}
function approvedValue(k, val) {
  if (typeof val !== 'string' || val.length > 6000) return false;
  if (k.startsWith(studyPrefix + 'note.')) return val.length <= 5000;
  if (k === preferenceKey) return Object.hasOwn(locales, val);
  if (k.startsWith(basePrefix))
    return k.includes('.check.') ? val === '1' : Object.hasOwn(stateLabels, val);
  try {
    const a = JSON.parse(val);
    if (!a || typeof a !== 'object' || Array.isArray(a)) return false;
    if (k.startsWith(studyPrefix + 'tree.'))
      return Number.isInteger(a.branch) && Number.isFinite(a.y) && Number.isFinite(a.width);
    if (
      Object.keys(a).some(
        (x) =>
          ![
            'time',
            'pinned',
            'width',
            'branch',
            'mode',
            'scale',
            'x',
            'y',
            'lang',
            'position',
            'index',
            'docpos',
            'origin',
          ].includes(x),
      )
    )
      return false;
    for (const item of ['time', 'width', 'branch', 'scale', 'x', 'y', 'index'])
      if (a[item] != null && !Number.isFinite(a[item])) return false;
    if (a.lang && !Object.hasOwn(locales, a.lang)) return false;
    for (const p of [a.position, a.docpos])
      if (p != null && (typeof p.key !== 'string' || !Number.isFinite(p.offset))) return false;
    return true;
  } catch {
    return false;
  }
}
function transferProgress() {
  const d = element('dialog', 'backup'),
    head = element('div', 'catalog-header'),
    quit = element('button', 'icon-button'),
    legal = backupKeys();
  quit.append(icon('close'));
  nameControl(quit, local(labels.close));
  quit.onclick = () => d.close();
  head.append(element('h2', '', tr('学习记录备份', 'Learning records')), quit);
  const main = element('div', 'backup-main'),
    save = element('button', 'strong-action', tr('导出学习记录', 'Export records')),
    upload = element('input'),
    message = element('p'),
    confirm = element('button', 'strong-action', tr('合并导入', 'Merge records'));
  message.setAttribute('role', 'status');
  upload.type = 'file';
  upload.accept = '.json';
  upload.id = 'backup-source';
  confirm.hidden = true;
  function current() {
    return [...allSettings()].filter(([k, v]) => legal.has(k) && approvedValue(k, v));
  }
  save.onclick = () => {
    const data = {
      format: 'Atlas-progress-1',
      exported: new Date().toISOString(),
      entries: current(),
    };
    const a = element('a');
    a.download = 'FDE-Atlas-' + data.exported.slice(0, 10) + '.json';
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  const label = element('label', '', tr('从备份恢复', 'Restore a backup'));
  label.htmlFor = upload.id;
  main.append(
    element(
      'p',
      '',
      tr(
        '导出课程进度、笔记、固定项和阅读位置。备份中含笔记原文，请妥善保管。',
        'Export progress, notes, pins and reading positions. Keep backups private. They include the full text of your notes.',
      ),
    ),
    save,
    label,
    upload,
    message,
    confirm,
  );
  upload.onchange = async () => {
    confirm.hidden = true;
    try {
      const file = upload.files[0];
      if (!file || file.size > 20000000) throw Error();
      const pack = JSON.parse(await file.text());
      if (pack.format !== 'Atlas-progress-1' || !Array.isArray(pack.entries)) throw Error();
      const before = new Map(current()),
        merged = new Map();
      let conflicts = 0;
      for (const [k, v] of pack.entries) {
        if (!legal.has(k) || !approvedValue(k, v)) continue;
        if (before.has(k)) {
          if (before.get(k) === v) continue;
          if (
            k.startsWith(studyPrefix + 'visit.') &&
            (JSON.parse(v).time || 0) < (JSON.parse(before.get(k)).time || 0)
          )
            continue;
          conflicts++;
        }
        merged.set(k, v);
      }
      message.textContent = tr(
        '新增 ' +
          (merged.size - conflicts) +
          ' 条，更新 ' +
          conflicts +
          ' 条。保留较新的续读位置，其他冲突采用备份值。',
        'Add ' +
          (merged.size - conflicts) +
          ', update ' +
          conflicts +
          '. Keep newer reading positions, use the backup for other conflicts.',
      );
      confirm.hidden = !merged.size;
      confirm.onclick = () => {
        for (const [k, v] of merged) writeSetting(k, v);
        restoreProgress();
        updateInterface();
        if (landing.hidden) drawMapText();
        else renderOverview();
        d.close();
      };
    } catch {
      message.textContent = tr('请使用本项目导出的 JSON 备份。', 'Choose a valid FDE JSON backup.');
    }
  };
  d.append(head, main);
  document.body.append(d);
  d.onclose = () => d.remove();
  d.showModal();
}
