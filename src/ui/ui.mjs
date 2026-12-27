import { formatMessage, localizedError, t } from '../shared/i18n.mjs';
import { targetName } from '../shared/appearance.mjs';
import { httpsUrl, originPattern, preview } from '../shared/proxy-core.mjs';

export function element(tag, text, attributes = {}) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}

export async function send(type, fields = {}) {
  const response = await chrome.runtime.sendMessage({ type, ...fields });
  if (!response) throw localizedError('noBackgroundResponse');
  if (response.error) throw new Error(formatMessage(response.error));
  return response.value;
}

export function colorSwatch(color) {
  const swatch = element('span', undefined, { class: 'color-swatch', 'aria-hidden': 'true' });
  swatch.style.setProperty('--swatch-color', color);
  return swatch;
}

export function fillTargets(select, config, selected) {
  select.replaceChildren(new Option(t('direct'), 'direct'), ...config.nodes.map(node => new Option(node.name, node.id)));
  select.value = selected;
}

export function describeRoute(config, host, { includeReason = true } = {}) {
  const result = preview(config, host);
  if (!includeReason) {
    return result.host + ' → ' + targetName(config, result.target ?? result.source);
  }
  const reasons = {
    browser: t('browserBypass'),
    bypass: t('bypassList'),
    mode: t('currentProfile'),
    manual: t('manualRule', result.index + 1),
    subscription: t('subscriptionRule', result.index + 1),
    exception: t('subscriptionException'),
    default: t('defaultAction'),
  };
  if (!result.target) return result.host + ' · ' + t('chromeChooses');
  return result.host + ' → ' + targetName(config, result.target) + ' · ' + reasons[result.source];
}

export function proxyStatus(state) {
  if (state.effective.control === 'controlled_by_other_extensions') return t('controlledByExtension');
  if (state.effective.control === 'not_controllable') return t('controlledByPolicy');
  if (!state.applied) return t('profileNotApplied');
  if (state.config.mode === 'released') return t('releasedStatus');
  return t('appliedStatus');
}

export function displayMessage(node, text, error = false) {
  node.textContent = text;
  node.classList.toggle('error', error);
}

export async function authorize(value) {
  const url = httpsUrl(value);
  if (!(await chrome.permissions.request({ origins: [originPattern(url)] }))) {
    throw localizedError('permissionDenied');
  }
}
