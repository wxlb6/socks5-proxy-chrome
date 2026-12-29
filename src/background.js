import { errorMessage, LANGUAGE_KEY, localizedError, messageRef, t, useLanguage } from './shared/i18n.mjs';
import { errorColor, modeColor, targetName } from './shared/appearance.mjs';
import {
  chromeConfig, DEFAULT_BYPASS_LIST, httpsUrl, MAX_FEED_BYTES, migrateConfig, originPattern,
  normalizeHost, parseDomainPattern, parseSubscription, preview, validateConfig,
} from './shared/proxy-core.mjs';

const STATE = 'proxyManager';
const LOCAL_LEGACY_DOMAINS = ['bypassDomains', 'forceProxyDomains', 'autoproxyData'];
const SYNC_LEGACY_DOMAINS = ['syncBypassDomains', 'syncForceProxyDomains'];
const ALARM = 'refreshSubscription';
const SCOPE = 'regular';
const ACTION_ICON_SIZES = [16, 20, 24, 32, 48];
const OWN = 'controlled_by_this_extension';
let queue = Promise.resolve();
let refreshTask;
let brandGlyph;

function serialize(operation) {
  const job = queue.then(operation);
  queue = job.catch(() => {});
  return job;
}

function readProxy() {
  return chrome.proxy.settings.get({ incognito: false });
}

function matches(value, expected) {
  if (!expected || value?.mode !== expected.mode) return false;
  if (value.mode === 'pac_script') {
    return value.pacScript?.data === expected.pacScript.data && value.pacScript.mandatory === true;
  }
  if (value.mode === 'fixed_servers') {
    const actual = value.rules?.fallbackProxy;
    const wanted = expected.rules.fallbackProxy;
    const bare = host => host?.replace(/^\[|\]$/g, '');
    const bypass = rules => [...(rules.bypassList ?? [])].sort().join('\n');
    return actual?.scheme === wanted.scheme && bare(actual.host) === bare(wanted.host)
      && actual.port === wanted.port && bypass(value.rules) === bypass(expected.rules)
      && !value.rules.proxyForHttp && !value.rules.proxyForHttps && !value.rules.proxyForFtp;
  }
  return true;
}

function isApplied(actual, expected) {
  return expected ? actual.levelOfControl === OWN && matches(actual.value, expected) : actual.levelOfControl !== OWN;
}

async function program(expected) {
  if (!expected) return chrome.proxy.settings.clear({ scope: SCOPE });
  const actual = await readProxy();
  if (!['controllable_by_this_extension', OWN].includes(actual.levelOfControl)) {
    throw localizedError('proxyControlled');
  }
  await chrome.proxy.settings.set({ value: expected, scope: SCOPE });
}

async function write(state) {
  await chrome.storage.local.set({ [STATE]: state });
}

async function initialize() {
  const local = await chrome.storage.local.get(null);
  useLanguage(local[LANGUAGE_KEY]);
  if (local[STATE]) {
    const state = await recover(local[STATE]);
    if (Object.hasOwn(state.config, 'bypassList')) return state;
    const config = { ...state.config, bypassList: [...DEFAULT_BYPASS_LIST] };
    if (isApplied(await readProxy(), chromeConfig(state.config))) {
      try {
        return await save(state, config);
      } catch (error) {
        state.issues.push(messageRef('bypassPending', errorMessage(error)));
      }
    }
    const next = { ...state, config, revision: state.revision + 1 };
    await write(next);
    return next;
  }
  const sync = await chrome.storage.sync.get(['syncAutoProxyUrl', ...SYNC_LEGACY_DOMAINS]);
  const { config, hasLegacy, issues = [] } = migrateConfig(local, sync);
  const state = { config, revision: 0, issues, subscriptionError: '', sourceGeneration: 0 };
  if (hasLegacy && (Object.hasOwn(local, 'proxyEnabled') || (await readProxy()).levelOfControl === OWN)) {
    const effective = await readProxy();
    const previous = effective.levelOfControl === OWN ? effective.value : null;
    try {
      await program(chromeConfig(config));
      if (!isApplied(await readProxy(), chromeConfig(config))) throw localizedError('chromeMigrationUnconfirmed');
    } catch (error) {
      await restore(previous, await readProxy()).catch(() => {});
      state.issues.push(messageRef('migrationFailed', errorMessage(error)));
    }
  } else if (hasLegacy) {
    config.mode = 'released';
  }
  await write(state);
  return state;
}

