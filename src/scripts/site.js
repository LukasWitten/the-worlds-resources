/**
 * Runs on every page: mobile menu and (on the live site only) page-view statistics.
 */

import { inject as injectAnalytics } from '@vercel/analytics';

// Cookieless page-view statistics (Vercel Web Analytics), only on the live site:
// local development and preview deployments are not counted.
const PRODUCTION_HOSTS = new Set(['www.theworldsresources.org', 'theworldsresources.org']);
if (PRODUCTION_HOSTS.has(window.location.hostname)) {
  injectAnalytics({ mode: 'production' });
}

const menuButton = document.getElementById('mobile-menu-btn');
const menu = document.getElementById('mobile-menu');
menuButton?.addEventListener('click', () => {
  const open = menu.classList.toggle('hidden') === false;
  menuButton.setAttribute('aria-expanded', String(open));
});

// Feedback of the copy buttons in the page language (/de/ pages: German)
const COPY_TEXT = document.documentElement.lang === 'de'
  ? { done: 'Kopiert', failed: 'Bitte markieren und kopieren' }
  : { done: 'Copied', failed: 'Select and copy' };

// Copy buttons (e.g. "Cite this page"): hidden until JavaScript can use the clipboard
document.querySelectorAll('[data-copy]').forEach(button => {
  if (!navigator.clipboard) return;
  button.classList.remove('hidden');
  const label = button.textContent;
  button.addEventListener('click', async () => {
    const text = document.getElementById(button.dataset.copy)?.textContent.trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = COPY_TEXT.done;
    } catch {
      button.textContent = COPY_TEXT.failed;
    }
    setTimeout(() => { button.textContent = label; }, 2000);
  });
});

// "Copy link" buttons with the text in an attribute
document.querySelectorAll('[data-copy-text]').forEach(button => {
  if (!navigator.clipboard) return;
  button.closest('[data-copy-item]')?.classList.remove('hidden');
  const label = button.textContent;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copyText);
      button.textContent = COPY_TEXT.done;
    } catch {
      button.textContent = COPY_TEXT.failed;
    }
    setTimeout(() => { button.textContent = label; }, 2000);
  });
});

// "Share…": the device's own share sheet (phones, some browsers)
document.querySelectorAll('[data-web-share]').forEach(button => {
  if (!navigator.share) return;
  button.closest('[data-web-share-item]')?.classList.remove('hidden');
  button.addEventListener('click', () => {
    navigator.share({ title: button.dataset.shareTitle, url: button.dataset.shareUrl }).catch(() => {});
  });
});
