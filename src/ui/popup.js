import { LANGUAGE_KEY, t, translatePage, useLanguage } from '../shared/i18n.mjs';
import { modeColor, presetModes } from '../shared/appearance.mjs';
import { colorSwatch, describeRoute, displayMessage, element, fillTargets, proxyStatus, send } from './ui.mjs';

const $ = id => document.getElementById(id);
let site = '';
let busy = false;
let lastState;
let noticeTimeout;

function showNotice(message, { error = false, autoDismiss = false } = {}) {
  clearTimeout(noticeTimeout);
  displayMessage($('notice'), message, error);
  if (autoDismiss) {
    noticeTimeout = setTimeout(() => showNotice(''), 5000);
  }
}

function render(state) {
  lastState = state;
  const { config } = state;
  const issue = $('proxy-issue');
  issue.textContent = state.proxyProblem?.name ?? (state.applied ? '' : proxyStatus(state));
  issue.hidden = !issue.textContent;
  const [automatic, ...otherPresets] = Object.entries(presetModes).map(([mode, preset]) => [mode, t(preset.name)]);
  const choices = [automatic, ...config.nodes.map(node => [node.id, node.name]), ...otherPresets];
  $('modes').replaceChildren(...choices.map(([mode, label]) => {
    const item = element('li');
    const button = element('button', undefined, { type: 'button', 'aria-pressed': String(config.mode === mode) });
    button.append(colorSwatch(modeColor(config, mode)), element('span', label));
    button.disabled = busy;
    button.addEventListener('click', () => run(() => send('switch', { mode })));
    item.append(button);
    return item;
  }));
  if (site) {
    $('route').textContent = state.applied
      ? describeRoute(config, site, { includeReason: false })
      : site + ' → ' + t('routeManaged');
    fillTargets($('target'), config, $('target').value || config.nodes[0]?.id || 'direct');
  } else {
    $('route').textContent = t('noTabDomain');
  }
  $('quick').hidden = !site;
}

async function run(operation, confirmation = '') {
  if (busy) return;
  busy = true;
  for (const button of $('modes').querySelectorAll('button')) button.disabled = true;
  showNotice('');
  try {
    const state = await operation();
    busy = false;
    render(state);
    if (confirmation) showNotice(confirmation, { autoDismiss: true });
  } catch (error) {
    showNotice(error.message, { error: true });
  } finally {
    busy = false;
    for (const button of $('modes').querySelectorAll('button')) button.disabled = false;
  }
}

$('options').addEventListener('click', () => chrome.runtime.openOptionsPage());
$('quickForm').addEventListener('submit', event => {
  event.preventDefault();
  run(() => send('quickRule', { pattern: $('quickDomain').value, target: $('target').value }), t('ruleAdded'));
});
chrome.proxy.settings.onChange.addListener(() => {
  if (!busy) send('get').then(render).catch(error => showNotice(error.message, { error: true }));
});
function applyUILanguage(preference) {
  useLanguage(preference);
  translatePage();
  if (lastState) render(lastState);
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[LANGUAGE_KEY]) applyUILanguage(changes[LANGUAGE_KEY].newValue);
  if (!busy && ((area === 'session' && changes.proxyProblem) || (area === 'local' && changes.proxyManager))) {
    send('get').then(render).catch(error => showNotice(error.message, { error: true }));
  }
});

try {
  const preferences = await chrome.storage.local.get(LANGUAGE_KEY);
  applyUILanguage(preferences[LANGUAGE_KEY]);
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (/^https?:\/\//.test(tab?.url ?? '')) {
    site = new URL(tab.url).hostname;
    $('quickDomain').value = site;
  }
  render(await send('get'));
} catch (error) {
  showNotice(error.message, { error: true });
}
