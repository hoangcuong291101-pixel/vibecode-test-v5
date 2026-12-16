// Custom oxlint JS plugin for Vibecode kit rules (PLAN-REFACTOR §2).
// Loaded by .oxlintrc.json via jsPlugins: ["./tooling/oxlint-kit-plugin.mjs"].

const normPath = (filename) => String(filename || '').split('\\').join('/');
const isFrontendFile = (f) => /(?:^|\/)(?:web-app-frontend|fe\/src)\//.test(normPath(f));
const isTestFile = (f) => /(?:^|\/)tests\/|\.(?:test|spec)\.[jt]sx?$/.test(normPath(f));
const isCoreFile = (f) => /(?:^|\/)(?:core|shared)\//.test(normPath(f));
const isUiPrimitiveFile = (f) => /(?:^|\/)core\/components\/ui\//.test(normPath(f));
const isFontsFile = (f) => /(?:^|\/)styles\/fonts\.ts$/.test(normPath(f));
const isModuleOrScreenFile = (f) => /(?:^|\/)(?:modules|submodules|screens)\//.test(normPath(f));

const NON_ASCII = /[^\x00-\x7F]/;
const RAW_COLOR_VALUE = /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla)\(/;
const RAW_COLOR_CLASS =
  /\b(?:bg|text|border|ring|from|to|via|divide|fill|stroke|outline|decoration|placeholder|shadow)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b|\b(?:bg|text|border)-(?:white|black)\b/;
const ARBITRARY_COLOR =
  /(?<![\w-])(?:bg|text|border|ring|fill|stroke|from|via|to|outline|shadow|decoration|divide|accent|caret|placeholder)-\[(?:#|rgba?\(|hsla?\(|oklch\(|oklab\(|color:)/;
const DARK_PREFIX = /(?<![\w-])dark:/;
const TEXT_MUTED_CLASS = /(?<![\w-])text-muted(?![\w-])/;

const RAW_CSS_DURATION = /\b(?:transition|animation)(?:-duration|-delay)?\s*:[^;{}]*?(?<![\w.-])\d*\.?\d+m?s\b/;
const RAW_TW_DURATION = /(?<![\w-])(?:duration|delay)-(?:\d+|\[(?!var\(--)[^\]]+\])/;

const INTERACTIVE_TAGS = new Set(['button', 'a', 'input', 'select', 'textarea', 'Button', 'Toggle']);
const ICON_BUTTON_TAGS = new Set(['Button', 'Toggle']);
const LOCALE_METHODS = new Set(['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString']);

function attrName(attr) {
  if (!attr || attr.type !== 'JSXAttribute' || !attr.name) return '';
  return attr.name.type === 'JSXIdentifier' ? attr.name.name : '';
}

function jsxTagName(opening) {
  if (!opening || !opening.name) return '';
  return opening.name.type === 'JSXIdentifier' ? opening.name.name : '';
}

function staticAttrString(attr) {
  if (!attr || !attr.value) return null;
  if (attr.value.type === 'Literal' && typeof attr.value.value === 'string') return attr.value.value;
  if (attr.value.type === 'JSXExpressionContainer') {
    const expr = attr.value.expression;
    if (expr && expr.type === 'Literal' && typeof expr.value === 'string') return expr.value;
  }
  return null;
}

function visitStringNodes(context, check) {
  return {
    Literal(node) {
      if (typeof node.value === 'string') check(node, node.value);
    },
    TemplateElement(node) {
      if (node.value && typeof node.value.raw === 'string') check(node, node.value.raw);
    },
  };
}

function importSourceOf(node) {
  if (!node || !node.source) return null;
  if (node.source.type === 'Literal' && typeof node.source.value === 'string') return node.source.value;
  return null;
}

export default {
  meta: { name: 'kit' },
  rules: {
    'ascii-identifiers': {
      create(context) {
        const checkId = (id) => {
          if (id && id.type === 'Identifier' && NON_ASCII.test(id.name)) {
            context.report({
              node: id,
              message: `Identifier "${id.name}" must be English without diacritics.`,
            });
          }
        };
        return {
          VariableDeclarator(node) { checkId(node.id); },
          FunctionDeclaration(node) { checkId(node.id); },
          ClassDeclaration(node) { checkId(node.id); },
          TSTypeAliasDeclaration(node) { checkId(node.id); },
          TSInterfaceDeclaration(node) { checkId(node.id); },
          TSEnumDeclaration(node) { checkId(node.id); },
        };
      },
    },

    'no-data-theme': {
      create(context) {
        if (!isFrontendFile(context.filename)) return {};
        return {
          JSXAttribute(node) {
            if (attrName(node) === 'data-theme') {
              context.report({ node, message: 'data-theme is gone; only data-mode exists.' });
            }
          },
          ...visitStringNodes(context, (node, text) => {
            if (/\bdata-theme\b/.test(text)) {
              context.report({ node, message: 'data-theme is gone; only data-mode exists.' });
            }
          }),
        };
      },
    },

    'no-raw-color': {
      create(context) {
        if (!isFrontendFile(context.filename) || isTestFile(context.filename)) return {};
        return visitStringNodes(context, (node, text) => {
          if (RAW_COLOR_VALUE.test(text)) {
            context.report({ node, message: 'No raw color values in components (add a token to theme.css).' });
            return;
          }
          if (RAW_COLOR_CLASS.test(text)) {
            context.report({ node, message: 'No raw Tailwind color classes (use token classes: bg-surface, text-foreground, text-muted-foreground, border-border...).' });
            return;
          }
          if (ARBITRARY_COLOR.test(text)) {
            context.report({ node, message: 'No arbitrary color values like bg-[#...] (use token classes or theme.css).' });
            return;
          }
          if (DARK_PREFIX.test(text)) {
            context.report({ node, message: 'Do not use dark: (tokens already adapt in dark mode).' });
            return;
          }
          if (TEXT_MUTED_CLASS.test(text)) {
            context.report({ node, message: 'text-muted is a background color; use text-muted-foreground for muted text.' });
          }
        });
      },
    },

    'no-inline-style': {
      create(context) {
        if (!isFrontendFile(context.filename) || isTestFile(context.filename)) return {};
        return {
          JSXAttribute(node) {
            if (attrName(node) === 'style') {
              context.report({ node, message: 'Do not use style= (use Tailwind classes).' });
            }
          },
          JSXOpeningElement(node) {
            if (jsxTagName(node) === 'style') {
              context.report({ node, message: 'Do not use <style> (use Tailwind classes).' });
            }
          },
        };
      },
    },

    'no-raw-duration': {
      create(context) {
        if (!isFrontendFile(context.filename) || isTestFile(context.filename)) return {};
        return visitStringNodes(context, (node, text) => {
          if (RAW_CSS_DURATION.test(text) && !/\binfinite\b/.test(text)) {
            context.report({ node, message: 'Use var(--motion-duration) and var(--motion-ease), no raw durations.' });
            return;
          }
          if (RAW_TW_DURATION.test(text)) {
            context.report({ node, message: 'Use var(--motion-duration) instead of raw Tailwind duration/delay classes.' });
          }
        });
      },
    },

    'no-direct-fetch': {
      create(context) {
        const f = normPath(context.filename);
        if (!isFrontendFile(f) || isTestFile(f) || /(?:^|\/)core\/api\//.test(f)) return {};
        return {
          CallExpression(node) {
            const c = node.callee;
            const isDirectFetch = c && c.type === 'Identifier' && c.name === 'fetch';
            const isGlobalFetch =
              c &&
              c.type === 'MemberExpression' &&
              !c.computed &&
              c.object.type === 'Identifier' &&
              (c.object.name === 'window' || c.object.name === 'globalThis') &&
              c.property.type === 'Identifier' &&
              c.property.name === 'fetch';
            if (isDirectFetch || isGlobalFetch) {
              context.report({ node, message: 'Only core/api/ may call fetch (use request() from core/api/client).' });
            }
          },
        };
      },
    },

    'icon-button-aria-label': {
      create(context) {
        if (!isFrontendFile(context.filename) || isTestFile(context.filename)) return {};
        return {
          JSXElement(node) {
            const tag = jsxTagName(node.openingElement);
            if (!ICON_BUTTON_TAGS.has(tag)) return;
            const attrs = node.openingElement.attributes || [];
            const hasLabel = attrs.some((a) => {
              const n = attrName(a);
              return n === 'aria-label' || n === 'aria-labelledby';
            });
            if (hasLabel) return;

            const hasSizeIcon = attrs.some((a) => attrName(a) === 'size' && staticAttrString(a) === 'icon');
            let iconOnly = hasSizeIcon;

            if (!iconOnly && !node.openingElement.selfClosing) {
              const children = (node.children || []).filter((ch) => {
                if (ch.type === 'JSXText') return ch.value.trim() !== '';
                return true;
              });
              iconOnly =
                children.length > 0 &&
                children.every((ch) => {
                  if (ch.type !== 'JSXElement') return false;
                  const childTag = jsxTagName(ch.openingElement);
                  return /^[A-Z]/.test(childTag);
                });
            }

            if (iconOnly) {
              context.report({
                node: node.openingElement,
                message: 'A button with only an icon needs aria-label in Vietnamese (e.g. aria-label="Xoá việc").',
              });
            }
          },
        };
      },
    },

    'require-data-test': {
      create(context) {
        if (!isFrontendFile(context.filename) || isTestFile(context.filename) || isUiPrimitiveFile(context.filename)) {
          return {};
        }
        return {
          JSXOpeningElement(node) {
            const tag = jsxTagName(node);
            const attrs = node.attributes || [];
            const hasRoleButton = attrs.some(
              (a) => attrName(a) === 'role' && staticAttrString(a) === 'button',
            );
            if (!INTERACTIVE_TAGS.has(tag) && !hasRoleButton) return;
            if (attrs.some((a) => a.type === 'JSXSpreadAttribute')) return;
            if (attrs.some((a) => attrName(a) === 'data-test')) return;
            context.report({
              node,
              message: `Interactive element <${tag || 'element'}> must have a data-test attribute.`,
            });
          },
        };
      },
    },

    'no-locale-format': {
      create(context) {
        if (isCoreFile(context.filename) || isTestFile(context.filename)) return {};
        return {
          CallExpression(node) {
            const c = node.callee;
            if (
              c &&
              c.type === 'MemberExpression' &&
              !c.computed &&
              c.property.type === 'Identifier' &&
              LOCALE_METHODS.has(c.property.name)
            ) {
              context.report({
                node,
                message: `Do not call .${c.property.name}() outside core/ (use date/currency helpers in core/).`,
              });
            }
          },
          MemberExpression(node) {
            if (
              !node.computed &&
              node.object.type === 'Identifier' &&
              node.object.name === 'Intl' &&
              node.property.type === 'Identifier' &&
              /Format$/.test(node.property.name)
            ) {
              context.report({
                node,
                message: `Do not use Intl.${node.property.name} outside core/ (use date/currency helpers in core/).`,
              });
            }
          },
        };
      },
    },

    'no-relative-backend-import': {
      create(context) {
        if (!isFrontendFile(context.filename)) return {};
        const checkSource = (node, src) => {
          if (!src) return;
          if (src.startsWith('.') && /(?:^|\/)backend(?:\/|$)/.test(src)) {
            context.report({
              node,
              message: 'Frontend must import "backend/contract" instead of relative paths into backend/.',
            });
            return;
          }
          if ((src === 'backend' || src.startsWith('backend/')) && src !== 'backend/contract') {
            context.report({
              node,
              message: 'Frontend may only import "backend/contract" from backend.',
            });
          }
        };
        return {
          ImportDeclaration(node) { checkSource(node, importSourceOf(node)); },
          ImportExpression(node) { checkSource(node, importSourceOf(node)); },
          ExportNamedDeclaration(node) { checkSource(node, importSourceOf(node)); },
          ExportAllDeclaration(node) { checkSource(node, importSourceOf(node)); },
        };
      },
    },

    'restricted-ui-imports': {
      create(context) {
        const f = context.filename;
        if (!isFrontendFile(f)) return {};
        return {
          ImportDeclaration(node) {
            const src = importSourceOf(node);
            if (!src) return;
            if (
              src === 'lucide-react' &&
              node.specifiers.some((s) => s.type === 'ImportNamespaceSpecifier')
            ) {
              context.report({
                node,
                message: 'Do not use "import * from \'lucide-react\'": import icons by name.',
              });
            }
            if (!isFontsFile(f) && src.startsWith('@fontsource')) {
              context.report({
                node,
                message: 'Font imports (@fontsource) live only in core/styles/fonts.ts.',
              });
            }
            if (isModuleOrScreenFile(f) && (src === 'radix-ui' || src.startsWith('@radix-ui/'))) {
              context.report({
                node,
                message: 'Modules and screens must not import radix-ui directly: use core/components/.',
              });
            }
          },
        };
      },
    },
  },
};