function legacyDomainChanges(stored, keys) {
  const changes = {};
  for (const key of keys) {
    const values = stored[key];
    if (!Array.isArray(values)) continue;
    const valid = values.filter(value => {
      try {
        normalizeHost(value);
        return true;
      } catch {
        return false;
      }
    });
    if (valid.length !== values.length) changes[key] = valid;
  }
  return changes;
}

async function cleanLegacyDomains(state) {
  const issues = state.issues.filter(issue => issue?.key !== 'legacySkippedDomain');
  if (issues.length === state.issues.length) return issues;

  const [local, sync] = await Promise.all([
    chrome.storage.local.get(LOCAL_LEGACY_DOMAINS),
    chrome.storage.sync.get(SYNC_LEGACY_DOMAINS),
  ]);
  const synced = legacyDomainChanges(sync, SYNC_LEGACY_DOMAINS);
  if (Object.keys(synced).length) await chrome.storage.sync.set(synced);
  await chrome.storage.local.set({
    ...legacyDomainChanges(local, LOCAL_LEGACY_DOMAINS),
    [STATE]: { ...state, issues },
  });
  return issues;
}

async function recover(state) {
  if (!state.pending) return state;
  if (isApplied(await readProxy(), chromeConfig(state.pending.config))) {
    state = { ...state, ...state.pending, revision: state.revision + 1 };
  }
  delete state.pending;
  await write(state);
  return state;
}

async function restore(previous, actual) {
  if (actual.levelOfControl !== OWN) return;
  if (previous) await program(previous);
  else await program(null);
}

async function save(state, config, {
  force = false, subscriptionError = state.subscriptionError, invalidateRefresh = false,
} = {}) {
  const sourceGeneration = (state.sourceGeneration ?? 0) + Number(invalidateRefresh);
  const pending = { config, sourceGeneration, subscriptionError };
  const expected = chromeConfig(config);
  const old = chromeConfig(state.config);
  const changesProxy = force || JSON.stringify(old) !== JSON.stringify(expected);
  if (changesProxy) {
    const actual = await readProxy();
    const previous = actual.levelOfControl === OWN ? actual.value : null;
    await write({ ...state, pending });
    try {
      await program(expected);
      if (!isApplied(await readProxy(), expected)) throw localizedError('chromeUnconfirmed');
      await chrome.storage.session.remove('proxyProblem');
    } catch (error) {
      try {
        await restore(previous, await readProxy());
      } finally {
        await write(state);
      }
      throw error;
    }
  }
  const next = { ...state, ...pending, revision: state.revision + 1 };
  await write(next);
  await synchronizeAlarm(next.config);
  return next;
}

async function synchronizeAlarm(config) {
  const existing = await chrome.alarms.get(ALARM);
  if (config.subscription.automatic && !existing) await chrome.alarms.create(ALARM, { periodInMinutes: 1440 });
  if (!config.subscription.automatic && existing) await chrome.alarms.clear(ALARM);
}

async function status(state) {
  const effective = await readProxy();
  const expected = chromeConfig(state.config);
  const { proxyProblem } = await chrome.storage.session.get('proxyProblem');
  return {
    ...state,
    effective: { mode: effective.value.mode, control: effective.levelOfControl },
    applied: isApplied(effective, expected),
    proxyProblem: effective.levelOfControl === OWN ? proxyProblem : undefined,
  };
}

