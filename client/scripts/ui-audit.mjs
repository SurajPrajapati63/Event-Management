import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CLIENT_URL = process.env.AUDIT_CLIENT_URL || 'http://localhost:5173';
const SUMMIT_ID = process.env.AUDIT_SUMMIT_ID || '';

const argPhase = process.argv.find((a) => a.startsWith('--phase='));
const PHASE = argPhase ? argPhase.split('=')[1] : 'before';
const OUT_ROOT = path.resolve(process.cwd(), 'ui-audit', PHASE);

const VIEWPORTS = [
  { name: '360x740', width: 360, height: 740, isMobile: true },
  { name: '390x844', width: 390, height: 844, isMobile: true },
  { name: '768x1024', width: 768, height: 1024, isMobile: true },
  { name: '1024x768', width: 1024, height: 768, isMobile: false },
  { name: '1280x800', width: 1280, height: 800, isMobile: false },
  { name: '1536x864', width: 1536, height: 864, isMobile: false },
];

const axeSourcePath = path.resolve(process.cwd(), 'node_modules/axe-core/axe.min.js');
const axeSource = await fs.readFile(axeSourcePath, 'utf8');

async function inspectPage(page, { screenId, route, viewport, dark = false }) {
  const consoleErrors = [];
  const failedRequests = [];

  const onConsole = (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  };
  const onPageError = (err) => consoleErrors.push(err.message);
  const onReqFailed = (req) =>
    failedRequests.push(`${req.method()} ${req.url()} (${req.failure()?.errorText || 'failed'})`);

  page.on('console', onConsole);
  page.on('pageerror', onPageError);
  page.on('requestfailed', onReqFailed);

  await page.goto(`${CLIENT_URL}${route}`, { waitUntil: 'networkidle', timeout: 25000 }).catch(() => {});
  await page.evaluate((enableDark) => {
    localStorage.setItem('eh_dark', String(enableDark));
    document.documentElement.classList.toggle('dark', enableDark);
  }, dark);
  await page.waitForTimeout(450);

  // Inject axe-core & run color-contrast + WCAG A/AA audit
  await page.addScriptTag({ content: axeSource });
  const metrics = await page.evaluate(async ({ isMobile }) => {
    const doc = document.documentElement;
    const docOverflow = doc.scrollWidth > doc.clientWidth + 1;
    const vw = window.innerWidth;

    const overflowingElements = [];
    const smallText = [];
    const smallTapTargets = [];

    const allEls = document.querySelectorAll('body *');
    for (const el of allEls) {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;

      if (rect.right > vw + 2) {
        const insideScrollContainer = Boolean(el.closest('.overflow-x-auto, [data-allow-x-scroll]'));
        if (!insideScrollContainer && overflowingElements.length < 10) {
          overflowingElements.push({
            tag: el.tagName.toLowerCase(),
            className: String(el.className || '').slice(0, 60),
            right: Math.round(rect.right),
            viewportWidth: vw,
          });
        }
      }

      // Direct text nodes check for tiny text (< 12px always flagged; < 13px flagged if non-badge)
      const hasDirectText = Array.from(el.childNodes).some(
        (n) => n.nodeType === 3 && n.textContent.trim().length > 0
      );
      if (hasDirectText) {
        const fsPx = parseFloat(style.fontSize);
        if (fsPx < 12 && smallText.length < 15) {
          smallText.push({
            size: fsPx,
            text: el.textContent.trim().slice(0, 40),
            tag: el.tagName.toLowerCase(),
          });
        }
      }

      if (isMobile) {
        const isInteractive = el.matches(
          'button:not([disabled]), a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="tab"]'
        );
        if (isInteractive && (rect.width < 40 || rect.height < 40)) {
          if (smallTapTargets.length < 15) {
            smallTapTargets.push({
              tag: el.tagName.toLowerCase(),
              label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 35),
              width: Math.round(rect.width),
              height: Math.round(rect.height),
            });
          }
        }
      }
    }

    const axeResults = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] },
    });

    const contrastViolations = [];
    const otherAxeViolations = [];
    for (const v of axeResults.violations) {
      if (v.id === 'color-contrast') {
        for (const node of v.nodes.slice(0, 8)) {
          contrastViolations.push({
            target: node.target.join(' '),
            summary: node.failureSummary?.split('\n')[1]?.trim() || node.failureSummary,
          });
        }
      } else {
        otherAxeViolations.push({
          id: v.id,
          impact: v.impact,
          count: v.nodes.length,
          description: v.help,
        });
      }
    }

    return {
      docOverflow,
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      overflowingElements,
      smallText,
      smallTapTargets,
      contrastViolations,
      otherAxeViolations,
    };
  }, { isMobile: viewport.isMobile });

  const shotDir = path.join(OUT_ROOT, viewport.name);
  await fs.mkdir(shotDir, { recursive: true });
  await page.screenshot({
    path: path.join(shotDir, `${screenId}.png`),
    fullPage: true,
  });

  page.off('console', onConsole);
  page.off('pageerror', onPageError);
  page.off('requestfailed', onReqFailed);

  return {
    screenId,
    route,
    viewport: viewport.name,
    dark,
    ...metrics,
    consoleErrors,
    failedRequests,
  };
}

