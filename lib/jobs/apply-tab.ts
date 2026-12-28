// lib/jobs/apply-tab.ts — open an employer's page from a tap that first has to
// ask our server for the link.
//
// Phones block window.open() once the tap that caused it is over, so opening
// the page after the answer arrives often did nothing. The tab is opened
// during the tap instead, then sent to the page.
import { isSafeOpenUrl } from '@/lib/safe-url';

export interface ApplyTab {
  /** Shows the page. False when the address is not one we open. */
  go(url: string | null | undefined): boolean;
  /** Closes the tab again: there is nothing to show. */
  cancel(): void;
}

/** Call directly in a click handler, before any await. */
export function openApplyTab(): ApplyTab {
  const tab = window.open('about:blank', '_blank');
  if (tab) {
    tab.opener = null; // the employer's page must not be able to steer this one
    try {
      tab.document.title = 'Opening the application page';
      tab.document.body.textContent = 'Opening the application page…';
      tab.document.body.style.cssText = 'font:16px system-ui,sans-serif;color:#475569;padding:24px';
    } catch { /* a blank tab is fine too */ }
  }
  const cancel = () => { try { tab?.close(); } catch { /* already gone */ } };
  return {
    go(url) {
      if (!isSafeOpenUrl(url)) { cancel(); return false; }
      if (tab && !tab.closed && !/^mailto:/i.test(url.trim())) {
        tab.location.replace(url);
      } else {
        // An email address needs no tab, and with pop-ups blocked this page
        // is the only place left. Back returns to the job.
        cancel();
        window.location.assign(url);
      }
      return true;
    },
    cancel,
  };
}
