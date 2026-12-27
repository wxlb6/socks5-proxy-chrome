import { localizedError, messageRef, t } from './i18n.mjs';
import { nodeColor, normalizeModeColors, presetModes } from './appearance.mjs';

export const MAX_RULES = 30000;
export const MAX_FEED_BYTES = 2 * 1024 * 1024;
export const DEFAULT_BYPASS_LIST = Object.freeze([
  '<local>', '*.localhost', '*.local', '127.0.0.0/8', '[::1]',
  '10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16',
  '169.254.0.0/16', 'fc00::/7', 'fe80::/10',
]);

export function newConfig() {
  return {
    version: 1,
    mode: 'released',
    modeColors: normalizeModeColors(),
    nodes: [],
    rules: [],
    bypassList: [...DEFAULT_BYPASS_LIST],
    defaultTarget: 'direct',
    subscription: { url: '', target: 'direct', automatic: false, rules: [], updatedAt: null, ignored: 0 },
  };
}

export function normalizeHost(value, allowIPv6 = true) {
  const host = String(value ?? '').trim().toLowerCase().replace(/\.$/, '');
  if (allowIPv6 && /^(?:\[[0-9a-f:.]+\]|[0-9a-f:.]*:[0-9a-f:.]+)$/.test(host)) {
    const url = new URL('http://' + (host.startsWith('[') ? host : '[' + host + ']'));
    return url.hostname;
  }
  if (!host || /[\s/:?#@\\*%\[\]]/.test(host)) throw localizedError('invalidHost');
  const ascii = new URL('http://' + host).hostname;
  if (ascii.length > 253 || !ascii.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) {
    throw localizedError('invalidHost');
  }
  return ascii;
}

export function parseDomainPattern(value) {
  const pattern = String(value ?? '').trim();
  if (!pattern) throw localizedError('enterDomain');
  const suffix = pattern.startsWith('*.');
  try {
    return { host: normalizeHost(suffix ? pattern.slice(2) : pattern), match: suffix ? 'suffix' : 'exact' };
  } catch {
    throw localizedError('invalidDomain');
  }
}

export function formatDomainPattern({ host, match }) {
  return match === 'suffix' ? '*.' + host : host;
}

// Shared with the PAC script. The caller supplies a host, so no DNS lookup is needed.
function ipBytes(host) {
  host = host.replace(/^\[|\]$/g, '');
  if (host.indexOf(':') === -1) {
    if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(host)) return null;
    var octets = host.split('.').map(Number);
    return octets.every(function (part) { return part <= 255; }) ? octets : null;
  }

  if (host.indexOf('.') !== -1) {
    var lastColon = host.lastIndexOf(':');
    var ipv4 = ipBytes(host.slice(lastColon + 1));
    if (!ipv4) return null;
    host = host.slice(0, lastColon + 1) + (ipv4[0] * 256 + ipv4[1]).toString(16)
      + ':' + (ipv4[2] * 256 + ipv4[3]).toString(16);
  }
  var halves = host.split('::');
  var words = halves[0] ? halves[0].split(':') : [];
  if (halves.length === 2) {
    var tail = halves[1] ? halves[1].split(':') : [];
    if (words.length + tail.length >= 8) return null;
    while (words.length + tail.length < 8) words.push('0');
    words = words.concat(tail);
  }
  if (halves.length > 2 || words.length !== 8) return null;
  var bytes = [];
  for (var i = 0; i < words.length; i++) {
    if (!/^[0-9a-f]{1,4}$/i.test(words[i])) return null;
    var word = parseInt(words[i], 16);
    bytes.push(word >> 8, word & 255);
  }
  return bytes;
}

export function normalizeBypassList(input) {
  if (!Array.isArray(input) || input.length > 1000) throw localizedError('bypassLimit');
  const normalized = input.map((entry, index) => {
    try {
      if (typeof entry !== 'string' || entry.length > 300) throw new Error();
      const pattern = entry.trim().toLowerCase();
      if (pattern === '<local>') return pattern;
      const cidr = /^(.+)\/(\d{1,3})$/.exec(pattern);
      if (cidr) {
        if (!ipBytes(cidr[1])) throw new Error();
        const host = normalizeHost(cidr[1]);
        const prefix = Number(cidr[2]);
        const ipv6 = host.startsWith('[');
        if (prefix > (ipv6 ? 128 : 32)) throw new Error();
        return (ipv6 ? host.slice(1, -1) : host) + '/' + prefix;
      }
      const { host, match } = parseDomainPattern(pattern.startsWith('.') ? '*' + pattern : pattern);
      if (match === 'suffix' && ipBytes(host)) throw new Error();
      return formatDomainPattern({ host, match });
    } catch {
      throw localizedError('invalidBypass', index + 1);
    }
  });
  return [...new Set(normalized)];
}

function buildBypassPlan(entries) {
  const networks = [];
  const domains = [];
  let local = false;
  for (const entry of entries) {
    if (entry === '<local>') {
      local = true;
    } else if (entry.includes('/')) {
      const [address, prefix] = entry.split('/');
      networks.push([ipBytes(address), Number(prefix)]);
    } else {
      const { host, match } = parseDomainPattern(entry);
      domains.push([host, match === 'suffix']);
    }
  }
  return { local, domains, networks };
}

function matchesBypass(host, plan) {
  var original = host.toLowerCase();
  host = original.replace(/\.$/, '');
  for (var i = 0; i < plan.domains.length; i++) {
    var domain = plan.domains[i][0];
    if (host === domain || (plan.domains[i][1] && host.endsWith('.' + domain))
        || (domain.charAt(0) === '[' && host === domain.slice(1, -1))) return true;
  }
  var address = ipBytes(host);
  if (!address) return plan.local && original.indexOf('.') === -1;

  for (var j = 0; j < plan.networks.length; j++) {
    var network = plan.networks[j][0];
    if (network.length !== address.length) continue;
    var remaining = plan.networks[j][1];
    var byte = 0;
    while (remaining > 0) {
      var bits = Math.min(8, remaining);
      if ((network[byte] ^ address[byte]) >> (8 - bits)) break;
      remaining -= bits;
      byte++;
    }
    if (remaining === 0) return true;
  }
  return false;
}

export function httpsUrl(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.hash) {
    throw localizedError('invalidHttpsUrl');
  }
  return url;
}

