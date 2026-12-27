import { t } from './i18n.mjs';

export const presetModes = {
  auto: {
    name: 'autoSwitch',
    color: '#2474e5',
    description: 'autoDescription',
  },
  direct: {
    name: 'direct',
    color: '#526478',
    description: 'directDescription',
  },
  system: {
    name: 'systemProxy',
    color: '#8151c7',
    description: 'systemDescription',
  },
  released: {
    name: 'released',
    color: '#888888',
    description: 'releasedDescription',
  },
};

export const errorColor = '#d43b50';

const nodeColors = [
  '#168764', '#d27716', '#bd4487', '#00868d',
  '#8f573a', '#5460bc', '#9c7900', '#4a822c',
];

function hexColor(color, fallback) {
  return typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)
    ? color.toLowerCase()
    : fallback;
}

export function nodeColor(color, index = 0) {
  return hexColor(color, nodeColors[index % nodeColors.length]);
}

export function normalizeModeColors(colors) {
  return Object.fromEntries(
    Object.entries(presetModes).map(([mode, preset]) => [mode, hexColor(colors?.[mode], preset.color)]),
  );
}

export function nextNodeColor(nodes) {
  const used = new Set(nodes.map((node, index) => nodeColor(node.color, index)));
  return nodeColors.find(color => !used.has(color)) ?? nodeColor(null, nodes.length);
}

export function modeColor(config, mode) {
  const index = config.nodes.findIndex(node => node.id === mode);
  if (index >= 0) return nodeColor(config.nodes[index].color, index);
  const fallback = presetModes[mode]?.color ?? presetModes.released.color;
  return hexColor(config.modeColors?.[mode], fallback);
}

export function targetName(config, target) {
  const preset = presetModes[target];
  return preset ? t(preset.name) : config.nodes.find(node => node.id === target)?.name ?? t('unknownNode');
}