async function loadBrandGlyph() {
  if (brandGlyph) return brandGlyph;

  const response = await fetch(chrome.runtime.getURL('assets/icons/icon128.png'));
  const logo = await createImageBitmap(await response.blob());
  const canvas = new OffscreenCanvas(logo.width, logo.height);
  const context = canvas.getContext('2d');
  context.drawImage(logo, 0, 0);
  logo.close();

  // Recover the white letter's coverage from the original blue-and-white artwork.
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const backgroundRed = pixels.data[(Math.floor(canvas.height / 2) * canvas.width + Math.floor(canvas.width / 4)) * 4];
  for (let index = 0; index < pixels.data.length; index += 4) {
    const coverage = Math.max(0, (pixels.data[index] - backgroundRed) / (255 - backgroundRed));
    pixels.data[index + 3] *= coverage;
    pixels.data[index] = 255;
    pixels.data[index + 1] = 255;
    pixels.data[index + 2] = 255;
  }
  context.putImageData(pixels, 0, 0);
  brandGlyph = canvas;
  return brandGlyph;
}

function drawActionIcon(size, glyph, color) {
  const canvas = new OffscreenCanvas(size, size);
  const context = canvas.getContext('2d');
  context.scale(size / 16, size / 16);
  context.fillStyle = color;
  context.beginPath();
  context.arc(8, 8, 7.8, 0, 2 * Math.PI);
  context.fill();
  context.imageSmoothingQuality = 'high';
  context.drawImage(glyph, 0, 0, 16, 16);
  return context.getImageData(0, 0, size, size);
}

async function updateAction(state) {
  const current = await status(state);
  const { config } = state;
  const conflict = !current.applied || Boolean(current.proxyProblem);
  const color = conflict ? errorColor : modeColor(config, config.mode);
  let title = t('proxyTitle') + ' · ' + targetName(config, config.mode);
  if (current.proxyProblem) title += ' · ' + current.proxyProblem.name;
  else if (conflict) title += ' · ' + t('notActive');

  const glyph = await loadBrandGlyph();
  await chrome.action.setBadgeText({ text: '' });
  const imageData = Object.fromEntries(
    ACTION_ICON_SIZES.map(size => [size, drawActionIcon(size, glyph, color)]),
  );
  await chrome.action.setIcon({ imageData });
  await chrome.action.setTitle({ title });
}

async function fetchOptions(url) {
  if (!(await chrome.permissions.contains({ origins: [originPattern(url)] }))) {
    throw localizedError('siteAccessRequired');
  }
  return {
    credentials: 'omit', redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(15000),
  };
}

async function readFeed(url) {
  const response = await fetch(url, await fetchOptions(url));
  if (!response.ok) throw localizedError('feedHttp', response.status);
  if (!response.body || Number(response.headers.get('content-length')) > MAX_FEED_BYTES) {
    throw localizedError('feedEmptyOrLarge');
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let text = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_FEED_BYTES) throw localizedError('feedTooLarge');
      text += decoder.decode(value, { stream: true });
    }
    return parseSubscription(text + decoder.decode());
  } finally {
    await reader.cancel().catch(() => {});
  }
}

async function refreshSubscription() {
  if (refreshTask) return refreshTask;
  refreshTask = (async () => {
    const source = await serialize(initialize);
    const address = source.config.subscription.url;
    if (!address) throw localizedError('feedUrlRequired');
    const sameSource = state => state.config.subscription.url === address
      && state.sourceGeneration === source.sourceGeneration;
    try {
      const feed = await readFeed(httpsUrl(address));
      return await serialize(async () => {
        const state = await initialize();
        if (!sameSource(state)) throw localizedError('feedSourceChanged');
        const config = {
          ...state.config,
          subscription: { ...state.config.subscription, ...feed, updatedAt: Date.now() },
        };
        const next = await save(state, config, { subscriptionError: '' });
        await updateAction(next);
        return status(next);
      });
    } catch (error) {
      await serialize(async () => {
        const state = await initialize();
        if (sameSource(state)) await write({ ...state, subscriptionError: errorMessage(error) });
      });
      throw error;
    }
  })();
  try {
    return await refreshTask;
  } finally {
    refreshTask = undefined;
  }
}

