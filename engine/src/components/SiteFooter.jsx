import React from 'react';
import { Link } from 'react-router-dom';
import navigation from '../../../src/_data/navigation.json';
import { openFloatingDiceTray } from '../services/rollLogService';

export default function SiteFooter({ onOpenTutorial }) {
  const footerSections = navigation.header.filter((item) => Boolean(item.footerHeading));

  return (
    <footer id="colophon" className="site-footer outer">
      <div className="inner">
        <div className="site-footer-nav">
          <div className="footer-nav-grid">
            {/* Home & Contact Us */}
            <div className="footer-nav-col">
              <h3 className="footer-nav-heading">
                <a href="/">Home</a>
              </h3>
              <ul className="footer-nav-list">
                {navigation.footerHomeLinks.map((link) => (
                  <li key={link.href}>
                    <a
                      href={link.href}
                      target={link.external ? '_blank' : undefined}
                      rel={link.external ? 'noopener' : undefined}
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* 4 Caudex Columns (shared with Eleventy footer.njk via navigation.json) */}
            {footerSections.map((section) => {
              const flatChildren = Array.isArray(section.groups)
                ? section.groups.flatMap((group, gIdx) =>
                    group.items.map((item, iIdx) => ({
                      ...item,
                      groupStart: gIdx > 0 && iIdx === 0
                    }))
                  )
                : section.children || [];
              return (
              <div key={section.id} className="footer-nav-col">
                <h3 className="footer-nav-heading">
                  <a href={section.href}>{section.footerHeading}</a>
                </h3>
                <ul className="footer-nav-list">
                  {flatChildren.map((child) => {
                    const label = child.footerLabel || child.label;
                    if (child.openDiceTray) {
                      return (
                        <li key={child.href} className={child.groupStart ? 'menu-group-start' : undefined}>
                          <Link
                            to="/dice"
                            onClick={(e) => {
                              if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                                e.preventDefault();
                                openFloatingDiceTray();
                              }
                            }}
                          >
                            {label}
                          </Link>
                        </li>
                      );
                    }
                    if (typeof child.spaTab === 'string') {
                      return (
                        <li key={child.href} className={child.groupStart ? 'menu-group-start' : undefined}>
                          <Link to={`/${child.spaTab}`}>{label}</Link>
                        </li>
                      );
                    }
                    return (
                      <li key={child.href} className={child.groupStart ? 'menu-group-start' : undefined}>
                        <a href={child.href} download={child.download || undefined}>
                          {label}
                        </a>
                      </li>
                    );
                  })}
                  {section.id === 'machina' && onOpenTutorial && (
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
              );
            })}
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
                <a href="/regulum/about/copyright/" rel="noopener">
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
                <a href="/regulum/about/privacy/">Privacy Policy</a>
                <span aria-hidden="true"> · </span>
                <a href="/regulum/about/terms/">Terms of Service</a>
              </span>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
