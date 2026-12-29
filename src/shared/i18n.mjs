export const LANGUAGE_KEY = 'uiLanguage';

const messages = {
  language: ['界面语言', 'Interface language'],
  followChrome: ['跟随 Chrome', 'Follow Chrome'],
  settings: ['设置', 'Settings'],
  settingsTitle: ['代理设置', 'Proxy settings'],
  settingsPageTitle: ['SOCKS5 代理设置', 'SOCKS5 proxy settings'],
  proxyTitle: ['SOCKS5 代理', 'SOCKS5 Proxy'],
  loadingSettings: ['正在读取配置…', 'Loading settings…'],
  loading: ['正在读取…', 'Loading…'],
  reload: ['重新加载配置', 'Reload settings'],
  apply: ['应用更改', 'Apply changes'],
  migration: ['旧版迁移', 'Migration'],
  cleanLegacyDomains: ['清理旧域名条目', 'Clean up legacy domain entries'],
  confirmCleanLegacyDomains: ['删除本地和同步存储中无法通过新版校验的旧域名条目，并清除域名跳过提示？请先补录仍需使用的规则。', 'Delete legacy domain entries that fail the current validation from local and sync storage, and clear skipped-domain notices? Re-add any rules you still need first.'],
  legacyDomainsCleaned: ['已清理旧域名条目和跳过提示', 'Cleaned up legacy domain entries and skipped-domain notices'],
  presets: ['预置情景', 'Built-in profiles'],
  presetColors: ['预置情景与图标颜色', 'Built-in profiles and icon colors'],
  profiles: ['情景模式', 'Profiles'],
  proxy: ['代理', 'Proxy'],
  proxyNodes: ['SOCKS5 节点', 'SOCKS5 servers'],
  savedNodes: ['已保存的 SOCKS5 节点', 'Saved SOCKS5 servers'],
  newNode: ['新增代理节点', 'New proxy server'],
  editNode: ['编辑代理节点', 'Edit proxy server'],
  nodeName: ['名称', 'Name'],
  nodeAddress: ['地址', 'Host'],
  nodePort: ['端口', 'Port'],
  iconColor: ['图标颜色', 'Icon color'],
  iconColorFor: ['{1}图标颜色', 'Icon color for {1}'],
  localNode: ['本地代理', 'Local proxy'],
  addNode: ['添加节点', 'Add server'],
  updateNode: ['更新节点', 'Update server'],
  cancelEdit: ['取消编辑', 'Cancel edit'],
  edit: ['编辑', 'Edit'],
  delete: ['删除', 'Delete'],
  editNamedNode: ['编辑节点 {1}', 'Edit server {1}'],
  deleteNamedNode: ['删除节点 {1}', 'Delete server {1}'],
  bypassList: ['代理绕过列表', 'Proxy bypass list'],
  bypassHint: [
    '固定代理和自动切换都会优先直连这里的地址。每行一项，支持 example.com、*.example.com、192.168.0.0/16、fc00::/7 和 <local>（无点号的主机名）。',
    'Fixed proxies and Auto Switch connect directly to these addresses first. Enter one per line, such as example.com, *.example.com, 192.168.0.0/16, fc00::/7, or <local> (hostnames without dots).',
  ],
  bypassAddresses: ['绕过地址', 'Bypass addresses'],
  bypassNote: ['网段按网址中的 IP 匹配。Chrome 自带的 localhost 等本地绕过规则仍然生效。', 'IP ranges match IP addresses written in URLs. Chrome’s built-in bypass rules for localhost and other local addresses still apply.'],
  restoreBypass: ['恢复默认列表', 'Restore default list'],
  autoSwitch: ['自动切换', 'Auto Switch'],
  direct: ['直连', 'Direct'],
  systemProxy: ['系统代理', 'System Proxy'],
  released: ['停止接管', 'Stop Managing'],
  autoDescription: ['根据手动规则和订阅规则决定线路。没有命中时使用默认动作。', 'Choose a route using manual and subscription rules. Use the default action when no rule matches.'],
  directDescription: ['让 Chrome 直接连接网站，绕过浏览器代理。', 'Connect directly to websites, bypassing the browser proxy.'],
  systemDescription: ['让 Chrome 使用操作系统的代理设置。', 'Use the operating system’s proxy settings.'],
  releasedDescription: ['撤销本扩展设置的代理。Chrome 可能继续使用系统代理、其他扩展或管理策略提供的配置。', 'Clear this extension’s proxy settings. Chrome may still use settings from the system, another extension, or a managed policy.'],
  unknownNode: ['未知节点', 'Unknown proxy server'],
  ruleOrderHint: ['手动规则按从上到下的顺序选用首条命中，再查订阅。订阅例外使用默认动作。', 'Manual rules are checked from top to bottom before subscription rules. Subscription exceptions use the default action.'],
  rulePatternHint: ['abc.com 仅匹配填写的域名，*.abc.com 匹配该域名及其子域。', 'abc.com matches the exact domain. *.abc.com matches the domain and its subdomains.'],
  domain: ['域名', 'Domain'],
  route: ['线路', 'Route'],
  enabled: ['启用', 'Enabled'],
  ruleOrder: ['规则顺序', 'Rule order'],
  manualRules: ['手动规则', 'Manual rules'],
  addRule: ['添加规则', 'Add rule'],
  previous: ['上一页', 'Previous'],
  next: ['下一页', 'Next'],
  defaultAction: ['默认动作', 'Default action'],
  moveUp: ['上移', 'Up'],
  moveDown: ['下移', 'Down'],
  ruleDomain: ['第 {1} 条规则的域名', 'Domain for rule {1}'],
  ruleRoute: ['第 {1} 条规则的线路', 'Route for rule {1}'],
  ruleEnabled: ['启用第 {1} 条规则', 'Enable rule {1}'],
  ruleUp: ['上移第 {1} 条规则', 'Move rule {1} up'],
  ruleDown: ['下移第 {1} 条规则', 'Move rule {1} down'],
  ruleDelete: ['删除第 {1} 条规则', 'Delete rule {1}'],
  ruleError: ['第 {1} 条规则：{2}', 'Rule {1}: {2}'],
  domainExample: ['example.com 或 *.example.com', 'example.com or *.example.com'],
  shortDomainExample: ['abc.com 或 *.abc.com', 'abc.com or *.abc.com'],
  autoProxy: ['AutoProxy 订阅', 'AutoProxy subscription'],
  httpsAddress: ['HTTPS 地址', 'HTTPS URL'],
  recommended: ['填入推荐订阅地址', 'Use recommended URL'],
  feedTarget: ['命中后使用', 'Route for matching rules'],
  automatic: ['每 24 小时更新一次', 'Refresh every 24 hours'],
  refresh: ['保存并刷新订阅', 'Save and refresh'],
  clearCache: ['清空缓存规则', 'Clear cached rules'],
  viewCache: ['查看缓存规则', 'View cached rules'],
  searchDomain: ['搜索域名', 'Search domains'],
  searchExample: ['输入域名或关键词', 'Enter a domain or keyword'],
  exceptionsOnly: ['仅显示例外', 'Show exceptions only'],
  cachedRules: ['缓存的订阅规则', 'Cached subscription rules'],
  feedRange: ['第 {1}–{2} 条，共 {3} 条', '{1}–{2} of {3} rules'],
  noCache: ['暂无缓存规则', 'No cached rules'],
  noRuleMatches: ['未找到匹配的规则', 'No matching rules'],
  noExceptions: ['暂无订阅例外', 'No subscription exceptions'],
  exceptionRow: ['例外（使用默认动作）', 'Exception (uses the default action)'],
  neverRefreshed: ['尚无此地址的成功刷新记录', 'This URL has not been refreshed successfully yet'],
  feedStatus: ['{1} 条缓存规则 · 忽略 {2} 条 · {3}', '{1} cached rules · {2} skipped · {3}'],
  feedFailed: ['上次刷新失败：{1}', 'Last refresh failed: {1}'],
  feedRefreshed: ['订阅已刷新', 'Subscription refreshed'],
  cacheCleared: ['订阅缓存已清空', 'Subscription cache cleared'],
  confirmClearCache: ['清空已下载的订阅规则？', 'Clear the downloaded subscription rules?'],
  saveOrDiscard: ['请先应用或取消未保存的更改', 'Apply or discard unsaved changes first'],
  previewAndTest: ['规则预览与连通测试', 'Rule preview and connection test'],
  autoPreview: ['自动切换规则预览', 'Auto Switch preview'],
  preview: ['预览规则', 'Preview route'],
  testUrl: ['连通测试地址', 'Connection test URL'],
  headRequest: ['发送 HEAD 请求', 'Send HEAD request'],
  testing: ['正在测试…', 'Testing…'],
  testResult: ['预期线路为 {1}，收到 HTTP {2}。此测试未检查出口 IP。', 'Expected route: {1}. Received HTTP {2}. This test does not verify the public IP address.'],
  backup: ['配置备份', 'Configuration backup'],
  export: ['导出已保存配置', 'Export saved settings'],
  import: ['导入 JSON', 'Import JSON'],
  backupTooLarge: ['备份文件大小超过 8 MB', 'The backup file exceeds 8 MB'],
  confirmImport: ['导入将替换现有配置，并尝试应用备份中的代理情景。继续？', 'Importing replaces your current settings and applies the saved proxy profile. Continue?'],
  importCanceled: ['已取消导入', 'Import canceled'],
  imported: ['配置已导入', 'Settings imported'],
  pendingChanges: ['有待应用的更改', 'Changes are ready to apply'],
  nodesInUse: ['该节点仍被情景或规则使用，请先修改引用', 'Change the profiles or rules that use this server before deleting it'],
  processing: ['处理中…', 'Working…'],
  applied: ['更改已应用', 'Changes applied'],
  confirmReload: ['丢弃未应用的更改并重新加载？', 'Discard unapplied changes and reload?'],
  reloaded: ['已重新加载', 'Settings reloaded'],
  nodeLimit: ['最多保存 100 个节点', 'You can save up to 100 proxy servers'],
  enterNodeName: ['请输入节点名称', 'Enter a name for the proxy server'],
  manualRuleLimit: ['手动规则数量超过上限', 'The manual rule limit has been reached'],
  changedElsewhere: ['配置已在其他页面更新，请重新加载', 'Settings changed in another page. Reload to continue.'],
  addSiteRule: ['添加站点规则', 'Add site rule'],
  quickDomainHint: ['*. 开头匹配该域名及其子域', 'Use *. to match the domain and its subdomains'],
  addRuleTop: ['添加到手动规则顶部', 'Add to top of manual rules'],
  routeManaged: ['由 Chrome 管理', 'Managed by Chrome'],
  noTabDomain: ['当前标签页没有可匹配的域名', 'No matching domain for this tab'],
  ruleAdded: ['规则已添加', 'Rule added'],
  noBackgroundResponse: ['代理后台暂未响应，请重试', 'The proxy service is not responding. Try again.'],
  browserBypass: ['Chrome 的本地地址绕过规则', 'Chrome’s local address bypass'],
  currentProfile: ['当前情景', 'Current profile'],
  manualRule: ['手动规则第 {1} 条', 'Manual rule {1}'],
  subscriptionRule: ['订阅规则第 {1} 条', 'Subscription rule {1}'],
  subscriptionException: ['订阅例外，使用默认动作', 'Subscription exception uses the default action'],
  chromeChooses: ['由 Chrome 决定线路', 'Chrome selects the route'],
  controlledByExtension: ['代理设置由其他扩展控制', 'Another extension controls the proxy settings'],
  controlledByPolicy: ['Chrome 管理策略限制了代理设置', 'A Chrome policy controls the proxy settings'],
  profileNotApplied: ['选定配置尚未生效，请重新应用', 'The selected profile is not active. Apply it again.'],
  releasedStatus: ['已停止接管 Chrome 代理', 'Chrome manages its proxy settings'],
  appliedStatus: ['Chrome 已应用配置', 'Chrome applied the proxy settings'],
  permissionDenied: ['未授予该站点的访问权限', 'Access to this site was not granted'],
  invalidHost: ['请输入有效的主机名或 IP 地址', 'Enter a valid hostname or IP address'],
  enterDomain: ['请输入域名', 'Enter a domain'],
  invalidDomain: ['请输入域名，例如 example.com 或 *.example.com', 'Enter a domain such as example.com or *.example.com'],
  bypassLimit: ['代理绕过列表最多支持 1000 条', 'The bypass list can contain up to 1,000 entries'],
  invalidBypass: ['代理绕过列表第 {1} 条无效，请输入域名、IP、CIDR 网段或 <local>', 'Bypass entry {1} is invalid. Enter a domain, an IP address, a CIDR range, or <local>'],
  invalidHttpsUrl: ['请输入不含账号、密码或片段的 HTTPS 地址', 'Enter an HTTPS URL without a username, password, or fragment'],
  invalidName: ['名称应为 1 至 80 个字符', 'The name must be 1–80 characters'],
  invalidConfig: ['配置格式或版本无效', 'Invalid settings format or version'],
  tooManyNodesOrRules: ['节点或规则数量超过上限', 'The proxy server or rule limit has been reached'],
  invalidNodeId: ['节点标识无效或重复', 'Invalid or duplicate proxy server ID'],
  invalidPort: ['端口应为 1 至 65535 的整数', 'The port must be an integer from 1 to 65535'],
  missingNode: ['规则引用了不存在的代理节点', 'A rule references a proxy server that does not exist'],
  feedRuleLimit: ['订阅规则数量超过上限', 'The subscription rule limit has been reached'],
  feedHtml: ['订阅返回了网页，无法读取规则', 'The subscription returned a web page instead of rules'],
  feedNoDomains: ['订阅中没有可用的域名规则', 'The subscription contains no usable domain rules'],
  legacyNode: ['旧版 SOCKS5', 'Legacy SOCKS5'],
  legacyInvalidNode: ['旧代理地址或端口无效', 'The old proxy address or port is invalid'],
  legacySkippedDomain: ['未迁移的域名 {1}', 'Domain skipped during migration: {1}'],
  legacyRulesKept: ['旧代理节点无效，相关代理规则保留在旧版存储中', 'The old proxy server is invalid. Its rules remain in the old storage.'],
  legacyFeedHttps: ['旧订阅地址需要替换为 HTTPS 才能刷新', 'Change the old subscription URL to HTTPS before refreshing'],
  proxyControlled: ['Chrome 代理设置由其他扩展或管理策略控制', 'Another extension or Chrome policy controls the proxy settings'],
  bypassPending: ['默认绕过列表尚未应用，可从工具栏重新应用。{1}', 'The default bypass list was not applied. Apply it again from the toolbar. {1}'],
  chromeMigrationUnconfirmed: ['Chrome 未确认迁移后的代理配置', 'Chrome did not confirm the migrated proxy settings'],
  migrationFailed: ['迁移配置未生效，可从工具栏重新应用。{1}', 'The migrated settings were not applied. Apply them again from the toolbar. {1}'],
  chromeUnconfirmed: ['Chrome 未确认新的代理配置', 'Chrome did not confirm the new proxy settings'],
  notActive: ['配置未生效', 'Profile not active'],
  siteAccessRequired: ['尚未授予该站点的访问权限', 'Grant access to this site first'],
  feedHttp: ['订阅服务器返回 HTTP {1}', 'The subscription server returned HTTP {1}'],
  feedEmptyOrLarge: ['订阅为空或大小超过 2 MB', 'The subscription is empty or exceeds 2 MB'],
  feedTooLarge: ['订阅大小超过 2 MB', 'The subscription exceeds 2 MB'],
  feedUrlRequired: ['请先保存订阅地址', 'Save the subscription URL first'],
  feedSourceChanged: ['订阅设置已变更，请重新刷新', 'The subscription settings changed. Refresh again.'],
  testProxyRequired: ['请先启用代理，并填写按当前规则会走代理的 HTTPS 测试地址', 'Enable a proxy and enter an HTTPS test URL that your current rules send through it'],
  testProxyChanged: ['测试期间代理有变更，请重试', 'Proxy settings changed during the test. Try again.'],
  reloadBeforeSaving: ['配置已在其他页面更新，请重新加载后再保存', 'Settings changed in another page. Reload before saving.'],
  unknownOperation: ['未知操作', 'Unknown operation'],
};