export function originPattern(url) {
  return url.protocol + '//' + url.hostname + '/*';
}

function label(value) {
  const name = String(value ?? '').trim();
  if (!name || name.length > 80) throw localizedError('invalidName');
  return name;
}

export function validateConfig(input, { legacyUrl = '' } = {}) {
  if (input?.version !== 1 || !Array.isArray(input.nodes) || !Array.isArray(input.rules)) {
    throw localizedError('invalidConfig');
  }
  if (input.nodes.length > 100 || input.rules.length > MAX_RULES) throw localizedError('tooManyNodesOrRules');
  const targets = new Set(['direct']);
  const nodes = input.nodes.map((node, index) => {
    if (!/^node-[a-z0-9-]{1,70}$/.test(node.id) || targets.has(node.id)) throw localizedError('invalidNodeId');
    targets.add(node.id);
    const port = Number(node.port);
    if (!/^\d+$/.test(String(node.port)) || !Number.isInteger(port) || port < 1 || port > 65535) {
      throw localizedError('invalidPort');
    }
    return { id: node.id, name: label(node.name), host: normalizeHost(node.host), port, color: nodeColor(node.color, index) };
  });
  function target(value) {
    if (!targets.has(value)) throw localizedError('missingNode');
    return value;
  }
  const rules = input.rules.map(rule => ({
    host: normalizeHost(rule.host),
    match: rule.match === 'exact' ? 'exact' : 'suffix',
    target: target(rule.target),
    enabled: rule.enabled !== false,
  }));
  const source = input.subscription ?? {};
  const url = String(source.url ?? '').trim();
  if (url && url !== legacyUrl) httpsUrl(url);
  const feedRules = source.rules ?? [];
  if (!Array.isArray(feedRules) || feedRules.length > MAX_RULES) throw localizedError('feedRuleLimit');
  if (typeof input.mode !== 'string' || !Object.hasOwn(presetModes, input.mode)) target(input.mode);
  return {
    version: 1,
    mode: input.mode,
    modeColors: normalizeModeColors(input.modeColors),
    nodes,
    rules,
    bypassList: normalizeBypassList(Object.hasOwn(input, 'bypassList') ? input.bypassList : DEFAULT_BYPASS_LIST),
    defaultTarget: target(input.defaultTarget),
    subscription: {
      url,
      target: target(source.target ?? 'direct'),
      automatic: Boolean(url && source.automatic),
      rules: feedRules.map(rule => ({
        host: normalizeHost(rule.host),
        match: rule.match === 'exact' ? 'exact' : 'suffix',
        exception: rule.exception === true,
      })),
      updatedAt: Number.isFinite(source.updatedAt) ? source.updatedAt : null,
      ignored: Number.isSafeInteger(source.ignored) && source.ignored >= 0 ? source.ignored : 0,
    },
  };
}

