'use strict';
const catalog = $('#catalog'),
  query = $('#query'),
  results = $('#results'),
  refine = $('#refine'),
  hitCount = $('#hit-count');
const findKinds = {
  any: ['全部', 'All content'],
  maps: ['路线图', 'Roadmaps'],
  nodes: ['知识点与正文', 'Topics and text'],
  directory: ['官网路线索引', 'Roadmap index'],
};
const referenceGroups = {
  role: ['职业', 'Role'],
  skill: ['技能', 'Skill'],
  beginner: ['零基础入门', 'Beginner'],
  practice: ['最佳实践', 'Best practices'],
};
let findLimit = 40,
  findSet,
  findConfig = {};
function fieldPair(zh, en) {
  return { zh, en };
}
function getFindSet() {
  if (findSet) return findSet;
  const nodes = [],
    maps = [];
  for (const [slug, v] of Object.entries(atlas)) {
    maps.push({
      slug,
      label: v.map.name,
      terms: [v.map.name.zh, v.map.name.en, slug],
      kind: 'maps',
    });
    for (const n of v.map.nodes) {
      const id = n.id,
        a = v.zh[id],
        b = v.en[id];
      if (!a) continue;
      nodes.push({
        slug,
        id,
        label: fieldPair(a.title, b.title),
        terms: [a.title, b.title, n.zh, n.en],
        body: [a.body, b.body],
        kind: 'nodes',
      });
    }
  }
  const directory = references.map((entry) => ({
    ...entry,
    kind: 'directory',
    terms: [entry.label.zh, entry.label.en, entry.slug],
  }));
  findSet = { nodes, maps, directory };
  return findSet;
}
function searchState() {
  return { ...findConfig, q: query.value, scroll: results.scrollTop, limit: findLimit };
}
function openSearch(previous = {}) {
  if (catalog.open) {
    query.focus();
    query.select();
    return;
  }
  updateInterface();
  findConfig = {
    kind: Object.hasOwn(findKinds, previous.kind) ? previous.kind : 'any',
    scope: previous.scope || '*',
    active: !!previous.active,
  };
  findLimit = previous.limit || 40;
  query.value = previous.q || '';
  const makeSelect = (key, desc, opts) => {
    const sel = element('select');
    sel.setAttribute('aria-label', desc);
    sel.id = 'find-' + key;
    for (const [id, label] of opts) sel.add(new Option(label, id));
    sel.value = findConfig[key];
    sel.onchange = () => {
      findConfig[key] = sel.value;
      if (key === 'kind') {
        findConfig.scope = '*';
        findConfig.active = false;
        refreshScope();
      }
      findLimit = 40;
      showResults();
    };
    return sel;
  };
  const opts = [
    ['*', tr('全部方向', 'All paths')],
    ...directions.map((g, i) => ['g' + i, local(g)]),
    ...Object.entries(atlas).map(([s, d]) => [s, local(d.map.name)]),
  ];
  const cb = element('label'),
    check = element('input');
  check.type = 'checkbox';
  check.checked = findConfig.active;
  cb.append(check, local(stateLabels.learning));
  check.onchange = () => {
    findConfig.active = check.checked;
    findLimit = 40;
    showResults();
  };
  const kind = makeSelect(
    'kind',
    tr('内容类型', 'Content type'),
    Object.entries(findKinds).map(([k, v]) => [k, tr(...v)]),
  );
  function refreshScope() {
    const index = findConfig.kind === 'directory';
    const choices = index
      ? [
          ['*', tr('全部类别', 'All categories')],
          ...Object.entries(referenceGroups).map(([k, v]) => [k, tr(...v)]),
        ]
      : opts;
    if (!choices.some(([id]) => id === findConfig.scope)) findConfig.scope = '*';
    const scope = makeSelect('scope', tr('搜索范围', 'Scope'), choices);
    check.checked = findConfig.active;
    cb.hidden = index;
    refine.replaceChildren(kind, scope, cb);
    $('#catalog-title').textContent = index ? tr('官网路线索引', 'Roadmap index') : local(labels.browse);
    query.placeholder = index
      ? tr('搜索路线，例如 Python、数据分析、DevOps', 'Find a roadmap by name, skill or role')
      : local(labels.query);
    query.setAttribute('aria-label', query.placeholder);
  }
  refreshScope();
  catalog.showModal();
  query.focus();
  query.select();
  showResults(previous.scroll || 0);
}
function addMatch(host, s, q) {
  const i = q ? s.toLowerCase().indexOf(q) : -1;
  if (i < 0) {
    host.append(s);
    return;
  }
  host.append(s.slice(0, i), element('mark', '', s.slice(i, i + q.length)), s.slice(i + q.length));
}
function matchLine(s, q) {
  const i = s.toLowerCase().indexOf(q);
  return (
    (i > 35 ? '…' : '') +
    s.slice(Math.max(0, i - 35), i + q.length + 100) +
    (i + q.length + 100 < s.length ? '…' : '')
  );
}
function showResults(scroll = 0) {
  const term = query.value.trim(),
    q = term.toLowerCase(),
    cfg = findConfig,
    { maps, nodes, directory } = getFindSet();
  const group = /^g\d+$/.test(cfg.scope) ? directions[Number(cfg.scope.slice(1))] : null;
  const eligible = (x) =>
    (cfg.scope === '*' ||
      (group
        ? x.slug === rootMap
          ? group.ids.includes(x.id)
          : group.maps.includes(x.slug)
        : x.slug === cfg.scope)) &&
    (!cfg.active || (x.id && readSetting(getKey(x.slug, x.id)) === 'learning'));
  const hits = [];
  const rank = (x) => {
    const termHit = x.terms.find((s) => s && s.toLowerCase().includes(q));
    const line = q && !termHit && x.body?.find((s) => s && s.toLowerCase().includes(q));
    if (q && !termHit && !line) return;
    const score = !q
      ? 0
      : line
        ? 40
        : termHit.toLowerCase() === q
          ? 0
          : termHit.toLowerCase().startsWith(q)
            ? 10
            : 20;
    hits.push({
      ...x,
      score: score + (x.tag ? 3 : 0),
      line: line || (q && termHit !== local(x.label) ? termHit : ''),
    });
  };
  if (cfg.kind === 'maps' || cfg.kind === 'any') for (const x of maps) if (eligible(x)) rank(x);
  if (cfg.kind === 'nodes' || (cfg.kind === 'any' && (q || cfg.active || cfg.scope !== '*')))
    for (const x of nodes) if (eligible(x)) rank(x);
  if (cfg.kind === 'directory') {
    for (const x of directory) if (cfg.scope === '*' || x.category === cfg.scope) rank(x);
  } else if (cfg.kind === 'any' && q && cfg.scope === '*' && !cfg.active) {
    for (const x of directory) if (!Object.hasOwn(atlas, x.slug)) rank(x);
  }
  hits.sort((a, b) => a.score - b.score);
  function visit(x, hit) {
    const state = { map: x.slug, article: x.id, locate: !!x.id, term, kind: hit.kind };
    if (term && x.id && language !== 'both') {
      const v = atlas[x.slug],
        pair = x.tag ? x.label : v[language][x.id],
        title = x.tag ? pair[language] : pair.title + ' ' + pair.body;
      if (!title.toLowerCase().includes(q)) state.lang = 'both';
    }
    return navigate(state);
  }
  const frag = document.createDocumentFragment();
  const limit = cfg.kind === 'directory' ? directory.length : findLimit;
  for (const hit of hits.slice(0, limit)) {
    const { slug, id, line, kind, tag, label } = hit;
    const block = element('div', 'hit-group'),
      head = element('span', 'result-name'),
      cap = element('span', 'caption');
    const row = element('button', 'result');
    row.dataset.map = slug;
    const title = element('strong');
    addMatch(title, local(label), q);
    head.append(title);
    if (language === 'both' && label.en !== label.zh) {
      const en = element('span', 'alternate');
      addMatch(en, label.en, q);
      head.append(en);
    }
    if (kind === 'directory') {
      block.classList.add('reference-row');
      if (language !== 'both' && label.en !== label.zh) {
        const other = element('span', 'alternate');
        addMatch(other, language === 'zh' ? label.en : label.zh, q);
        head.append(other);
      }
      const text = tr(...referenceGroups[hit.category]);
      const group = element('small', 'hit-route', text);
      head.append(group);
      const jump = external(hit.href, 'roadmap.sh');
      jump.setAttribute('aria-label', tr('在新标签中打开 ', 'Open in a new tab · ') + local(label));
      jump.className = 'result official-link';
      jump.dataset.reference = slug;
      cap.textContent = 'roadmap.sh ↗';
      jump.replaceChildren(head, cap);
      block.append(jump);
      if (Object.hasOwn(atlas, slug)) {
        const localPath = element('button', 'reference-local', tr('站内课程', 'Local path'));
        localPath.title = local(atlas[slug].map.name);
        localPath.setAttribute('aria-label', localPath.textContent + ' · ' + localPath.title);
        localPath.dataset.local = slug;
        localPath.onclick = () => navigate({ map: slug });
        block.append(localPath);
      }
      frag.append(block);
      continue;
    }
    const area = directions.find((g) =>
      slug === rootMap ? g.ids.includes(id) : g.maps.includes(slug),
    );
    const route = [
      area ? local(area.short) : '',
      id ? local(atlas[slug].map.name) : '',
      tag ? atlas[slug][language === 'en' ? 'en' : 'zh'][id].title : '',
    ];
    if (route.some(Boolean))
      head.append(element('small', 'hit-route', route.filter(Boolean).join(' › ')));
    if (q && line) {
      const preview = element('span', 'hit-line');
      addMatch(preview, matchLine(line, q), q);
      head.append(preview);
    }
    cap.textContent = tag
      ? local(labels[tag] || labels.article)
      : kind === 'maps'
        ? tr('路线图', 'Roadmap')
        : tr('知识点', 'Topic');
    if (id) {
      const state = readSetting(getKey(slug, id));
      if (stateLabels[state]) cap.append(element('span', 'hit-status', local(stateLabels[state])));
    }
    row.onclick = () => visit(hit, hit);
    block.append(row);
    row.append(head, cap);
    frag.append(block);
  }
  if (hits.length > limit) {
    const next = element('button', 'strong-action', tr('显示更多', 'Show more'));
    next.onclick = () => {
      findLimit += 50;
      showResults(results.scrollTop);
    };
    frag.append(next);
  }
  if (!hits.length) frag.append(element('p', 'empty', local(labels.nothing)));
  hitCount.textContent = tr(
    hits.length.toLocaleString('en-US') + ' 条结果',
    hits.length.toLocaleString('en-US') + ' results',
  );

  if (cfg.kind === 'directory') {
    hitCount.textContent += tr(
      '  ·  站内课程可离线阅读，官网路线需联网',
      '  ·  Local paths work offline. Official links need internet.',
    );
  }
  results.replaceChildren(frag);
  results.scrollTop = scroll;
}
$('#dismiss').onclick = () => catalog.close();
catalog.addEventListener('click', (e) => {
  if (e.target === catalog) catalog.close();
});
query.addEventListener('input', () => {
  findLimit = 40;
  showResults();
});
query.addEventListener('keydown', (e) => {
  if (e.isComposing) return;
  if (e.key === 'Enter') {
    showResults();
    results.querySelector('.result')?.click();
  }
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    results.querySelector('.result')?.focus();
  }
});
