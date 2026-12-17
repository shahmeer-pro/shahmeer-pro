import * as simpleIcons from 'simple-icons';

const slugMap = new Map();
for (const entry of Object.values(simpleIcons)) {
  if (entry && typeof entry === 'object' && entry.slug && entry.path) {
    slugMap.set(entry.slug.toLowerCase(), entry);
  }
}

const ALIASES = {
  aws: 'amazonwebservices',
  nextjs: 'nextdotjs',
  'next.js': 'nextdotjs',
  nodejs: 'nodedotjs',
  'node.js': 'nodedotjs',
  'c++': 'cplusplus',
  tailwind: 'tailwindcss',
  'tailwind css': 'tailwindcss',
  email: 'gmail',
};

// Backing shapes for cut-out simple-icons so inner letters/symbols stay crisp
const BACKING_SHAPES = {
  javascript: '<rect x="3" y="3" width="18" height="18" rx="2" fill="#000000"/>',
  typescript: '<rect x="3" y="3" width="18" height="18" rx="2" fill="#FFFFFF"/>',
  nextdotjs: '<circle cx="12" cy="12" r="10.5" fill="#FFFFFF"/>',
  fastapi: '<circle cx="12" cy="12" r="10" fill="#FFFFFF"/>',
};

// Custom colored SVG icons when simple-icons does not include the brand
function customBrandIcon(slug, mode) {
  if (slug === 'linkedin') {
    return (
      '<rect x="1.5" y="1.5" width="21" height="21" rx="4" fill="#0A66C2"/>' +
      '<circle cx="7.2" cy="7.5" r="1.55" fill="#FFFFFF"/>' +
      '<rect x="5.9" y="10.3" width="2.6" height="8" rx="0.4" fill="#FFFFFF"/>' +
      '<path d="M10.8 10.3h2.5v1.15c.45-.75 1.35-1.35 2.65-1.35 2.15 0 3.35 1.35 3.35 3.85v4.35h-2.6v-3.95c0-1.15-.45-1.9-1.5-1.9-1.05 0-1.8.75-1.8 1.95v3.9h-2.6z" fill="#FFFFFF"/>'
    );
  }
  if (slug === 'amazonwebservices') {
    const textFill = mode === 'dark' ? '#FFFFFF' : '#232F3E';
    return (
      `<path d="M7.2 12.6V8.4h1.3l1.2 3.1 1.2-3.1h1.3v4.2h-.9V9.6l-1.15 3h-.9l-1.15-3v3zM4.2 12.6l1.35-4.2h1.05l1.35 4.2h-.95l-.3-.95H5.45l-.3.95zm1.5-1.75h.85l-.42-1.45zM14.7 12.7c-.85 0-1.45-.3-1.75-.7l.55-.65c.3.3.7.5 1.2.5.5 0 .8-.2.8-.5 0-.35-.35-.45-.95-.6-.85-.2-1.4-.55-1.4-1.35 0-.8.65-1.35 1.6-1.35.75 0 1.3.25 1.65.6l-.55.65c-.3-.25-.65-.4-1.1-.4-.45 0-.75.2-.75.45 0 .3.3.4.95.55.85.2 1.4.55 1.4 1.35 0 .85-.7 1.45-1.65 1.45z" fill="${textFill}"/>` +
      '<path d="M4.2 15.6c4.2 2.9 10.6 3.1 15.2.35.35-.2.7.2.4.55-1.6 1.9-4.55 3.15-7.8 3.15-3.45 0-6.5-1.35-8.2-3.4-.3-.35.05-.85.4-.65z" fill="#FF9900"/>' +
      '<path d="M18.3 14.5c1.1-.15 2.4-.1 2.95.2.45.25.25 1.55-.35 2.45-.15.25-.45.15-.35-.15.25-.65.45-1.65.2-1.9-.25-.25-1.4-.2-2.25-.1-.25.05-.45-.45-.2-.5z" fill="#FF9900"/>'
    );
  }
  return null;
}

/**
 * Renders a brand icon from simple-icons in its real brand color (with dark-mode
 * contrast adjustments and custom colored fallbacks when missing from simple-icons),
 * positioned at (x, y) and scaled to `size`x`size`.
 */
export function renderIconSvg(slugOrName, { x = 0, y = 0, size = 24, color, mode = 'light' } = {}) {
  const key = String(slugOrName || '').toLowerCase().trim();
  const resolved = ALIASES[key] || key;
  const scale = +(size / 24).toFixed(4);

  const custom = customBrandIcon(resolved, mode);
  if (custom) {
    return `<g transform="translate(${x}, ${y}) scale(${scale})">${custom}</g>`;
  }

  const icon = slugMap.get(resolved);
  if (icon) {
    let fill = color || `#${icon.hex}`;
    // Keep very dark brand marks visible in dark mode
    if (!color && mode === 'dark' && (resolved === 'github' || resolved === 'nextdotjs')) {
      fill = resolved === 'github' ? '#FFFFFF' : '#000000';
    }
    const backing = BACKING_SHAPES[resolved] || '';
    return `<g transform="translate(${x}, ${y}) scale(${scale})">${backing}<path d="${icon.path}" fill="${fill}"/></g>`;
  }

  const strokeColor = color || (mode === 'dark' ? '#FBF3EC' : '#1E0B0C');
  return `<g transform="translate(${x}, ${y}) scale(${scale})" fill="none" stroke="${strokeColor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></g>`;
}
