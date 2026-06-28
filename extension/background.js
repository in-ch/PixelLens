// PixelLens background service worker
// Role: 1) Inject/toggle the content script on toolbar click  2) Proxy viewport fitting (window resize)

chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id || !/^https?:|^file:/.test(tab.url || '')) return;
  try {
    // If already injected, just toggle
    await chrome.tabs.sendMessage(tab.id, { type: 'PL_TOGGLE' });
  } catch {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js'],
    });
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // Fetch a Figma frame — the content script can't access api.figma.com directly due to CORS, so the SW proxies it
  if (msg?.type === 'PL_FIGMA_IMPORT') {
    // Errors are returned as codes — the user-facing wording is decided by content's i18n dictionary
    (async () => {
      const { fileKey, nodeId, token } = msg;
      const api = await fetch(
        `https://api.figma.com/v1/images/${encodeURIComponent(fileKey)}?ids=${encodeURIComponent(nodeId)}&format=png&scale=2`,
        { headers: { 'X-Figma-Token': token } }
      );
      if (!api.ok) {
        sendResponse({
          ok: false,
          code: api.status === 403 ? 'token' : api.status === 404 ? 'notfound' : 'api',
          status: api.status,
        });
        return;
      }
      const data = await api.json();
      const url = data.images?.[nodeId];
      if (!url) {
        sendResponse({ ok: false, code: 'nourl', detail: data.err || '' });
        return;
      }
      const img = await fetch(url);
      if (!img.ok) {
        sendResponse({ ok: false, code: 'imgfail', status: img.status });
        return;
      }
      const bytes = new Uint8Array(await img.arrayBuffer());
      let bin = '';
      const CHUNK = 0x8000; // Avoid the String.fromCharCode argument limit
      for (let i = 0; i < bytes.length; i += CHUNK) {
        bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
      }
      sendResponse({ ok: true, dataUrl: 'data:image/png;base64,' + btoa(bin) });
    })().catch((e) => sendResponse({ ok: false, code: 'net', detail: String(e.message || e) }));
    return true;
  }

  // Capture the currently visible tab (including overlays) as PNG — the content script can't read screen pixels directly, so the SW proxies it
  // The activeTab permission is enough (the tab was injected via action click). Right before calling, content briefly hides the PixelLens panel to exclude it from the capture.
  if (msg?.type === 'PL_CAPTURE' && sender.tab) {
    (async () => {
      const dataUrl = await chrome.tabs.captureVisibleTab(sender.tab.windowId, { format: 'png' });
      sendResponse({ ok: true, dataUrl });
    })().catch((e) => sendResponse({ ok: false, error: String(e?.message || e) }));
    return true;
  }

  // Fit the viewport to the mockup resolution — resize the window while compensating for the window chrome (toolbar/border) thickness
  // (There's no extension API to open DevTools, so a window resize achieves the same effect)
  if (msg?.type === 'PL_FIT_VIEWPORT' && sender.tab) {
    (async () => {
      const win = await chrome.windows.get(sender.tab.windowId);
      const frameW = Math.max(0, win.width - msg.innerWidth);
      const update = { state: 'normal', width: Math.max(360, Math.round(msg.targetW + frameW)) };
      if (msg.targetH) {
        const frameH = Math.max(0, win.height - msg.innerHeight);
        update.height = Math.round(msg.targetH + frameH);
      }
      await chrome.windows.update(sender.tab.windowId, update);
      sendResponse({ ok: true });
    })().catch((e) => sendResponse({ ok: false, error: String(e) }));
    return true;
  }
});