// Keep this function self-contained so the preview and PAC use the same evaluator.
function evaluate(host, plan) {
  host = host.toLowerCase().replace(/\.$/, '');
  function first(index) {
    var best;
    var key = host;
    var position;
    for (;;) {
      position = index.suffix[key];
      if (typeof position === 'number' && (best === undefined || position < best)) best = position;
      position = key.indexOf('.');
      if (position < 0) break;
      key = key.slice(position + 1);
    }
    position = index.exact[host];
    if (typeof position === 'number' && (best === undefined || position < best)) best = position;
    return best;
  }
  var manual = first(plan.manual);
  if (manual !== undefined) return { source: 'manual', index: manual, target: plan.targets[manual] };
  var exception = first(plan.exceptions);
  if (exception !== undefined) return { source: 'exception', index: exception, target: plan.defaultTarget };
  var feed = first(plan.feed);
  if (feed !== undefined) return { source: 'subscription', index: feed, target: plan.subscriptionTarget };
  return { source: 'default', target: plan.defaultTarget };
}

function buildPlan(config) {
  function index(rules, include) {
    const result = { exact: Object.create(null), suffix: Object.create(null) };
    rules.forEach((rule, position) => {
      if (!include(rule)) return;
      const entries = result[rule.match];
      if (entries[rule.host] === undefined) entries[rule.host] = position;
    });
    return result;
  }
  return {
    manual: index(config.rules, rule => rule.enabled),
    targets: config.rules.map(rule => rule.target),
    exceptions: index(config.subscription.rules, rule => rule.exception),
    feed: index(config.subscription.rules, rule => !rule.exception),
    subscriptionTarget: config.subscription.target,
    defaultTarget: config.defaultTarget,
  };
}

function implicitBypass(host) {
  return host === 'localhost' || host.endsWith('.localhost') || /^(127\.\d+|169\.254)\.\d+\.\d+$/.test(host)
    || ['0.0.0.0', '[::]', '[::1]', '[::ffff:0:0]'].includes(host)
    || /^\[fe[89ab][0-9a-f]:/.test(host);
}

export function preview(config, value) {
  const text = value.trim();
  const originalHost = /^https?:\/\//i.test(text) ? new URL(text).hostname : text;
  const host = normalizeHost(originalHost);
  if (config.mode === 'system' || config.mode === 'released') return { host, source: config.mode, target: null };
  if (implicitBypass(host)) return { host, source: 'browser', target: 'direct' };
  const bypass = config.bypassList;
  if (config.mode !== 'direct' && bypass?.length
      && matchesBypass(originalHost.endsWith('.') ? host + '.' : host, buildBypassPlan(bypass))) {
    return { host, source: 'bypass', target: 'direct' };
  }
  if (config.mode !== 'auto') return { host, source: 'mode', target: config.mode };
  return { host, ...evaluate(host, buildPlan(config)) };
}

export function chromeConfig(config) {
  if (config.mode === 'released') return null;
  if (config.mode === 'direct' || config.mode === 'system') return { mode: config.mode };
  // An absent list is the previous schema. Keep the old Chrome value comparable during upgrade.
  const entries = config.bypassList ?? [];
  if (config.mode !== 'auto') {
    const node = config.nodes.find(item => item.id === config.mode);
    const rules = { fallbackProxy: { scheme: 'socks5', host: node.host, port: node.port } };
    if (entries.length) {
      rules.bypassList = [...new Set(entries.flatMap(entry => entry.startsWith('*.') ? [entry.slice(2), entry] : [entry]))];
    }
    return { mode: 'fixed_servers', rules };
  }
  const routes = Object.fromEntries(config.nodes.map(node => [node.id, 'SOCKS5 ' + node.host + ':' + node.port]));
  routes.direct = 'DIRECT';
  const bypassCode = entries.length ? [
    ipBytes.toString(),
    matchesBypass.toString(),
    'var bypass = ' + JSON.stringify(buildBypassPlan(entries)) + ';',
  ] : [];
  const bypassCheck = entries.length ? 'if (matchesBypass(host, bypass)) return "DIRECT"; ' : '';
  return {
    mode: 'pac_script',
    pacScript: {
      mandatory: true,
      data: [
        ...bypassCode,
        evaluate.toString(),
        'var plan = JSON.parse(' + JSON.stringify(JSON.stringify(buildPlan(config))) + ');',
        'var routes = ' + JSON.stringify(routes) + ';',
        'function FindProxyForURL(url, host) { ' + bypassCheck + 'return routes[evaluate(host, plan).target]; }',
      ].join('\n'),
    },
  };
}

export function parseSubscription(input) {
  let text = input.trim().replace(/^\uFEFF/, '');
  const compact = text.replace(/\s+/g, '');
  if (/^[a-z0-9+/=]+$/i.test(compact)) {
    text = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(compact), character => character.charCodeAt(0)));
  }
  if (/^\s*</.test(text)) throw localizedError('feedHtml');
  const rules = [];
  const seen = new Set();
  let ignored = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || /^[!#]/.test(line) || /^\[AutoProxy(?:[\s\]].*)?$/i.test(line)) continue;
    const match = /^(?<exception>@@)?(?:\|\|(?<suffix>[\p{L}\p{N}.-]+)\^?|(?<exact>[\p{L}\p{N}.-]+))$/u.exec(line);
    if (!match || !(match.groups.suffix ?? match.groups.exact).includes('.')) {
      ignored++;
      continue;
    }
    try {
      const host = normalizeHost(match.groups.suffix ?? match.groups.exact, false);
      const rule = { host, match: match.groups.suffix ? 'suffix' : 'exact', exception: Boolean(match.groups.exception) };
      const key = JSON.stringify(rule);
      if (!seen.has(key)) {
        seen.add(key);
        rules.push(rule);
      }
    } catch {
      ignored++;
    }
    if (rules.length > MAX_RULES) throw localizedError('feedRuleLimit');
  }
  if (!rules.length) throw localizedError('feedNoDomains');
  return { rules, ignored };
}