async function loginAndGetStorageState(browser, email, password) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto(`${CLIENT_URL}/login`, { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForFunction(() => !window.location.pathname.includes('/login'), null, {
    timeout: 15000,
  });
  await page.waitForTimeout(300);
  const state = await context.storageState();
  await context.close();
  return state;
}

const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true });
const allFindings = [];

try {
  const orgStorageState = await loginAndGetStorageState(browser, 'demo@eventhub.local', 'DemoPass123!');
  const adminStorageState = await loginAndGetStorageState(browser, 'admin@eventhub.local', 'AdminPass123!');

  for (const vp of VIEWPORTS) {
    const publicContext = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await publicContext.newPage();

    const publicScreens = [
      { id: 'public-home', route: '/' },
      { id: 'public-login', route: '/login' },
      { id: 'public-signup', route: '/signup' },
      { id: 'public-event-open', route: '/event/tech-summit-2026' },
      { id: 'public-event-minimal-not-started', route: '/event/state-not-started' },
      { id: 'public-event-bold-closed', route: '/event/state-closed-manual' },
      { id: 'public-event-sold-out', route: '/event/state-sold-out' },
      { id: 'public-event-long-text', route: '/event/long-text-event' },
      { id: 'public-event-removed-404', route: '/event/removed-event' },
      { id: 'public-confirmation', route: '/registration/EVT-SEED1000' },
      { id: 'error-404', route: '/404' },
      { id: 'error-403', route: '/403' },
    ];

    for (const sc of publicScreens) {
      allFindings.push(await inspectPage(page, { screenId: sc.id, route: sc.route, viewport: vp }));
    }
    await publicContext.close();

    // Authenticated Org screens
    const orgContext = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      storageState: orgStorageState,
    });
    const orgPage = await orgContext.newPage();
    const orgScreens = [
      { id: 'dash-home-light', route: '/dashboard', dark: false },
      { id: 'dash-home-dark', route: '/dashboard', dark: true },
      { id: 'dash-events', route: '/dashboard/events', dark: false },
      { id: 'dash-wizard', route: '/dashboard/events/new', dark: false },
      { id: 'dash-profile', route: '/dashboard/profile', dark: false },
    ];
    if (SUMMIT_ID) {
      orgScreens.push({
        id: 'dash-event-manage',
        route: `/dashboard/events/${SUMMIT_ID}`,
        dark: false,
      });
      orgScreens.push({
        id: 'dash-event-manage-dark',
        route: `/dashboard/events/${SUMMIT_ID}`,
        dark: true,
      });
      orgScreens.push({
        id: 'dash-event-preview',
        route: `/dashboard/events/${SUMMIT_ID}/preview`,
        dark: false,
      });
    }

    for (const sc of orgScreens) {
      allFindings.push(
        await inspectPage(orgPage, { screenId: sc.id, route: sc.route, viewport: vp, dark: sc.dark })
      );
    }

    // Inspect tabs on EventManagePage at 360x740 & 1280x800
    if (SUMMIT_ID && (vp.name === '360x740' || vp.name === '1280x800')) {
      await orgPage.goto(`${CLIENT_URL}/dashboard/events/${SUMMIT_ID}`, { waitUntil: 'networkidle' });
      for (const tabLabel of ['Participants', 'Landing Page', 'Registration Form', 'Tickets', 'Settings']) {
        const tabBtn = orgPage.locator('[role="tab"]', { hasText: tabLabel });
        await tabBtn.click();
        await orgPage.waitForTimeout(400);
        await orgPage.screenshot({
          path: path.join(OUT_ROOT, vp.name, `dash-tab-${tabLabel.toLowerCase().replace(/\s+/g, '-')}.png`),
          fullPage: true,
        });
      }
    }
    await orgContext.close();

    // Admin route
    const adminContext = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      storageState: adminStorageState,
    });
    const adminPage = await adminContext.newPage();
    allFindings.push(await inspectPage(adminPage, { screenId: 'admin-panel', route: '/admin', viewport: vp }));
    await adminContext.close();
  }
} finally {
  await browser.close();
}

