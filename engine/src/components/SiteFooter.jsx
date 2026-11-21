import React from 'react';

export default function SiteFooter() {
  return (
    <footer id="colophon" className="site-footer bg-black text-slate-400 border-t border-slate-800">
      {/* Upper Footer: Echoed Main Navigation Links */}
      <div className="inner max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8 text-sm">
          {/* Home & Contact Us */}
          <div className="space-y-3">
            <h3 className="font-semibold text-white tracking-wider text-xs uppercase border-b border-slate-800 pb-2">
              <a href="https://genesisrpg.com/index.html" className="hover:text-amber-400 transition-colors">
                Home
              </a>
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <a href="https://genesisrpg.com/index.html" className="hover:text-amber-400 text-slate-400 transition-colors">
                  Overview
                </a>
              </li>
              <li>
                <a href="https://genesisrpg.com/contact/index.html" className="hover:text-amber-400 text-slate-400 transition-colors">
                  Contact Us
                </a>
              </li>
            </ul>
          </div>

          {/* Caudex Regulum */}
          <div className="space-y-3">
            <h3 className="font-semibold text-white tracking-wider text-xs uppercase border-b border-slate-800 pb-2">
              <a href="https://genesisrpg.com/docs/index.html" className="hover:text-amber-400 transition-colors">
                Caudex Regulum
              </a>
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <a href="https://genesisrpg.com/regulum/index.html" className="hover:text-amber-400 text-slate-400 transition-colors">
                  Introduction
                </a>
              </li>
              <li>
                <a href="https://genesisrpg.com/regulum/about/index.html" className="hover:text-amber-400 text-slate-400 transition-colors">
                  About
                </a>
              </li>
              <li>
                <a href="https://genesisrpg.com/regulum/characters/index.html" className="hover:text-amber-400 text-slate-400 transition-colors">
                  Character
                </a>
              </li>
              <li>
                <a href="https://genesisrpg.com/regulum/character-life/index.html" className="hover:text-amber-400 text-slate-400 transition-colors">
                  Character Life
                </a>
              </li>
              <li>
                <a href="https://genesisrpg.com/regulum/combat/index.html" className="hover:text-amber-400 text-slate-400 transition-colors">
                  Combat
                </a>
              </li>
              <li>
                <a href="https://genesisrpg.com/regulum/adventures/index.html" className="hover:text-amber-400 text-slate-400 transition-colors">
                  Adventures
                </a>
              </li>
            </ul>
          </div>

          {/* Caudex Centia */}
          <div className="space-y-3">
            <h3 className="font-semibold text-white tracking-wider text-xs uppercase border-b border-slate-800 pb-2">
              <a href="https://genesisrpg.com/docs/index.html" className="hover:text-amber-400 transition-colors">
                Caudex Centia
              </a>
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <a href="https://genesisrpg.com/centia/history/index.html" className="hover:text-amber-400 text-slate-400 transition-colors">
                  History
                </a>
              </li>
              <li>
                <a href="https://genesisrpg.com/centia/races/index.html" className="hover:text-amber-400 text-slate-400 transition-colors">
                  All Races
                </a>
              </li>
              <li>
                <a href="https://genesisrpg.com/races/index.html" className="hover:text-amber-400 text-slate-400 transition-colors">
                  Player Races
                </a>
              </li>
              <li>
                <a href="https://genesisrpg.com/npraces/index.html" className="hover:text-amber-400 text-slate-400 transition-colors">
                  Non-Player Races
                </a>
              </li>
              <li>
                <a href="https://genesisrpg.com/centia/politics/index.html" className="hover:text-amber-400 text-slate-400 transition-colors">
                  Politics &amp; Military
                </a>
              </li>
              <li>
                <a href="https://genesisrpg.com/centia/economics/index.html" className="hover:text-amber-400 text-slate-400 transition-colors">
                  Economics &amp; Commerce
                </a>
              </li>
              <li>
                <a href="https://genesisrpg.com/centia/star-systems/index.html" className="hover:text-amber-400 text-slate-400 transition-colors">
                  Star Travel
                </a>
              </li>
              <li>
                <a href="https://genesisrpg.com/centia/technology/index.html" className="hover:text-amber-400 text-slate-400 transition-colors">
                  Technology
                </a>
              </li>
            </ul>
          </div>

          {/* Caudex Universum */}
          <div className="space-y-3">
            <h3 className="font-semibold text-white tracking-wider text-xs uppercase border-b border-slate-800 pb-2">
              <a href="https://genesisrpg.com/universum/index.html" className="hover:text-amber-400 transition-colors">
                Caudex Universum
              </a>
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <a href="https://genesisrpg.com/universum/aninterstellarchristmas/index.html" className="hover:text-amber-400 text-slate-400 transition-colors">
                  An Interstellar Christmas
                </a>
              </li>
              <li>
                <a href="https://genesisrpg.com/universum/writersguidetogenesis/index.html" className="hover:text-amber-400 text-slate-400 transition-colors">
                  Writers' Guide to Genesis
                </a>
              </li>
              <li>
                <a href="https://genesisrpg.com/universum/vaughmariependelton/index.html" className="hover:text-amber-400 text-slate-400 transition-colors">
                  Vaughn Marie Pendelton
                </a>
              </li>
              <li>
                <a href="https://genesisrpg.com/universum/welcometotalemeed/index.html" className="hover:text-amber-400 text-slate-400 transition-colors">
                  Welcome to Taleneed
                </a>
              </li>
              <li>
                <a href="https://genesisrpg.com/universum/hellofawaytodie/index.html" className="hover:text-amber-400 text-slate-400 transition-colors">
                  Hell of a way to die
                </a>
              </li>
              <li>
                <a href="https://genesisrpg.com/universum/betweentherocks/index.html" className="hover:text-amber-400 text-slate-400 transition-colors">
                  Between the Rocks!
                </a>
              </li>
              <li>
                <a href="https://genesisrpg.com/universum/risingsun/index.html" className="hover:text-amber-400 text-slate-400 transition-colors">
                  The Rising Sun
                </a>
              </li>
            </ul>
          </div>

          {/* Caudex Machina */}
          <div className="space-y-3">
            <h3 className="font-semibold text-white tracking-wider text-xs uppercase border-b border-slate-800 pb-2">
              <a href="/machina/#generator" className="hover:text-cyan-400 transition-colors">
                Caudex Machina
              </a>
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <a href="/machina/#generator" className="hover:text-cyan-400 text-slate-400 transition-colors">
                  Character Generator
                </a>
              </li>
              <li>
                <a href="/machina/#universe" className="hover:text-cyan-400 text-slate-400 transition-colors">
                  Universe Archive
                </a>
              </li>
              <li>
                <a href="/machina/#vault" className="hover:text-cyan-400 text-slate-400 transition-colors">
                  Character Vault
                </a>
              </li>
              <li>
                <a href="/machina/#teams" className="hover:text-cyan-400 text-slate-400 transition-colors">
                  Character Teams
                </a>
              </li>
              <li>
                <a href="/machina/#dice" className="hover:text-cyan-400 text-slate-400 transition-colors">
                  Dice Roller Tray
                </a>
              </li>
              <li>
                <a href="/machina/#ai-key" className="hover:text-cyan-400 text-slate-400 transition-colors">
                  AI Key Configuration
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Sub-Footer: Copyright and Credits only */}
      <div className="sub-footer border-t border-slate-900 bg-black py-4">
        <div className="inner max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="site-footer-inside flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-2 text-center sm:text-left">
            <p className="site-info m-0 space-y-1 sm:space-y-0">
              <span className="copyright block sm:inline mr-3">
                © Inkeptum Ultra Visio. All rights reserved.{' '}
                <a href="https://genesisrpg.com/regulum/about/copyright/index.html" rel="noopener" className="underline hover:text-white">
                  See the About page for more information.
                </a>
              </span>
              <span className="made-with block sm:inline">
                Made with{' '}
                <a href="https://antigravity.google/" target="_blank" rel="noopener" className="underline hover:text-white">
                  Google Antigravity
                </a>
                ,{' '}
                <a href="https://gemini.google.com" target="_blank" rel="noopener" className="underline hover:text-white">
                  Google Gemini
                </a>
                , and{' '}
                <a href="https://firebase.google.com/" target="_blank" rel="noopener" className="underline hover:text-white">
                  Google Firebase
                </a>
              </span>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