export function migrateConfig(local, sync) {
  const config = newConfig();
  const hasLegacy = ['proxyEnabled', 'proxyHost', 'proxyPort', 'autoproxyData', 'bypassDomains', 'forceProxyDomains', 'autoproxyUrl']
    .some(key => Object.hasOwn(local, key))
    || ['syncAutoProxyUrl', 'syncBypassDomains', 'syncForceProxyDomains'].some(key => Object.hasOwn(sync, key));
  if (!hasLegacy) return { config, hasLegacy };
  const issues = [];
  try {
    const port = Number(local.proxyPort);
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error();
    config.nodes.push({ id: 'node-legacy', name: t('legacyNode'), host: normalizeHost(local.proxyHost), port });
  } catch {
    if (local.proxyHost || local.proxyPort || local.proxyEnabled) issues.push(messageRef('legacyInvalidNode'));
  }
  const node = config.nodes[0]?.id;
  const addRules = (values, target, result) => {
    if (!Array.isArray(values)) return;
    for (const value of values) {
      try {
        if (result.length >= MAX_RULES) throw new Error();
        result.push({ host: normalizeHost(value), match: 'suffix', target, enabled: true });
      } catch {
        if (issues.length < 100) issues.push(messageRef('legacySkippedDomain', String(value).slice(0, 160)));
      }
    }
  };
  addRules(local.bypassDomains ?? sync.syncBypassDomains, 'direct', config.rules);
  if (node) {
    addRules(local.forceProxyDomains ?? sync.syncForceProxyDomains, node, config.rules);
    const cached = [];
    addRules(local.autoproxyData, node, cached);
    config.subscription.rules = cached.map(({ host, match }) => ({ host, match, exception: false }));
    config.subscription.target = node;
  } else if ((local.forceProxyDomains ?? sync.syncForceProxyDomains)?.length || local.autoproxyData?.length) {
    issues.push(messageRef('legacyRulesKept'));
  }
  const url = local.autoproxyUrl ?? sync.syncAutoProxyUrl;
  if (typeof url === 'string') {
    config.subscription.url = url.trim();
    if (config.subscription.url) {
      try { httpsUrl(config.subscription.url); }
      catch { issues.push(messageRef('legacyFeedHttps')); }
    }
  }
  config.mode = local.proxyEnabled ? node ? 'auto' : 'released' : 'direct';
  return { config, hasLegacy, issues };
}