await fs.mkdir(OUT_ROOT, { recursive: true });
await fs.writeFile(path.join(OUT_ROOT, 'report.json'), JSON.stringify(allFindings, null, 2));

const summaryLines = [
  `# UI Audit Report (${PHASE})`,
  '',
  '| Screen | Viewport | Overflow | Small Text (<12px) | Small Tap (<40px) | Contrast Issues | Other Axe | Console Errs |',
  '| --- | --- | --- | --- | --- | --- | --- | --- |',
];

for (const f of allFindings) {
  summaryLines.push(
    `| ${f.screenId} | ${f.viewport} | ${f.docOverflow || f.overflowingElements.length > 0 ? 'YES' : 'no'} | ${f.smallText.length} | ${f.smallTapTargets.length} | ${f.contrastViolations.length} | ${f.otherAxeViolations.length} | ${f.consoleErrors.length} |`
  );
}

summaryLines.push('', '## Detailed Issues', '');
for (const f of allFindings) {
  const hasAny =
    f.docOverflow ||
    f.overflowingElements.length ||
    f.smallText.length ||
    f.smallTapTargets.length ||
    f.contrastViolations.length ||
    f.otherAxeViolations.length ||
    f.consoleErrors.length;
  if (!hasAny) continue;
  summaryLines.push(`### ${f.screenId} @ ${f.viewport}`);
  if (f.docOverflow) summaryLines.push(`- **Document Horizontal Overflow**: scrollWidth=${f.scrollWidth}, clientWidth=${f.clientWidth}`);
  if (f.overflowingElements.length) summaryLines.push(`- **Overflowing Elements**: ${JSON.stringify(f.overflowingElements)}`);
  if (f.smallText.length) summaryLines.push(`- **Small Text (<12px)**: ${JSON.stringify(f.smallText)}`);
  if (f.smallTapTargets.length) summaryLines.push(`- **Small Tap Targets (<40px)**: ${JSON.stringify(f.smallTapTargets)}`);
  if (f.contrastViolations.length) summaryLines.push(`- **Contrast Violations**: ${JSON.stringify(f.contrastViolations)}`);
  if (f.otherAxeViolations.length) summaryLines.push(`- **Axe A11y**: ${JSON.stringify(f.otherAxeViolations)}`);
  if (f.consoleErrors.length) summaryLines.push(`- **Console Errors**: ${JSON.stringify(f.consoleErrors)}`);
  summaryLines.push('');
}

await fs.writeFile(path.join(OUT_ROOT, 'report.md'), summaryLines.join('\n'));
console.log(`Audit (${PHASE}) complete: ${allFindings.length} screen/viewport checks written to ${OUT_ROOT}`);
