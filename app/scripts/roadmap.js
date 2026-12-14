'use strict';

// The same node ID is used for the directory, deep links, articles and status.
const viewport = $('#viewport'),
  tiles = new Map();
let mapById = new Map(),
  activeBranch = 0,
  branches = [];
function mapGroups(slug, nodes) {
  if (slug === rootMap) {
    return [overviewTree.intro, ...directions].map((g, i) => ({ ...g, index: i - 1 }));
  }
  return subjectBranches[slug].map((group, index) => {
    const rows = group.rows.map(([head, children]) => ({
      topic: nodes.get(head),
      children: children.map((id) => nodes.get(id)),
      maps: [],
    }));
    const all = rows.flatMap((r) => [r.topic, ...r.children]).filter(Boolean);
    const ids = all.filter((n) => validNode(slug, n.id)).map((n) => n.id);
    const checks = all
      .filter((n) => n.type === 'todo' || n.type === 'checklist')
      .flatMap((n) => n.items || [n]);
    return { ...group, index, rows, ids, checks };
  });
}
function initMap(state) {
  mapById = new Map(roadmapData.nodes.map((n) => [n.id, n]));
  branches = mapGroups(currentMap, mapById);
  const target = state.article || state.focus;
  activeBranch =
    branches.find((g) => g.ids.includes(target))?.index ??
    branches.find((g) => g.index === state.branch)?.index ??
    0;
  drawMapText(Number.isInteger(state.branch) && Number.isFinite(state.y) ? state.y : 0);
}
function markBranch() {
  for (const g of branches) {
    const active = g.index === activeBranch;
    g.control.setAttribute('aria-pressed', String(active));
    g.section.hidden = !active;
  }
}
function selectBranch(index, jump = false) {
  if (reader.open || busy || !branches.some((g) => g.index === index)) return;
  activeBranch = index;
  viewport.querySelector('.focus-node')?.classList.remove('focus-node');
  currentRoute.focus = null;
  markBranch();
  const chosen = branches.find((g) => g.index === index);
  chosen.control.focus({ preventScroll: true });
  if (jump) viewport.scrollTop = 0;
  const bottom = chosen.section.querySelector('.ov-thead').getBoundingClientRect().bottom;
  if (bottom > viewport.clientHeight - 104) chosen.section.scrollIntoView({ block: 'start' });
  storeMapView();
  rememberView();
}
function updateBranchProgress(done) {
  viewport.querySelector('.ov-root-count').textContent = done + ' / ' + topicIDs.length;
  for (const g of branches) {
    const learning = g.ids.some((id) => statusById.get(id) === 'learning');
    const checks = g.checks || [];
    const count = g.ids.filter((id) => statusById.get(id) === 'done').length;
    const checked = checks.filter(
      (it) => readSetting(storagePrefix + 'check.' + it.id) === '1',
    ).length;
    const detail = g.ids.length
      ? tr(count + ' / ' + g.ids.length + ' 已完成', count + ' / ' + g.ids.length + ' done')
      : checks.length
        ? tr(
            checked + ' / ' + checks.length + ' 已勾选',
            checked + ' / ' + checks.length + ' checked',
          )
        : tr('学习说明', 'Notes');
    if (g.counter) g.counter.textContent = detail;
    g.control.title = local(g) + ' · ' + detail;
    g.control.querySelector('.ov-active')?.remove();
    if (learning) {
      const dot = element('span', 'ov-active');
      dot.title = local(stateLabels.learning);
      dot.setAttribute('aria-label', dot.title);
      g.control.append(dot);
    }
    if (g.index === -1) continue;
    g.control.classList.toggle(
      'is-complete',
      g.ids.length ? count === g.ids.length : checks.length > 0 && checked === checks.length,
    );
  }
}
function refreshChecklist() {
  for (const box of viewport.querySelectorAll('input[data-check]'))
    box.checked = readSetting(storagePrefix + 'check.' + box.dataset.check) === '1';
}
function mapList(n) {
  const list = element('div', 'map-list ' + n.type);
  for (const item of n.items || [n]) {
    const line = element(n.type === 'legend' ? 'div' : 'label', 'list-row');
    if (n.type === 'legend') {
      const dot = element('span', 'map-dot');
      dot.style.background = item.color;
      line.append(dot);
    } else {
      const key = storagePrefix + 'check.' + item.id,
        box = element('input');
      box.type = 'checkbox';
      box.dataset.check = item.id;
      box.checked = readSetting(key) === '1';
      box.onchange = () => {
        writeSetting(key, box.checked ? '1' : null);
        updateProgress();
      };
      line.append(box);
    }
    line.append(overviewUI.dual(item));
    list.append(line);
  }
  return list;
}
function mapLink(n) {
  const link = resourceLink(n.href, 'map-link');
  if (n.id) link.dataset.id = n.id;
  link.append(overviewUI.dual(n), icon('arrow'));
  return link;
}
function mapItem(n, lead = false) {
  const { button, dual, glyph } = overviewUI;
  let item;
  const topic = Object.hasOwn(contentEN, n.id);
  if (topic) {
    item = button(lead ? 'main-node' : 'sub-node', '', () => chooseTopic(n.id));
    item.dataset.node = n.id;
    item.setAttribute('aria-haspopup', 'dialog');
    item.append(dual(n));
    item.title = local(n);

    if (lead) item.append(glyph('next'));
    tiles.set(n.id, item);
  } else if (n.type === 'button') {
    item = mapLink(n);
  } else if (['todo', 'legend', 'checklist'].includes(n.type)) {
    item = mapList(n);
  } else {
    item = dual(n, n.type === 'paragraph' ? 'map-note' : lead ? 'ov-row-label' : 'map-label');
  }
  item.dataset.id = n.id;
  if (n.legend) {
    const dot = element('span', 'map-dot');
    dot.style.background = n.legend.color;
    dot.title = local(n.legend);
    dot.setAttribute('aria-label', dot.title);
    item.prepend(dot);
  }
  return item;
}
function groupTable(g) {
  const { button, dual, glyph, card } = overviewUI;
  const table = element('section', 'ov-table');
  table.id = 'map-section-' + g.index;
  const top = element('div', 'ov-thead');
  const title = dual(g, 'ov-caption');
  const isMain = currentMap === rootMap;
  if (isMain) {
    const label = roadmapData.nodes.find((n) => n.type === 'label' && n.zh === g.zh);
    if (label) title.dataset.id = label.id;
  }
  title.setAttribute('role', 'heading');
  title.setAttribute('aria-level', '3');
  top.append(title);
  const hint = element('span', 'ov-hint');
  if (isMain && g.maps.length)
    hint.append(glyph('list'), tr('专题目录与关联图', 'Topic list and related maps'));
  else if (g.ids.length)
    hint.append(
      glyph('book'),
      tr(
        g.ids.length + ' 个知识点',
        g.ids.length + ' ' + (g.ids.length === 1 ? 'topic' : 'topics'),
      ),
    );
  if (hint.childElementCount) top.append(hint);
  table.append(top);
  g.rows.forEach(({ topic, children, maps }, ri) => {
    const row = element('div', 'ov-row');
    const lead = element('section', 'ov-cluster'),
      end = element('div', isMain ? 'ov-cards' : 'map-leaves');
    if (topic) {
      lead.append(mapItem(topic, true));
      if (!isMain) {
        const snippet = element('div', 'lesson-snippet');
        formatInline((language === 'en' ? contentEN : contentZH)[topic.id].body, snippet);
        end.append(snippet);
      }
    }
    if (isMain) {
      if (children.length) {
        const leaves = element('div', 'ov-leaves');
        for (const n of children) leaves.append(mapItem(n));
        lead.append(leaves);
      }
      for (const slug of maps) end.append(card(slug));
    } else {
      for (const n of children) end.append(mapItem(n));
    }
    if (lead.childElementCount && end.childElementCount) {
      const line = element('div', 'ov-cross');
      line.setAttribute('aria-hidden', 'true');
      row.append(lead, line, end);
    } else {
      row.classList.add('map-full');
      row.append(lead.childElementCount ? lead : end);
    }
    table.append(row);
  });
  const foot = element('nav', 'map-steps');
  const previous = branches.find((x) => x.index === g.index - 1),
    next = branches.find((x) => x.index === g.index + 1);
  if (previous) {
    const b = button(
      'text',
      local(previous.short || previous),
      () => selectBranch(previous.index, true),
      'next',
    );
    b.classList.add('map-prev');
    foot.append(b);
  }
  if (next) {
    const b = button('more', local(next.short || next), () => selectBranch(next.index, true));
    b.append(glyph('next'));
    foot.append(b);
  }
  table.append(foot);
  return table;
}
function mapReferences() {
  const wrap = element('div', 'map-references');
  const { dual, glyph } = overviewUI;
  function add(n, links) {
    const section = element('section', 'map-reference'),
      heading = element('h3', 'ov-heading');
    heading.append(glyph('map'), n.zh || n.en ? dual(n) : tr('相关路线图', 'Related roadmaps'));
    section.dataset.id = n.id;
    const items = element('div', 'ov-cards');
    for (const link of links) items.append(mapLink(link));
    section.append(heading, items);
    wrap.append(section);
  }
  for (const node of roadmapData.nodes) if (node.type === 'linksgroup') add(node, node.links);
  return wrap;
}
function mapNav() {
  const { button, glyph } = overviewUI;
  const row = element('div', 'ov-space ov-step');
  const nav = element('nav', 'map-crumbs');
  const home = button('text', tr('学习总览', 'Overview'), goHome, 'tree');
  home.id = 'open-overview';
  nav.append(home, glyph('next'));
  if (currentMap !== rootMap) {
    const owner = directions.findIndex((g) => g.maps.includes(currentMap));
    const parent = directions[overviewUI.selection()]?.maps.includes(currentMap)
      ? overviewUI.selection()
      : owner;
    nav.append(
      button('text', tr('FDE 现场手册', 'Field guide'), () =>
        navigate({ map: rootMap, branch: parent }),
      ),
      glyph('next'),
    );
  } else if (history.state?.depth) {
    const back = button('text', local(labels.back), () => history.back());
    back.id = 'return';
    back.prepend(readerGlyph('back'));
    nav.prepend(back);
  }
  const now = element(
    'h2',
    'ov-heading',
    currentMap === rootMap ? tr('FDE 现场手册', 'Field guide') : local(roadmapData.name),
  );
  now.setAttribute('aria-current', 'page');
  nav.append(now);
  const amount = element('div', 'ov-stats map-progress');
  const bar = element('progress', 'ov-meter'),
    count = element('span');
  bar.id = 'progress';
  bar.setAttribute('aria-label', local(labels.progress));
  count.id = 'progress-count';
  amount.setAttribute('aria-live', 'polite');
  amount.append(element('span', '', local(labels.progress)), bar, count);
  row.append(nav, amount);
  return row;
}
function branchIcon(g) {
  if (g.icon) return g.icon;
  const s = g.en.toLowerCase();
  if (/complexity|diagnos|benchmark/.test(s)) return 'pulse';
  if (/security|defense|privacy/.test(s)) return 'shield';
  if (/search|sorting/.test(s)) return 'search';
  if (/practice|exercise|project|testing/.test(s)) return 'tasks';
  if (/index|advanced structure|fundamental data/.test(s)) return 'data';
  if (/types|standards|format/.test(s)) return 'types';
  if (/concurrency|async|process/.test(s)) return 'fork';
  if (/files|directory/.test(s)) return 'folder';
  if (/cloud|deploy|hosting|serverless|network|infrastructure/.test(s)) return 'cloud';
  if (/database|storag|persistence|sql|file|warehouse/.test(s)) return 'data';
  if (/testing|optim|observ|performance|diagnos|monitor|logging/.test(s)) return 'pulse';
  if (/model|prompt|agent|ai |inference/.test(s)) return 'ai';
  if (/intro|basic|foundations|fundamental|overview/.test(s)) return 'book';
  if (/tools|library|package|framework|environment/.test(s)) return 'stack';
  if (/type|syntax|language|coding|script|programming/.test(s)) return 'code';
  if (/architecture|structure|tree|graph/.test(s)) return 'tree';
  if (/checklist|commands|reference/.test(s)) return 'list';
  return ['code', 'stack', 'tree', 'book', 'cloud', 'pulse', 'list'][g.index];
}
function mapGraph() {
  const { button, dual, glyph, openPanel } = overviewUI;
  const graph = element('div', 'ov-graph'),
    trunk = element('div', 'ov-trunk');
  const main = currentMap === rootMap;
  const back = button('intro', local(labels.back), () =>
    history.state?.depth ? history.back() : goHome(),
  );
  back.id = 'return';
  back.prepend(readerGlyph('back'));
  const intro = branches.find((g) => g.index === -1);
  if (intro) {
    intro.control = button('intro', local(intro), () => selectBranch(-1), 'book');
    intro.control.dataset.branch = -1;
    intro.control.setAttribute('aria-controls', 'map-section--1');
    trunk.append(intro.control);
  } else trunk.append(back);
  const root = element('div', 'ov-root');
  const title = roadmapData.nodes.find((n) => n.type === 'title') || roadmapData.name;
  if (title.id) root.dataset.id = title.id;
  root.append(glyph('map'), dual(title), element('span', 'ov-root-count'));
  const menu = button(
    'outline',
    main ? tr('手册目录', 'Guide index') : tr('专题目录', 'Topic list'),
    () => openPanel(currentMap),
    'list',
  );
  menu.dataset.directory = currentMap;
  menu.setAttribute('aria-haspopup', 'dialog');
  trunk.append(root, menu);
  const list = element('div', 'ov-branches'),
    groups = branches.filter((g) => g !== intro);
  list.style.setProperty('--columns', groups.length);
  const used = new Set();
  for (const g of groups) {
    const symbols = [branchIcon(g), 'code', 'stack', 'tree', 'book', 'tasks', 'pulse', 'list'];
    const symbol = symbols.find((key) => !used.has(key));
    used.add(symbol);
    const b = button('branch', '', () => selectBranch(g.index), symbol);
    g.control = b;
    b.dataset.branch = g.index;
    b.setAttribute('aria-controls', 'map-section-' + g.index);
    const line = element('span', 'ov-branch-text');
    g.counter = element('small');
    line.append(dual(g.short || g), g.counter);
    b.append(line);
    list.append(b);
  }
  graph.append(trunk, list);
  return graph;
}
function drawMapText(y = viewport.scrollTop) {
  const { header, clearProgress } = overviewUI;
  clearProgress();
  tiles.clear();
  const main = element('div', 'ov-rail ov-body'),
    tree = element('section', 'ov-tree');
  tree.append(mapGraph());
  for (const g of branches) {
    g.section = groupTable(g);
    tree.append(g.section);
  }
  markBranch();
  main.append(mapNav(), tree, mapReferences());
  viewport.replaceChildren(header(true), main);
  for (const id of topicIDs) refreshNodeStatus(id);
  updateProgress();
  viewport.scrollTop = y;
  if (reader.open && activeId) tiles.get(activeId)?.classList.add('current');
  if (currentRoute.focus) revealNode(currentRoute.focus);
  else if (reader.open && activeId) revealNode(activeId);
}
