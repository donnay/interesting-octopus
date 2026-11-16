import React from 'react';

export default function SiteFooter() {
  return (
    <footer id="colophon" className="site-footer outer">
      <div className="inner">
        <div className="site-footer-inside">
          <p className="site-info">
            <span className="copyright">
              © Inkeptum Ultra Visio. All rights reserved.{' '}
              <a href="https://genesisrpg.com/docs/about/copyright/index.html" rel="noopener">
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
          </p>
        </div>
      </div>
    </footer>
  );
}
