import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Compass } from 'lucide-react';

const TOOL_CONTEXT_MAP = {
  generator: {
    label: 'Character Generator',
    rulebookUrl: '/regulum/characters/character-generation/index.html',
    rulebookLabel: 'Character Generation Rules'
  },
  manual: {
    label: 'Manual Character',
    rulebookUrl: '/regulum/characters/character-generation/index.html',
    rulebookLabel: 'Character Generation Rules'
  },
  create: {
    label: 'Manual Character',
    rulebookUrl: '/regulum/characters/character-generation/index.html',
    rulebookLabel: 'Character Generation Rules'
  },
  shop: {
    label: 'Outfitter & Shop',
    rulebookUrl: '/centia/technology/index.html',
    rulebookLabel: 'Technology & Equipment'
  },
  outfitter: {
    label: 'Outfitter & Shop',
    rulebookUrl: '/centia/technology/index.html',
    rulebookLabel: 'Technology & Equipment'
  },
  adventure: {
    label: 'Adventure Setup',
    rulebookUrl: '/regulum/adventures/index.html',
    rulebookLabel: 'Adventures Chapter'
  },
  life: {
    label: 'Character Life',
    rulebookUrl: '/regulum/character-life/character-life/index.html',
    rulebookLabel: 'Character Life Rules'
  },
  'character-life': {
    label: 'Character Life',
    rulebookUrl: '/regulum/character-life/character-life/index.html',
    rulebookLabel: 'Character Life Rules'
  },
  combat: {
    label: 'Combat Wizard',
    rulebookUrl: '/regulum/combat/combat/index.html',
    rulebookLabel: 'Combat Rules'
  },
  wizard: {
    label: 'Combat Wizard',
    rulebookUrl: '/regulum/combat/combat/index.html',
    rulebookLabel: 'Combat Rules'
  },
  flight: {
    label: 'Flight Calculator',
    rulebookUrl: '/centia/star-systems/index.html',
    rulebookLabel: 'Star Travel & Systems'
  },
  navigation: {
    label: 'Flight Calculator',
    rulebookUrl: '/centia/star-systems/index.html',
    rulebookLabel: 'Star Travel & Systems'
  },
  universe: {
    label: 'Personalities',
    rulebookUrl: '/centia/races/index.html',
    rulebookLabel: 'All Races & Lore'
  },
  personalities: {
    label: 'Personalities',
    rulebookUrl: '/centia/races/index.html',
    rulebookLabel: 'All Races & Lore'
  },
  teams: {
    label: 'Squads',
    rulebookUrl: '/regulum/adventures/index.html',
    rulebookLabel: 'Adventures & Squads'
  },
  squads: {
    label: 'Squads',
    rulebookUrl: '/regulum/adventures/index.html',
    rulebookLabel: 'Adventures & Squads'
  },
  dice: {
    label: 'Dice Roller Tray',
    rulebookUrl: '/regulum/about/methods/index.html',
    rulebookLabel: 'Dice & Mechanics'
  },
  vault: {
    label: 'My Characters',
    rulebookUrl: '/regulum/characters/character-sheet/index.html',
    rulebookLabel: 'Character Sheet'
  },
  character: {
    label: 'Character Record',
    rulebookUrl: '/regulum/characters/character-sheet/index.html',
    rulebookLabel: 'Character Sheet'
  },
  share: {
    label: 'Shared Record',
    rulebookUrl: '/regulum/characters/character-sheet/index.html',
    rulebookLabel: 'Character Sheet'
  },
  mcp: {
    label: 'MCP & Agent API',
    rulebookUrl: '/regulum/about/mcp/index.html',
    rulebookLabel: 'MCP Documentation'
  },
  'ai-key': {
    label: 'AI Key Configuration',
    rulebookUrl: '/regulum/about/index.html',
    rulebookLabel: 'About Genesis'
  },
  admin: {
    label: 'Administration',
    rulebookUrl: '/regulum/index.html',
    rulebookLabel: 'Caudex Regulum'
  }
};

export function resolveMachinaContext(pathname = '/') {
  const clean = String(pathname || '/')
    .replace(/^\/machina\/?/i, '')
    .replace(/^\/+|\/+$/g, '');
  const firstSegment = clean.split('/')[0]?.toLowerCase() || 'generator';
  return TOOL_CONTEXT_MAP[firstSegment] || TOOL_CONTEXT_MAP.generator;
}

export default function MachinaContextBar({ pathname, onOpenTutorial }) {
  const ctx = resolveMachinaContext(pathname);

  return (
    <div className="machina-context-bar" role="region" aria-label="Tool navigation and rulebook reference">
      <nav className="site-breadcrumbs" aria-label="Breadcrumb">
        <ol className="site-breadcrumbs-list">
          <li className="site-breadcrumbs-item">
            <a href="/index.html">Home</a>
            <span className="site-breadcrumbs-sep" aria-hidden="true">/</span>
          </li>
          <li className="site-breadcrumbs-item">
            <Link to="/generator">Caudex Machina</Link>
            <span className="site-breadcrumbs-sep" aria-hidden="true">/</span>
          </li>
          <li className="site-breadcrumbs-item is-current">
            <span aria-current="page">{ctx.label}</span>
          </li>
        </ol>
      </nav>

      <div className="flex items-center gap-2 flex-wrap">
        {onOpenTutorial && (
          <button
            type="button"
            onClick={onOpenTutorial}
            className="machina-rulebook-link cursor-pointer"
            title="Open Caudex Machina Tutorial & Guided Tour"
          >
            <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>? Tour</span>
          </button>
        )}
        <a
          href={ctx.rulebookUrl}
          className="machina-rulebook-link"
          title={`Open Rulebook Reference: ${ctx.rulebookLabel}`}
        >
          <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="sm:hidden">Rulebook &rarr;</span>
          <span className="hidden sm:inline">Rulebook Reference: {ctx.rulebookLabel} &rarr;</span>
        </a>
      </div>
    </div>
  );
}