export function resolveLanguage(preference, browserLanguage = globalThis.chrome?.i18n?.getUILanguage() ?? 'en') {
  if (preference === 'en' || preference === 'zh-CN') return preference;
  return /^zh(?:[-_]|$)/i.test(browserLanguage) ? 'zh-CN' : 'en';
}

let language = resolveLanguage();

export function useLanguage(preference) {
  language = resolveLanguage(preference);
  return language;
}

export function t(key, ...args) {
  const template = messages[key]?.[language === 'zh-CN' ? 0 : 1] ?? key;
  return template.replace(/\{(\d+)\}/g, (_, index) => String(args[Number(index) - 1] ?? ''));
}

export function messageRef(key, ...args) {
  return { key, args };
}

export function formatMessage(value) {
  if (!value || typeof value !== 'object') return value ?? '';
  return t(value.key, ...value.args.map(formatMessage));
}

export function localizedError(key, ...args) {
  const message = messageRef(key, ...args);
  const error = new Error(formatMessage(message));
  error.translation = message;
  return error;
}

export function errorMessage(error) {
  return error.translation ?? error.message;
}

export function translatePage() {
  document.documentElement.lang = language;
  for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = t(node.dataset.i18n);
  for (const node of document.querySelectorAll('[data-i18n-placeholder]')) node.placeholder = t(node.dataset.i18nPlaceholder);
  for (const node of document.querySelectorAll('[data-i18n-label]')) node.setAttribute('aria-label', t(node.dataset.i18nLabel));
  for (const node of document.querySelectorAll('[data-i18n-title]')) node.title = t(node.dataset.i18nTitle);
}