async function testConnection(value) {
  const url = httpsUrl(value);
  const start = await serialize(async () => status(await initialize()));
  const route = preview(start.config, url.hostname);
  if (!start.applied || !route.target || route.target === 'direct') {
    throw localizedError('testProxyRequired');
  }
  const options = await fetchOptions(url);
  const response = await fetch(url, { ...options, method: 'HEAD' });
  const finish = await serialize(async () => status(await initialize()));
  if (!finish.applied || finish.revision !== start.revision) throw localizedError('testProxyChanged');
  return { status: response.status, target: start.config.nodes.find(node => node.id === route.target).name };
}

async function handle(message) {
  if (message.type === 'refresh') return refreshSubscription();
  if (message.type === 'test') return testConnection(message.url);
  return serialize(async () => {
    const state = await initialize();
    if (message.type === 'get') return status(state);
    if (message.type === 'cleanLegacyDomains') return cleanLegacyDomains(state);
    let candidate = structuredClone(state.config);
    let subscriptionError = state.subscriptionError;
    if (message.type === 'switch') {
      candidate.mode = message.mode;
    } else if (message.type === 'quickRule') {
      candidate.rules.unshift({ ...parseDomainPattern(message.pattern), target: message.target });
    } else if (message.type === 'save' || message.type === 'import') {
      if (message.revision !== state.revision) throw localizedError('reloadBeforeSaving');
      candidate = message.config;
      if (message.type === 'save') {
        const oldFeed = state.config.subscription;
        const matchesUrl = oldFeed.url === candidate.subscription.url;
        // Keep the last valid cache while replacing an existing source.
        candidate.subscription = candidate.subscription.url ? {
          ...oldFeed, ...candidate.subscription,
          rules: oldFeed.rules, ignored: oldFeed.ignored,
          updatedAt: matchesUrl ? oldFeed.updatedAt : null,
        } : { url: '', target: 'direct', automatic: false, rules: [] };
        if (!matchesUrl) subscriptionError = '';
      } else {
        subscriptionError = '';
      }
    } else if (message.type === 'clearFeed') {
      candidate.subscription = { ...candidate.subscription, rules: [], updatedAt: null, ignored: 0 };
      subscriptionError = '';
    } else {
      throw localizedError('unknownOperation');
    }
    const legacyUrl = message.type === 'import' ? '' : state.config.subscription.url;
    const config = validateConfig(candidate, { legacyUrl });
    const invalidateRefresh = ['import', 'clearFeed'].includes(message.type)
      || config.subscription.url !== state.config.subscription.url;
    const next = await save(state, config, { force: message.type === 'switch', subscriptionError, invalidateRefresh });
    await updateAction(next);
    return status(next);
  });
}

function report(error) {
  console.error(t('proxyTitle') + ':', error);
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (!sender.url?.startsWith(chrome.runtime.getURL('')) || !message?.type) return false;
  handle(message).then(value => respond({ value }), error => respond({ error: errorMessage(error) }));
  return true;
});

function wake() {
  serialize(async () => {
    const state = await initialize();
    await synchronizeAlarm(state.config);
    await updateAction(state);
  }).catch(report);
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[LANGUAGE_KEY]) wake();
});
chrome.runtime.onInstalled.addListener(wake);
chrome.runtime.onStartup.addListener(wake);
chrome.proxy.settings.onChange.addListener(wake);
chrome.proxy.onProxyError.addListener(details => {
  serialize(async () => {
    if ((await readProxy()).levelOfControl !== OWN) return;
    await chrome.storage.session.set({
      proxyProblem: { name: details.error, fatal: details.fatal, time: Date.now() },
    });
    await updateAction(await initialize());
  }).catch(report);
});
chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === ALARM) refreshSubscription().catch(report);
});
wake();
