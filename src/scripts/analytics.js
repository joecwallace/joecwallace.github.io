// PostHog, without cookies. It's fetched once the page has finished, and the site doesn't depend on it.
const settings = document.querySelector('meta[name="posthog"]');

// posthog-js's own `respect_dnt` does nothing in cookieless mode, so ask the browser here.
// Old versions of Safari and Edge said it on `window`, and Firefox once said "yes".
const doNotTrack = ['1', 'yes'].includes(navigator.doNotTrack ?? window.doNotTrack);

let posthog;
// The site's own events from before the library arrived.
const waiting = [];

function send(event, properties) {
  if (posthog) posthog.capture(event, properties);
  else waiting.push([event, properties]);
}

async function start() {
  const library = (await import('posthog-js')).posthog;
  library.init(settings.content, {
    api_host: settings.dataset.host,
    defaults: '2026-08-30',
    cookieless_mode: 'always',
    autocapture: true,
    capture_heatmaps: true,
    capture_dead_clicks: true,
    disable_session_recording: true,
    disable_surveys: true,
  });
  posthog = library;
  for (const event of waiting.splice(0)) send(...event);
}

function watch() {
  // A video says it's playing again after each pause: only its start counts. `play` doesn't bubble.
  const started = new WeakSet();
  document.addEventListener(
    'play',
    ({ target }) => {
      const post = target.closest('.player')?.dataset.post;
      if (!post || started.has(target)) return;
      started.add(target);
      send('video played', { post });
    },
    true,
  );

  document.addEventListener('modepick', ({ detail }) => send('mode picked', { mode: detail.mode }));

  const run = () => start().catch(() => {});
  if (document.readyState === 'complete') run();
  else addEventListener('load', run, { once: true });
}

// Only the published site counts. A preview of the same build, on this machine or anywhere else, sends nothing.
if (settings && location.hostname === settings.dataset.site && !doNotTrack) watch();
