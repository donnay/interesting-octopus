import React from 'react';
import { Link } from 'react-router-dom';
import { openFloatingDiceTray } from '../services/rollLogService';

export default function SiteFooter({ onOpenTutorial }) {
  return (
    <footer id="colophon" className="site-footer outer">
      <div className="inner">
        <div className="site-footer-nav">
          <div className="footer-nav-grid">
            {/* Home & Contact Us */}
            <div className="footer-nav-col">
              <h3 className="footer-nav-heading">
                <a href="/index.html">Home</a>
              </h3>
              <ul className="footer-nav-list">
                <li>
                  <a href="/index.html">Overview</a>
                </li>
                <li>
                  <a href="/contact/index.html">Contact Us</a>
                </li>
                <li>
                  <a href="/regulum/about/privacy/index.html">Privacy Policy</a>
                </li>
                <li>
                  <a href="/regulum/about/terms/index.html">Terms of Service</a>
                </li>
                <li>
                  <a href="https://theengine.com" target="_blank" rel="noopener">
                    TheEngine.com
                  </a>
                </li>
              </ul>
            </div>

            {/* Caudex Regulum */}
            <div className="footer-nav-col">
              <h3 className="footer-nav-heading">
                <a href="/regulum/index.html">Caudex Regulum</a>
              </h3>
              <ul className="footer-nav-list">
                <li>
                  <a href="/regulum/index.html">Introduction</a>
                </li>
                <li>
                  <a href="/regulum/about/index.html">About</a>
                </li>
                <li>
                  <a href="/regulum/characters/index.html">Character</a>
                </li>
                <li>
                  <a href="/regulum/character-life/index.html">Character Life</a>
                </li>
                <li>
                  <a href="/regulum/combat/index.html">Combat</a>
                </li>
                <li>
                  <a href="/regulum/adventures/index.html">Adventures</a>
                </li>
                <li>
                  <a href="/downloads/Genesis-RPG-Original-Rulebook.pdf" download>
                    Print-Ready Rulebook (PDF, 18 MB)
                  </a>
                </li>
              </ul>
            </div>

            {/* Caudex Centia */}
            <div className="footer-nav-col">
              <h3 className="footer-nav-heading">
                <a href="/centia/index.html">Caudex Centia</a>
              </h3>
              <ul className="footer-nav-list">
                <li>
                  <a href="/centia/history/index.html">History</a>
                </li>
                <li>
                  <a href="/centia/races/index.html">All Races</a>
                </li>
                <li>
                  <a href="/centia/player-races/index.html">Player Races</a>
                </li>
                <li>
                  <a href="/centia/non-player-races/index.html">Non-Player Races</a>
                </li>
                <li>
                  <a href="/centia/politics/index.html">Politics &amp; Military</a>
                </li>
                <li>
                  <a href="/centia/economics/index.html">Economics &amp; Commerce</a>
                </li>
                <li>
                  <a href="/centia/star-systems/index.html">Star Travel</a>
                </li>
                <li>
                  <a href="/centia/technology/index.html">Technology</a>
                </li>
              </ul>
            </div>

            {/* Caudex Universum */}
            <div className="footer-nav-col">
              <h3 className="footer-nav-heading">
                <a href="/universum/index.html">Caudex Universum</a>
              </h3>
              <ul className="footer-nav-list">
                <li>
                  <a href="/universum/aninterstellarchristmas/index.html">An Interstellar Christmas</a>
                </li>
                <li>
                  <a href="/universum/writersguidetogenesis/index.html">Writers' Guide to Genesis</a>
                </li>
                <li>
                  <a href="/universum/vaughn-marie-pendleton/index.html">Vaughn Marie Pendleton</a>
                </li>
                <li>
                  <a href="/universum/welcometotalemeed/index.html">Welcome to Talemeed</a>
                </li>
                <li>
                  <a href="/universum/hellofawaytodie/index.html">Hell of a Way to Die</a>
                </li>
                <li>
                  <a href="/universum/betweentherocks/index.html">Between the Rocks!</a>
                </li>
                <li>
                  <a href="/universum/risingsun/index.html">The Rising Sun</a>
                </li>
              </ul>
            </div>

            {/* Caudex Machina */}
            <div className="footer-nav-col">
              <h3 className="footer-nav-heading">
                <a href="/machina/">Caudex Machina</a>
              </h3>
              <ul className="footer-nav-list">
                <li>
                  <Link to="/generator">Character Generator</Link>
                </li>
                <li>
                  <Link to="/shop">Outfitter &amp; Shop</Link>
                </li>
                <li>
                  <Link to="/adventure">Adventure Setup</Link>
                </li>
                <li>
                  <Link to="/life">Character Life</Link>
                </li>
                <li>
                  <Link to="/combat">Combat Wizard</Link>
                </li>
                <li className="menu-group-start">
                  <Link to="/flight">Flight Calculator</Link>
                </li>
                <li>
                  <Link to="/universe">Personalities</Link>
                </li>
                <li>
                  <Link to="/teams">Squads</Link>
                </li>
                <li className="menu-group-start">
                  <Link
                    to="/dice"
                    onClick={(e) => {
                      if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                        e.preventDefault();
                        openFloatingDiceTray();
                      }
                    }}
                  >
                    Dice Roller Tray
                  </Link>
                </li>
                <li>
                  <a href="/regulum/about/mcp/index.html">MCP &amp; Agent API</a>
                </li>
                {onOpenTutorial && (
                  <li>
                    <button
                      type="button"
                      onClick={onOpenTutorial}
                      className="text-left hover:underline bg-transparent border-0 p-0 cursor-pointer text-inherit font-inherit"
                    >
                      Machina Tutorial &amp; Tour
                    </button>
                  </li>
                )}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Sub-Footer */}
      <div className="sub-footer outer">
        <div className="inner">
          <div className="site-footer-inside">
            <p className="site-info">
              <span className="copyright">
                © Inkeptum Ultra Visio. All rights reserved. Hosted by{' '}
                <a href="https://theengine.com" target="_blank" rel="noopener">
                  TheEngine.com
                </a>
                .{' '}
                <a href="/regulum/about/copyright/index.html" rel="noopener">
                  See the About page for more information.
                </a>
              </span>
              <span className="made-with">
                Made with{' '}
                <a href="https://antigravity.google/" target="_blank" rel="noopener">
                  Google Antigravity
                </a>
                ,{' '}
                <a href="https://gemini.google.com" target="_blank" rel="noopener">
                  Google Gemini
                </a>
                , and{' '}
                <a href="https://firebase.google.com/" target="_blank" rel="noopener">
                  Google Firebase
                </a>
              </span>
              <span className="legal-footer-links">
                <a href="/regulum/about/privacy/index.html">Privacy Policy</a>
                <span aria-hidden="true"> · </span>
                <a href="/regulum/about/terms/index.html">Terms of Service</a>
              </span>
              <span className="admin-footer-link-wrap">
                <span className="admin-footer-sep" aria-hidden="true">·</span>
                <Link to="/admin" className="admin-footer-link" title="Site Administration">
                  Admin Menu
                </Link>
              </span>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
