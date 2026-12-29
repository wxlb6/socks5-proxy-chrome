import { formatMessage, LANGUAGE_KEY, localizedError, t, translatePage, useLanguage } from '../shared/i18n.mjs';
import { nextNodeColor, nodeColor, normalizeModeColors, presetModes } from '../shared/appearance.mjs';
import {
  DEFAULT_BYPASS_LIST, formatDomainPattern, MAX_RULES, normalizeBypassList, normalizeHost, parseDomainPattern, validateConfig,
} from '../shared/proxy-core.mjs';
import { authorize, colorSwatch, describeRoute, displayMessage, element, fillTargets, proxyStatus, send } from './ui.mjs';

const $ = id => document.getElementById(id);
const PAGE_SIZE = 30;
const RECOMMENDED_AUTO_PROXY_URL = 'https://raw.githubusercontent.com/gfwlist/gfwlist/master/gfwlist.txt';
const feedDateTime = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});
let state;
let draft;
let dirty = false;
let busy = false;
let nodeEdit = null;
let rulePage = 0;
let feedPage = 0;

function button(label, action, disabled = false, title = '') {
  const control = element('button', label, { type: 'button' });
  if (title) control.setAttribute('aria-label', title);
  control.disabled = disabled;
  control.addEventListener('click', action);
  return control;
}

function setDirty() {
  dirty = true;
  $('save').disabled = busy;
  displayMessage($('notice'), t('pendingChanges'));
  $('previewResult').textContent = '';
}

function resetNode() {
  nodeEdit = null;
  $('nodeForm').reset();
  $('nodeColor').value = nextNodeColor(draft.nodes);
  renderNodeFormTitle();
  $('nodeCancel').hidden = true;
}

function renderNodeFormTitle() {
  $('nodeFormTitle').textContent = t(nodeEdit ? 'editNode' : 'newNode');
  $('nodeSubmit').textContent = t(nodeEdit ? 'updateNode' : 'addNode');
}

function editNode(node) {
  nodeEdit = node.id;
  $('nodeName').value = node.name;
  $('nodeHost').value = node.host;
  $('nodePort').value = node.port;
  $('nodeColor').value = node.color;
  renderNodeFormTitle();
  $('nodeCancel').hidden = false;
  $('nodeName').focus();
}

function removeNode(node) {
  if (draft.mode === node.id || draft.defaultTarget === node.id || draft.subscription.target === node.id
      || draft.rules.some(rule => rule.target === node.id)) {
    displayMessage($('notice'), t('nodesInUse'), true);
    return;
  }
  draft.nodes = draft.nodes.filter(item => item.id !== node.id);
  if (nodeEdit === node.id || nodeEdit === null) resetNode();
  setDirty();
  renderNodes();
  renderRules();
}

function moveRule(index, newIndex) {
  const [rule] = draft.rules.splice(index, 1);
  draft.rules.splice(newIndex, 0, rule);
  setDirty();
  rulePage = Math.floor(newIndex / PAGE_SIZE);
  renderRules();
  showRule(newIndex).focus();
}

function showRule(index) {
  const page = Math.floor(index / PAGE_SIZE);
  if (page !== rulePage || !$('rule-pattern-' + index)) {
    rulePage = page;
    renderRules();
  }
  return $('rule-pattern-' + index);
}

function renderPresets() {
  $('presets').replaceChildren(...Object.entries(presetModes).map(([mode, preset]) => {
    const item = element('li', undefined, { class: 'row preset' });
    const copy = element('div', undefined, { class: 'grow' });
    copy.append(element('strong', t(preset.name)), element('p', t(preset.description), { class: 'muted' }));

    const input = element('input', undefined, { type: 'color', 'aria-label': t('iconColorFor', t(preset.name)) });
    input.value = draft.modeColors[mode];
    input.addEventListener('input', () => {
      draft.modeColors[mode] = input.value;
      setDirty();
    });

    item.append(copy, input);
    return item;
  }));
}

