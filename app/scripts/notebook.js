'use strict';

const repository = 'https://github.com/enoughnow/fde-atlas';
const noteKey = (slug, id) => studyPrefix + 'note.' + slug + '.' + id;

function downloadText(name, text, mime = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' }));
  const link = element('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function downloadNotes() {
  const lines = ['# FDE Atlas', ''];
  for (const [slug, data] of Object.entries(atlas)) {
    let heading = false;
    for (const id of Object.keys(data.en)) {
      const value = readSetting(noteKey(slug, id));
      if (!value?.trim()) continue;
      if (!heading) {
        lines.push('## ' + local(data.map.name), '');
        heading = true;
      }
      lines.push('### ' + local({ zh: data.zh[id].title, en: data.en[id].title }), '', value, '');
    }
  }
  if (lines.length === 2) return;
  downloadText('FDE-Atlas-notes.md', lines.join('\n'), 'text/markdown');
}
function external(href, text) {
  const a = element('a', 'atlas-out', text);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.append(icon('arrow'));
  return a;
}
function atlasWelcome() {
  const { button, glyph } = overviewUI;
  const banner = element('section', 'atlas-intro'),
    summary = element('div', 'atlas-summary');
  const tag = element(
    'div',
    'atlas-kicker',
    tr('现场案例   /   工单对账', 'FIELD CASE   /   RECONCILIATION'),
  );
  summary.append(
    tag,
    element(
      'h2',
      '',
      tr('124 次提交，为什么只有 110 张工单？', '124 submissions. Only 110 tickets. Why?'),
    ),
    element(
      'p',
      '',
      tr(
        '用一份可下载的模拟日志找出差异，再沿着路线追踪从接入到交付的每个环节。',
        'Investigate a sample log, trace the missing tickets and prepare the next shift to do it again.',
      ),
    ),
  );
  const run = button('case', tr('开始排查', 'Start the case'), () => jumpTo(rootMap, 'brief'));
  run.append(glyph('next'));
  banner.append(summary, run);
  return banner;
}
function atlasFooter() {
  const footer = element('footer', 'atlas-footer');
  const note = overviewUI.button('text', tr('导出笔记', 'Export notes'), downloadNotes, 'save');
  note.disabled = !Array.from(allSettings().keys()).some((k) =>
    k.startsWith(studyPrefix + 'note.'),
  );
  const status = element(
    'span',
    '',
    tr('进度和笔记保存在此浏览器', 'Notes and progress stay in this browser'),
  );
  footer.append(
    status,
    note,
    external(
      repository + '/releases/latest/download/fde-atlas.html',
      tr('下载离线版', 'Download offline'),
    ),
    external(repository, 'GitHub'),
  );
  return footer;
}

// A small, deterministic fixture. All identifiers are invented.
function caseLog() {
  const rows = ['attempt_id,application_id,validation,ticket_id'];
  for (let i = 1; i <= 124; i++) {
    const key = i <= 118 ? i : i - 118;
    const validation = key <= 110 || key > 115 ? 'accepted' : 'rejected';
    const ticket = key <= 110 ? 'T' + (800 + key) : '';
    rows.push([i, 'A' + (300 + key), validation, ticket].join(','));
  }
  return rows.join('\r\n') + '\r\n';
}

function caseExercise() {
  const box = element('section', 'practice');
  const download = overviewUI.button(
    'text',
    tr('下载示例日志 · CSV', 'Download sample log · CSV'),
    () => downloadText('ticket-intake.csv', caseLog(), 'text/csv'),
    'save',
  );
  box.append(
    download,
    element(
      'p',
      '',
      tr(
        '按申请编号去重。通过校验却没有工单的申请有几条？',
        'Count each application once. How many passed validation but have no ticket?',
      ),
    ),
  );
  const form = element('form', 'practice-form');
  const field = element('input');
  field.type = 'number';
  field.min = 0;
  field.max = 124;
  field.required = true;
  field.setAttribute('aria-label', tr('申请数量', 'Number of applications'));
  const submit = element('button', '', tr('核对答案', 'Check answer'));
  const hint = element('p', 'practice-answer');
  hint.setAttribute('role', 'status');
  form.onsubmit = (ev) => {
    ev.preventDefault();
    const ok = field.valueAsNumber === 3;
    hint.textContent = ok
      ? tr(
          '答对了。A416、A417、A418 都通过了校验，工单号为空。',
          'Correct. A416, A417 and A418 passed validation and have no ticket ID.',
        )
      : tr(
          '先按 application_id 去重，再排除 rejected，检查 ticket_id 是否为空。',
          'Deduplicate by application_id, exclude rejected rows and check for an empty ticket_id.',
        );
    hint.classList.toggle('correct', ok);
  };
  form.append(field, submit);
  box.append(form, hint);
  return box;
}
function appendStudyTools(id) {
  const { button, glyph } = overviewUI;
  const slug = currentMap;
  if (slug === rootMap && ['brief', 'grain'].includes(id)) reading.append(caseExercise());
  if (slug === 'python-data-analysis' && id === topicIDs[0]) {
    reading.append(
      button(
        'text',
        tr('下载订单示例 · CSV', 'Download sample orders · CSV'),
        () =>
          downloadText(
            'orders.csv',
            'line,shop,qty,cents\r\n01,A,2,300\r\n02, B ,1,500\r\n02,B,1,500\r\n03,A,?,300\r\n',
            'text/csv',
          ),
        'save',
      ),
    );
  }
  const controls = element('div', 'study-links');
  const keys = Object.keys(contentEN),
    at = keys.indexOf(id);
  if (slug === rootMap) {
    const row = [overviewTree.intro, ...directions]
      .flatMap((g) => g.rows)
      .find((r) => r.topic.id === id);
    for (const path of row?.maps || [])
      controls.append(button('path', local(atlas[path].map.name), () => jumpTo(path), 'map'));
  } else if (slug === 'python')
    controls.append(
      button(
        'path',
        local(atlas['python-data-analysis'].map.name),
        () => jumpTo('python-data-analysis'),
        'map',
      ),
    );
  if (controls.childElementCount) reading.append(controls);
  const notes = element('section', 'lesson-notes');
  notes.dataset.anchor = 'notes';
  const heading = element('label', '', tr('我的笔记', 'My notes'));
  const field = element('textarea');
  field.id = 'lesson-notes';
  field.rows = 3;
  field.maxLength = 5000;
  heading.htmlFor = field.id;
  field.placeholder = tr(
    '写下你的判断或要核对的证据…',
    'Record a hypothesis or evidence to check…',
  );
  const key = noteKey(slug, id);
  field.value = readSetting(key) || '';
  const pending = tr('暂存于此页，请导出备份', 'In this tab only · export a backup');
  const info = element('span', '', memorySettings.has(key) ? pending : tr('仅此浏览器可见', 'Stored in this browser'));
  info.setAttribute('role', 'status');
  field.addEventListener('input', () => {
    writeSetting(key, field.value || null);
    info.textContent = memorySettings.has(key) ? pending : tr('已记录在本机', 'Saved locally');
  });
  const top = element('div');
  top.append(heading, info);
  notes.append(top, field);
  reading.append(notes);
  const nav = element('nav', 'study-nav');
  function turn(delta) {
    const next = keys[at + delta];
    if (!next) return;
    const b = button('turn', '', () => navigate({ map: slug, article: next, locate: true }, true));
    b.classList.toggle('previous', delta === -1);
    const text = element(
      'span',
      '',
      local({ zh: contentZH[next].title, en: contentEN[next].title }),
    );
    text.prepend(
      element(
        'small',
        '',
        delta === 1 ? tr('下一节', 'Next lesson') : tr('上一节', 'Previous lesson'),
      ),
    );
    b.append(text, glyph('next'));
    nav.append(b);
  }
  turn(-1);
  turn(1);
  reading.append(nav);
}
