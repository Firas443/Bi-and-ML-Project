import { useEffect, useRef } from 'react';

const RENEW_BEFORE = 5 * 60 * 1000;

async function fetchEmbed() {
  const res = await fetch('/api/embed');
  if (res.ok) return res.json();
  const { error } = await res.json().catch(() => ({}));
  throw Object.assign(new Error(error), { code: error ?? 'powerbi_unavailable' });
}

/** The real Power BI report, embedded with the official JavaScript SDK. */
export default function Report({ pageName, onPage, onReady, onProblem }) {
  const box = useRef(null);
  const report = useRef(null);
  const wanted = useRef(pageName);
  const shown = useRef(pageName);

  useEffect(() => {
    let live = true;
    let loaded = false;
    let ready = false;
    let service;
    let expires = 0;
    let renewing = false;
    let fallback;
    const element = box.current;

    const reveal = () => {
      if (!live || ready) return;
      ready = true;
      element.classList.add('revealed');
      onReady(report.current);
    };

    // Checked often instead of one long timer, because browsers suspend timers in sleeping tabs.
    async function renew() {
      if (!loaded || renewing || expires - Date.now() > RENEW_BEFORE) return;
      renewing = true;
      try {
        const next = await fetchEmbed();
        if (!live) return;
        await report.current.setAccessToken(next.token);
        expires = Date.parse(next.expiration);
      } catch (error) {
        if (live && (error.code === 'signed_out' || error.code === 'no_access')) onProblem(error.code);
        else console.error('Token renewal failed, retrying', error);
      } finally {
        renewing = false;
      }
    }
    const timer = setInterval(renew, 30_000);
    document.addEventListener('visibilitychange', renew);

    (async () => {
      const [{ factories, models, service: sdk }, embed] = await Promise.all([import('powerbi-client'), fetchEmbed()]);
      if (!live) return;
      expires = Date.parse(embed.expiration);
      shown.current = wanted.current;
      service = new sdk.Service(factories.hpmFactory, factories.wpmpFactory, factories.routerFactory);
      report.current = service.embed(element, {
        type: 'report',
        id: embed.reportId,
        embedUrl: embed.embedUrl,
        accessToken: embed.token,
        tokenType: models.TokenType.Embed,
        permissions: models.Permissions.Read,
        viewMode: models.ViewMode.View,
        pageName: wanted.current,
        settings: {
          // All pages but one are hidden in the report, so its own tab strip would show a single tab.
          panes: { pageNavigation: { visible: false } },
          localeSettings: { language: 'fr', formatLocale: 'fr-FR' },
        },
      });
      report.current.on('loaded', () => {
        loaded = true;
        if (wanted.current !== shown.current) report.current.setPage(wanted.current).catch(console.error);
        // 'rendered' can be late when a visual fails; never leave the cover on a usable report.
        fallback = setTimeout(reveal, 8000);
      });
      report.current.on('rendered', reveal);
      report.current.on('pageChanged', ({ detail }) => {
        const name = detail.newPage.name;
        const fromReport = name !== wanted.current;
        shown.current = name;
        if (fromReport && ready) onPage(name);
      });
      report.current.on('error', ({ detail }) => {
        console.error('Power BI', detail);
        if (live && !loaded) onProblem('powerbi_unavailable');
      });
    })().catch((error) => {
      console.error(error);
      if (live) onProblem(error.code ?? 'powerbi_unavailable');
    });

    return () => {
      live = false;
      clearInterval(timer);
      clearTimeout(fallback);
      document.removeEventListener('visibilitychange', renew);
      service?.reset(element);
      onReady(null);
    };
  }, [onPage, onReady, onProblem]);

  useEffect(() => {
    wanted.current = pageName;
    if (shown.current !== pageName && box.current.classList.contains('revealed')) {
      report.current.setPage(pageName).catch(console.error);
    }
  }, [pageName]);

  return <div ref={box} className="report" />;
}