function renderNodes() {
  $('nodes').replaceChildren(...draft.nodes.map(node => {
    const item = element('li', undefined, { class: 'node-card' });
    const details = element('div', undefined, { class: 'node-details' });
    const identity = element('div', undefined, { class: 'node-identity' });
    identity.append(element('strong', node.name), element('span', node.host + ':' + node.port, { class: 'muted' }));
    details.append(colorSwatch(node.color), identity);

    const actions = element('div', undefined, { class: 'node-actions' });
    actions.append(
      button(t('edit'), () => editNode(node), false, t('editNamedNode', node.name)),
      button(t('delete'), () => removeNode(node), false, t('deleteNamedNode', node.name)));
    item.append(details, actions);
    return item;
  }));
  fillTargets($('defaultTarget'), draft, draft.defaultTarget);
  fillTargets($('feedTarget'), draft, draft.subscription.target);
}

function renderRules() {
  const count = draft.rules.length;
  const pageCount = Math.max(1, Math.ceil(count / PAGE_SIZE));
  rulePage = Math.min(pageCount - 1, rulePage);
  $('ruleHeadings').hidden = count === 0;
  $('rulePager').hidden = pageCount < 2;
  $('page').textContent = (rulePage + 1) + ' / ' + pageCount;
  $('prev').disabled = rulePage === 0;
  $('next').disabled = rulePage + 1 === pageCount;
  const offset = rulePage * PAGE_SIZE;
  $('rules').start = offset + 1;
  $('rules').replaceChildren(...draft.rules.slice(offset, offset + PAGE_SIZE).map((rule, position) => {
    const index = offset + position;
    const number = index + 1;
    const item = element('li', undefined, { class: 'rule-row' });
    const pattern = element('input', undefined, {
      id: 'rule-pattern-' + index, type: 'text', placeholder: t('shortDomainExample'),
      'aria-label': t('ruleDomain', number), 'aria-describedby': 'rulePatternHint', spellcheck: 'false', required: '',
    });
    pattern.value = rule.pattern;
    pattern.addEventListener('input', () => {
      rule.pattern = pattern.value;
      pattern.setCustomValidity('');
      pattern.removeAttribute('aria-invalid');
      setDirty();
    });

    const line = element('select', undefined, { 'aria-label': t('ruleRoute', number) });
    fillTargets(line, draft, rule.target);
    line.addEventListener('change', () => {
      rule.target = line.value;
      setDirty();
    });

    const enabled = element('input', undefined, { type: 'checkbox', 'aria-label': t('ruleEnabled', number) });
    enabled.checked = rule.enabled;
    enabled.addEventListener('change', () => {
      rule.enabled = enabled.checked;
      setDirty();
    });

    const actions = element('div', undefined, { class: 'rule-actions' });
    actions.append(
      button(t('moveUp'), () => moveRule(index, index - 1), index === 0, t('ruleUp', number)),
      button(t('moveDown'), () => moveRule(index, index + 1), index === count - 1, t('ruleDown', number)),
      button(t('delete'), () => {
        draft.rules.splice(index, 1);
        setDirty();
        renderRules();
      }, false, t('ruleDelete', number)),
    );
    const enabledCell = element('label', undefined, { class: 'rule-enabled' });
    enabledCell.append(enabled, element('span', t('enabled')));
    const domainField = element('label', undefined, { class: 'rule-field' });
    domainField.append(element('span', t('domain')), pattern);
    const lineField = element('label', undefined, { class: 'rule-field' });
    lineField.append(element('span', t('route')), line);
    item.append(domainField, lineField, enabledCell, actions);
    return item;
  }));
}

function renderFeedRules() {
  const rules = draft.subscription.rules;
  const query = $('feedSearch').value.trim().toLowerCase();
  const exceptionsOnly = $('feedExceptionsOnly').checked;
  const visibleRules = exceptionsOnly ? rules.filter(rule => rule.exception) : rules;
  const matches = query ? visibleRules.filter(rule => formatDomainPattern(rule).includes(query)) : visibleRules;
  const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  feedPage = Math.min(feedPage, pages - 1);
  const start = feedPage * PAGE_SIZE;
  const page = matches.slice(start, start + PAGE_SIZE);

  $('feedResults').textContent = page.length
    ? t('feedRange', start + 1, start + page.length, matches.length)
    : !rules.length ? t('noCache') : visibleRules.length ? t('noRuleMatches') : t('noExceptions');
  $('feedRules').hidden = !page.length;
  $('feedRules').replaceChildren(...page.map(rule => {
    const row = element('li');
    row.append(element('span', formatDomainPattern(rule)));
    if (rule.exception) row.append(element('span', t('exceptionRow'), { class: 'muted' }));
    return row;
  }));
  $('feedPager').hidden = pages < 2;
  $('feedPage').textContent = (feedPage + 1) + ' / ' + pages;
  $('feedPrev').disabled = feedPage === 0;
  $('feedNext').disabled = feedPage + 1 === pages;
}

function load(value) {
  state = value;
  draft = structuredClone(state.config);
  draft.modeColors = normalizeModeColors(draft.modeColors);
  draft.rules = draft.rules.map(rule => ({ pattern: formatDomainPattern(rule), target: rule.target, enabled: rule.enabled }));
  draft.nodes.forEach((node, index) => { node.color = nodeColor(node.color, index); });
  dirty = false;
  resetNode();
  $('bypassList').value = draft.bypassList.join('\n');
  $('bypassList').removeAttribute('aria-invalid');
  $('feedUrl').value = draft.subscription.url;
  $('automatic').checked = draft.subscription.automatic;
  $('save').disabled = true;
  renderSettings();
}

function renderMigration() {
  $('migration').hidden = !state.issues.length;
  $('migrationIssues').replaceChildren(...state.issues.map(issue => element('li', formatMessage(issue))));
  $('cleanLegacyDomains').hidden = !state.issues.some(issue => issue?.key === 'legacySkippedDomain');
}

function renderSettings() {
  $('effective').textContent = proxyStatus(state) + (state.proxyProblem ? ' · ' + state.proxyProblem.name : '');
  renderNodeFormTitle();
  const { rules, ignored, updatedAt } = draft.subscription;
  const refreshDate = new Date(updatedAt);
  const refreshed = updatedAt === null || !Number.isFinite(refreshDate.getTime())
    ? t('neverRefreshed')
    : feedDateTime.format(refreshDate);
  $('feedStatus').textContent = t('feedStatus', rules.length, ignored, refreshed)
    + (state.subscriptionError ? '\n' + t('feedFailed', formatMessage(state.subscriptionError)) : '');
  renderMigration();
  renderPresets();
  renderNodes();
  renderRules();
  renderFeedRules();
}

function applyUILanguage(preference) {
  useLanguage(preference);
  translatePage();
  $('uiLanguage').value = preference === 'zh-CN' || preference === 'en' ? preference : 'auto';
  if (!state) return;
  renderSettings();
  $('previewResult').textContent = '';
  $('testResult').textContent = '';
  if (!busy) displayMessage($('notice'), dirty ? t('pendingChanges') : '');
}

function configFromDraft(focusInvalid = false) {
  const bypassField = $('bypassList');
  let bypassList;
  try {
    const entries = bypassField.value.split(/[\n,;]+/).map(item => item.trim()).filter(Boolean);
    bypassList = normalizeBypassList(entries);
  } catch (error) {
    if (focusInvalid) {
      bypassField.setAttribute('aria-invalid', 'true');
      bypassField.focus();
    }
    throw error;
  }
  const rules = draft.rules.map(({ pattern, target, enabled }, index) => {
    try {
      return { ...parseDomainPattern(pattern), target, enabled };
    } catch (error) {
      if (focusInvalid) {
        const input = showRule(index);
        input.setCustomValidity(error.message);
        input.setAttribute('aria-invalid', 'true');
        input.reportValidity();
      }
      throw localizedError('ruleError', index + 1, error.message);
    }
  });
  return { ...draft, rules, bypassList };
}

function applyDraft(config) {
  return send('save', { revision: state.revision, config });
}

async function perform(operation, message) {
  if (busy) return;
  busy = true;
  $('save').disabled = true;
  displayMessage($('notice'), t('processing'));
  try {
    const result = await operation();
    if (result) load(result);
    displayMessage($('notice'), message);
  } catch (error) {
    displayMessage($('notice'), error.message, true);
    if (!dirty) {
      try { load(await send('get')); } catch { /* Keep the last displayed settings. */ }
    }
  } finally {
    busy = false;
    $('save').disabled = !dirty;
  }
}

$('ruleForm').addEventListener('submit', event => {
  event.preventDefault();
  perform(async () => {
    const config = configFromDraft(true);
    const { subscription } = config;
    const saved = state.config.subscription;
    if (subscription.automatic && subscription.url && (!saved.automatic || saved.url !== subscription.url)) {
      await authorize(subscription.url);
    }
    return applyDraft(config);
  }, t('applied'));
});

$('reload').addEventListener('click', () => {
  if (!dirty || confirm(t('confirmReload'))) perform(() => send('get'), t('reloaded'));
});

$('cleanLegacyDomains').addEventListener('click', () => {
  if (busy || !confirm(t('confirmCleanLegacyDomains'))) return;
  perform(async () => {
    state.issues = await send('cleanLegacyDomains');
    renderMigration();
  }, t('legacyDomainsCleaned'));
});

$('nodeCancel').addEventListener('click', resetNode);
$('nodeForm').addEventListener('submit', event => {
  event.preventDefault();
  try {
    if (!draft) return;
    if (!nodeEdit && draft.nodes.length >= 100) throw localizedError('nodeLimit');
    const name = $('nodeName').value.trim();
    if (!name) throw localizedError('enterNodeName');
    const node = {
      id: nodeEdit ?? 'node-' + crypto.randomUUID(),
      name, host: normalizeHost($('nodeHost').value), port: $('nodePort').valueAsNumber,
      color: $('nodeColor').value,
    };
    const index = draft.nodes.findIndex(item => item.id === node.id);
    if (index < 0) draft.nodes.push(node);
    else draft.nodes[index] = node;
    resetNode();
    setDirty();
    renderNodes();
  renderRules();
  } catch (error) {
    displayMessage($('notice'), error.message, true);
  }
});

$('addRule').addEventListener('click', () => {
  if (!draft) return;
  if (draft.rules.length >= MAX_RULES) {
    displayMessage($('notice'), t('manualRuleLimit'), true);
    return;
  }
  const index = draft.rules.push({ pattern: '', target: draft.nodes[0]?.id ?? 'direct', enabled: true }) - 1;
  setDirty();
  showRule(index).focus();
});

$('prev').addEventListener('click', () => { rulePage--; renderRules(); });
$('next').addEventListener('click', () => { rulePage++; renderRules(); });
$('bypassList').addEventListener('input', event => {
  event.target.removeAttribute('aria-invalid');
  setDirty();
});
$('resetBypass').addEventListener('click', () => {
  if (!draft) return;
  const field = $('bypassList');
  field.value = DEFAULT_BYPASS_LIST.join('\n');
  field.removeAttribute('aria-invalid');
  setDirty();
});
$('defaultTarget').addEventListener('change', event => {
  draft.defaultTarget = event.target.value;
  setDirty();
});
function updateFeedUrl(value) {
  const url = value.trim();
  if (!draft || draft.subscription.url === url) return;
  draft.subscription.url = url;
  setDirty();
}

$('feedUrl').addEventListener('input', event => updateFeedUrl(event.target.value));
$('recommendedFeed').addEventListener('click', () => {
  if (!draft) return;
  $('feedUrl').value = RECOMMENDED_AUTO_PROXY_URL;
  updateFeedUrl(RECOMMENDED_AUTO_PROXY_URL);
});
$('feedTarget').addEventListener('change', event => {
  draft.subscription.target = event.target.value;
  setDirty();
});
$('automatic').addEventListener('change', event => {
  draft.subscription.automatic = event.target.checked;
  setDirty();
});

function applyFeedFilters() {
  if (!draft) return;
  feedPage = 0;
  renderFeedRules();
}

$('feedSearch').addEventListener('input', applyFeedFilters);
$('feedExceptionsOnly').addEventListener('change', applyFeedFilters);
$('feedPrev').addEventListener('click', () => { feedPage--; renderFeedRules(); });
$('feedNext').addEventListener('click', () => { feedPage++; renderFeedRules(); });

$('refresh').addEventListener('click', () => perform(async () => {
  const config = dirty ? configFromDraft(true) : null;
  await authorize(draft.subscription.url);
  if (config) load(await applyDraft(config));
  return send('refresh');
}, t('feedRefreshed')));

$('clear').addEventListener('click', () => {
  if (dirty) {
    displayMessage($('notice'), t('saveOrDiscard'), true);
    return;
  }
  if (confirm(t('confirmClearCache'))) perform(() => send('clearFeed'), t('cacheCleared'));
});

$('previewForm').addEventListener('submit', event => {
  event.preventDefault();
  try {
    displayMessage($('previewResult'), describeRoute({ ...configFromDraft(), mode: 'auto' }, $('previewInput').value));
  } catch (error) {
    displayMessage($('previewResult'), error.message, true);
  }
});

$('testForm').addEventListener('submit', async event => {
  event.preventDefault();
  const submit = event.target.querySelector('button');
  submit.disabled = true;
  displayMessage($('testResult'), t('testing'));
  try {
    const url = $('testUrl').value;
    await authorize(url);
    const result = await send('test', { url });
    displayMessage($('testResult'), t('testResult', result.target, result.status));
  } catch (error) {
    displayMessage($('testResult'), error.message, true);
  } finally {
    submit.disabled = false;
  }
});

$('export').addEventListener('click', async () => {
  try {
    const current = await send('get');
    const url = URL.createObjectURL(new Blob([JSON.stringify(current.config, null, 2)], { type: 'application/json' }));
    const link = element('a', undefined, { href: url, download: 'socks5-proxy-backup.json' });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    displayMessage($('notice'), error.message, true);
  }
});

$('import').addEventListener('click', () => $('importFile').click());
$('importFile').addEventListener('change', event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  perform(async () => {
    if (file.size > 8 * 1024 * 1024) throw localizedError('backupTooLarge');
    const config = validateConfig(JSON.parse(await file.text()));
    if (!confirm(t('confirmImport'))) {
      throw localizedError('importCanceled');
    }
    return send('import', { revision: state.revision, config });
  }, t('imported'));
});

$('uiLanguage').addEventListener('change', async event => {
  try {
    await chrome.storage.local.set({ [LANGUAGE_KEY]: event.target.value });
  } catch (error) {
    displayMessage($('notice'), error.message, true);
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[LANGUAGE_KEY]) applyUILanguage(changes[LANGUAGE_KEY].newValue);
  if (busy || !state) return;
  if ((area === 'local' && changes.proxyManager) || (area === 'session' && changes.proxyProblem)) {
    send('get').then(value => {
      if (busy) return;
      if (!dirty) load(value);
      else if (value.revision !== state.revision) displayMessage($('notice'), t('changedElsewhere'), true);
    }).catch(error => displayMessage($('notice'), error.message, true));
  }
});
chrome.proxy.settings.onChange.addListener(() => {
  send('get').then(value => {
    if (!busy) $('effective').textContent = proxyStatus(value);
  }).catch(error => displayMessage($('notice'), error.message, true));
});

try {
  const preferences = await chrome.storage.local.get(LANGUAGE_KEY);
  applyUILanguage(preferences[LANGUAGE_KEY]);
  load(await send('get'));
} catch (error) {
  displayMessage($('notice'), error.message, true);
}
