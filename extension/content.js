// PixelLens content script — Shadow DOM panel + document-coordinate overlay
(() => {
  'use strict';

  // Re-injection guard: toggle a live instance; clean up and re-init an orphaned old instance left by an extension reload
  if (window.__pixelLens) {
    if (window.__pixelLens.alive?.()) { window.__pixelLens.toggle(); return; }
    window.__pixelLens.destroy?.();
  }

  // A single store shared by all tabs and sites — the same layers open in any tab
  const STORAGE_KEY = 'pl:shared';
  const INSTANCE_ID = 'i' + Date.now() + Math.random().toString(36).slice(2, 6); // prevents self-write echo
  const Z = 2147483640;

  // ───────────────────────── i18n (default: English) ─────────────────────────
  const I18N = {
    en: {
      langName: 'English', langPrefix: 'Language',
      tabOverlay: 'Overlay', tabMeasure: 'Measure',
      layers: 'Layers ({n})', pasteHint: 'paste (⌘V) supported', addHero: 'drag or ⌘V',
      figmaDesc: 'Issue a token in Figma Settings → Security, save it here, then paste a frame link to import.',
      figmaSave: 'Save', figmaPlaceholderSaved: 'Saved — enter a new token to replace',
      opacity: 'Opacity', posScale: 'Position & Scale',
      fitTitle: 'Fit window width to the design (manual)', fieldScale: 'Scale %',
      dpadUp: 'Move up (⇧ 10px)', dpadDown: 'Move down (⇧ 10px)',
      dpadLeft: 'Move left (⇧ 10px)', dpadRight: 'Move right (⇧ 10px)',
      dpadReset: 'Reset position (0, 0)',
      blend: 'Blend mode',
      diffTitle: 'Difference — matching areas turn black, differences glow',
      onionTitle: 'Onion Skin — blink between design and page',
      tgDrag: 'Drag move', tgDragTitle: 'When on, drag the overlay directly (page clicks are blocked)',
      tgInvert: 'Invert', tgHide: 'Hide',
      tgFixed: 'Fixed', tgFixedTitle: 'Pin the overlay to the screen (position: fixed) so it stays put while the page scrolls',
      measureDist: 'Measure', eyedrop: 'Eyedropper',
      domWatch: 'DOM change highlight',
      domWatchTitle: 'Flash a box on elements whose style/class changes or that get added — handy while tuning CSS',
      measureHint: 'Click two points on the page to show the distance (px). <kbd>Esc</kbd> to exit.<br>The eyedropper picks a color anywhere on screen and copies its HEX.',
      pickedColor: 'Picked color', pickedNoteInit: 'click the eyedropper to pick',
      recent: 'Recent measurements', recentEmpty: 'No measurements yet',
      menuTheme: '☾ Toggle theme', menuFigma: '◇ Figma token', menuTitle: 'Menu',
      collapseTitle: 'Collapse to mini toolbar', closeTitle: 'Close panel (reopen via toolbar icon)',
      dragChipTitle: 'Drag mode — move the overlay directly',
      expandTitle: 'Expand panel', miniHideTitle: 'Toggle hide (H)', miniDiffTitle: 'Toggle Difference (D)',
      miniOpTitle: 'Scroll to change opacity', miniDragTitle: 'Toggle drag move',
      cardTitle: 'Click: select/deselect · Drag: reorder', nameTitle: 'Double-click: rename',
      delTitle: 'Delete layer', renameAria: 'Rename layer', pastedName: 'Pasted image',
      loadingDefault: 'Importing from Figma…', loadingNamed: 'Importing {name}…',
      figmaAdded: 'Figma design added', figmaFailPrefix: 'Figma failed: ',
      figmaNeedToken: 'Figma token required — save it to continue the import',
      figmaTokenSaved: 'Figma token saved',
      figmaNodeId: 'A Figma frame link with node-id is required',
      figmaReload: 'Reload the extension (chrome://extensions ↻)', figmaImportFail: 'Import failed',
      errToken: 'Invalid token (403)', errNotFound: 'File not found — check access (404)',
      errApi: 'Figma API error {status}', errNoUrl: 'Could not render that node-id',
      errImgFail: 'Image download failed ({status})', errNet: 'Network error: {detail}',
      fitDone: 'Viewport fitted to {w}px', fitShort: 'Viewport {cur}px — screen limit, target {w}px',
      eyedropUnsupported: 'EyeDropper not supported in this browser',
      copied: 'Copied to clipboard', copyFail: 'Copy failed — copy manually', canceled: 'Canceled',
      mcpBtn: 'Copy context for Claude',
      mcpTitle: 'Save a screenshot of the overlaid comparison and copy the current screen metrics — attach the image to Claude and paste to align pixels',
      mcpCopied: 'Copied!', mcpCopyFail: 'Failed',
      mcpShotOk: 'Copied + saved!', mcpShotFail: 'Screenshot failed',
    },
    ko: {
      langName: 'Korean', langPrefix: 'Language',
      tabOverlay: 'Overlay', tabMeasure: 'Measure',
      layers: 'Layers ({n})', pasteHint: 'paste (⌘V) supported', addHero: 'drag or ⌘V',
      figmaDesc: 'Issue a token in Figma Settings → Security, save it here, then paste a frame link to import.',
      figmaSave: 'Save', figmaPlaceholderSaved: 'Saved — enter a new token to replace',
      opacity: 'Opacity', posScale: 'Position & Scale',
      fitTitle: 'Fit window width to the design (manual)', fieldScale: 'Scale %',
      dpadUp: 'Move up (⇧ 10px)', dpadDown: 'Move down (⇧ 10px)',
      dpadLeft: 'Move left (⇧ 10px)', dpadRight: 'Move right (⇧ 10px)',
      dpadReset: 'Reset position (0, 0)',
      blend: 'Blend mode',
      diffTitle: 'Difference — matching areas turn black, differences glow',
      onionTitle: 'Onion Skin — blink between design and page',
      tgDrag: 'Drag move', tgDragTitle: 'When on, drag the overlay directly (page clicks are blocked)',
      tgInvert: 'Invert', tgHide: 'Hide',
      tgFixed: 'Fixed', tgFixedTitle: 'Pin the overlay to the screen (position: fixed) so it stays put while the page scrolls',
      measureDist: 'Measure', eyedrop: 'Eyedropper',
      domWatch: 'DOM change highlight',
      domWatchTitle: 'Flash a box on elements whose style/class changes or that get added — handy while tuning CSS',
      measureHint: 'Click two points on the page to show the distance (px). <kbd>Esc</kbd> to exit.<br>The eyedropper picks a color anywhere on screen and copies its HEX.',
      pickedColor: 'Picked color', pickedNoteInit: 'click the eyedropper to pick',
      recent: 'Recent measurements', recentEmpty: 'No measurements yet',
      menuTheme: '☾ Toggle theme', menuFigma: '◇ Figma token', menuTitle: 'Menu',
      collapseTitle: 'Collapse to mini toolbar', closeTitle: 'Close panel (reopen via toolbar icon)',
      dragChipTitle: 'Drag mode — move the overlay directly',
      expandTitle: 'Expand panel', miniHideTitle: 'Toggle hide (H)', miniDiffTitle: 'Toggle Difference (D)',
      miniOpTitle: 'Scroll to change opacity', miniDragTitle: 'Toggle drag move',
      cardTitle: 'Click: select/deselect · Drag: reorder', nameTitle: 'Double-click: rename',
      delTitle: 'Delete layer', renameAria: 'Rename layer', pastedName: 'Pasted image',
      loadingDefault: 'Importing from Figma…', loadingNamed: 'Importing {name}…',
      figmaAdded: 'Figma design added', figmaFailPrefix: 'Figma failed: ',
      figmaNeedToken: 'Figma token required — save it to continue the import',
      figmaTokenSaved: 'Figma token saved',
      figmaNodeId: 'A Figma frame link with node-id is required',
      figmaReload: 'Reload the extension (chrome://extensions ↻)', figmaImportFail: 'Import failed',
      errToken: 'Invalid token (403)', errNotFound: 'File not found — check access (404)',
      errApi: 'Figma API error {status}', errNoUrl: 'Could not render that node-id',
      errImgFail: 'Image download failed ({status})', errNet: 'Network error: {detail}',
      fitDone: 'Viewport fitted to {w}px', fitShort: 'Viewport {cur}px — screen limit, target {w}px',
      eyedropUnsupported: 'EyeDropper not supported in this browser',
      copied: 'Copied to clipboard', copyFail: 'Copy failed — copy manually', canceled: 'Canceled',
      mcpBtn: 'Copy context for Claude',
      mcpTitle: 'Save a screenshot of the overlaid comparison and copy the current screen metrics — attach the image to Claude and paste to align pixels',
      mcpCopied: 'Copied!', mcpCopyFail: 'Failed',
      mcpShotOk: 'Copied + saved!', mcpShotFail: 'Screenshot failed',
    },
    ja: {
      langName: '日本語', langPrefix: '言語',
      tabOverlay: 'オーバーレイ', tabMeasure: '計測',
      layers: 'レイヤー ({n})', pasteHint: '貼り付け (⌘V) 対応', addHero: 'ドラッグ または ⌘V',
      figmaDesc: 'Figmaの設定 → Securityでトークンを発行して保存すると、フレームリンクの貼り付けでデザインを取得できます。',
      figmaSave: '保存', figmaPlaceholderSaved: '保存済み — 新しいトークンで置き換え',
      opacity: '不透明度', posScale: '位置 & 倍率',
      fitTitle: 'ウィンドウ幅をデザインに合わせる (手動)', fieldScale: '倍率 %',
      dpadUp: '上へ移動 (⇧ 10px)', dpadDown: '下へ移動 (⇧ 10px)',
      dpadLeft: '左へ移動 (⇧ 10px)', dpadRight: '右へ移動 (⇧ 10px)',
      dpadReset: '位置をリセット (0, 0)',
      blend: 'ブレンドモード',
      diffTitle: 'Difference — 一致部分は黒く、差分だけ明るく表示',
      onionTitle: 'Onion Skin — デザインとページを点滅比較',
      tgDrag: 'ドラッグ移動', tgDragTitle: 'オンにするとオーバーレイを直接ドラッグ (ページクリックは遮断)',
      tgInvert: '反転', tgHide: '非表示',
      tgFixed: '固定', tgFixedTitle: 'オーバーレイを画面に固定(position: fixed) — ページをスクロールしてもデザインがその場に留まります',
      measureDist: '距離計測', eyedrop: 'スポイト',
      domWatch: 'DOM変更ハイライト',
      domWatchTitle: 'style/classが変化したり新しく追加された要素にボックスを点滅表示 — CSS調整時に便利',
      measureHint: 'ページ上で2点をクリックすると距離 (px) を表示します。<kbd>Esc</kbd>で終了。<br>スポイトは画面上のどこからでも色を抽出してHEXをコピーします。',
      pickedColor: '抽出した色', pickedNoteInit: 'スポイトを押して抽出',
      recent: '最近の計測', recentEmpty: '計測履歴はまだありません',
      menuTheme: '☾ テーマ切替', menuFigma: '◇ Figmaトークン設定', menuTitle: 'メニュー',
      collapseTitle: 'ミニツールバーに折りたたむ', closeTitle: 'パネルを閉じる (ツールバーアイコンで再表示)',
      dragChipTitle: 'ドラッグモード — オーバーレイを直接移動できます',
      expandTitle: 'パネルを開く', miniHideTitle: '非表示の切替 (H)', miniDiffTitle: 'Differenceの切替 (D)',
      miniOpTitle: 'ホイールで不透明度を調整', miniDragTitle: 'ドラッグ移動の切替',
      cardTitle: 'クリック: 選択/解除 · ドラッグ: 並べ替え', nameTitle: 'ダブルクリック: 名前を変更',
      delTitle: 'レイヤーを削除', renameAria: 'レイヤー名を変更', pastedName: '貼り付け画像',
      loadingDefault: 'Figmaから取得中…', loadingNamed: '{name} を取得中…',
      figmaAdded: 'Figmaデザインを追加しました', figmaFailPrefix: 'Figma失敗: ',
      figmaNeedToken: 'Figmaトークンが必要です — 保存すると取得を続行します',
      figmaTokenSaved: 'Figmaトークンを保存しました',
      figmaNodeId: 'node-idを含むFigmaフレームリンクが必要です',
      figmaReload: '拡張機能を再読み込みしてください (chrome://extensions ↻)', figmaImportFail: '取得に失敗しました',
      errToken: 'トークンが無効です (403)', errNotFound: 'ファイルが見つかりません — 閲覧権限を確認 (404)',
      errApi: 'Figma APIエラー {status}', errNoUrl: 'そのnode-idの画像を生成できません',
      errImgFail: '画像のダウンロードに失敗 ({status})', errNet: 'ネットワークエラー: {detail}',
      fitDone: 'ビューポートを{w}pxに調整しました', fitShort: 'ビューポート{cur}px — 画面の上限により{w}px未達',
      eyedropUnsupported: 'このブラウザはEyeDropper非対応です',
      copied: 'クリップボードにコピーしました', copyFail: 'コピー失敗 — 手動でコピーしてください', canceled: 'キャンセルしました',
      mcpBtn: 'Claude用に画面情報をコピー',
      mcpTitle: 'オーバーレイ比較画面のスクリーンショットを保存し、数値をコピー — 画像をClaudeに添付して貼り付け、ピクセルを合わせます',
      mcpCopied: 'コピー完了!', mcpCopyFail: '失敗',
      mcpShotOk: 'コピー+保存!', mcpShotFail: 'スクショ失敗',
    },
  };
  const LANG_ORDER = ['en', 'ko', 'ja'];
  const t = (key, vars) => {
    const s = (I18N[st.lang] || I18N.en)[key] ?? I18N.en[key] ?? key;
    return vars ? s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? '')) : s;
  };

  // On language change, refresh all static text, tooltips, and placeholders (dictionary values are our own constants, so innerHTML is safe)
  function applyI18n() {
    shadow.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    shadow.querySelectorAll('[data-i18n-html]').forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
    shadow.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
    $('#langBtn').textContent = `🌐 ${t('langPrefix')}: ${t('langName')}`;
    if (!$('#figmaTokenInput').value) $('#figmaTokenInput').placeholder = 'figd_...';
    renderLayers(); // refresh card titles, chip text, and layer count
  }

  // ───────────────────────── State ─────────────────────────
  const st = {
    layers: [],      // {id, name, dataUrl, w, h, bp, x, y, scale, opacity}
    activeId: null,
    blend: 'normal', // normal | diff | onion
    hidden: false,
    drag: false,
    invert: false,
    fixed: false,    // when on, pin the overlay to the screen (position: fixed) — it stays put instead of scrolling with the page
    theme: 'dark',
    lang: 'en',      // English by default — switch en/ko/ja from the ⋯ menu
  };
  // The design is centered within the viewport width by default (x=0 = center) — fit-to-window (⤢) is a manual option
  let opBeforeDiff = null;
  let visible = true;      // × close state — when false, the overlay, global shortcuts, and paste are all disabled
  const ac = new AbortController(); // on destroy, removes all window-level listeners (paste/keydown/click) at once

  const activeLayer = () => st.layers.find((l) => l.id === st.activeId) || null;

  let saveTimer = null;
  let applyingExternal = false; // prevents re-saving (echo loop) while applying a change from another tab
  function save() {
    if (applyingExternal) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      // Ignore the deferred save of an orphaned instance invalidated by a reload — chrome.* access throws synchronously
      // ('Extension context invalidated'). .catch() only catches Promise rejections, so guard with try/catch too.
      if (!chrome.runtime?.id) return;
      try {
        // diff mode is a temporary opacity-100 state, so on save demote it to normal + the original opacity
        const snapshot = { ...st, writer: INSTANCE_ID };
        if (snapshot.blend === 'diff') {
          snapshot.blend = 'normal';
          if (opBeforeDiff !== null) {
            snapshot.layers = st.layers.map((l) =>
              l.id === st.activeId ? { ...l, opacity: opBeforeDiff } : l);
          }
        }
        chrome.storage.local.set({ [STORAGE_KEY]: snapshot }).catch(() => {});
      } catch { /* invalidated, etc. — ignore */ }
    }, 400);
  }

  // Real-time sync across tabs — adding/moving/deleting a layer in another tab is reflected immediately
  const onStorageChanged = (changes, area) => {
    if (area !== 'local' || !changes[STORAGE_KEY]) return;
    const nv = changes[STORAGE_KEY].newValue;
    if (!nv || nv.writer === INSTANCE_ID) return; // ignore the echo of a change I wrote
    applyingExternal = true;
    try {
      st.layers = Array.isArray(nv.layers) ? nv.layers : [];
      // Fall back only when my active layer is gone — each tab may be viewing a different layer
      if (st.activeId !== null && !st.layers.some((l) => l.id === st.activeId)) {
        st.activeId = st.layers[0]?.id || null;
      }
      renderLayers();
      render();
    } finally {
      applyingExternal = false;
    }
  };
  chrome.storage.onChanged.addListener(onStorageChanged);

  // ───────────────────────── Page-level overlay (document coordinates) ─────────────────────────
  const pageStyle = document.createElement('style');
  pageStyle.textContent = `
    /* A "band" the same width as the viewport — the design is horizontally centered within it at its original size */
    #__pixellens-overlay { position: absolute; top: 0; left: 0; right: 0; z-index: ${Z}; pointer-events: none;
                           margin: 0 !important; padding: 0 !important; }
    /* Protect the design's original size from page CSS resets (img{max-width:100%}, etc.) + center it */
    #__pixellens-overlay img { display: block; max-width: none !important; max-height: none !important;
                               min-width: 0 !important; min-height: 0 !important;
                               margin: 0 auto !important; padding: 0 !important; border: 0 !important; }
    #__pixellens-overlay.pl-diff { mix-blend-mode: difference; }
    #__pixellens-overlay.pl-onion { animation: __pl-onion 1s steps(1) infinite; }
    @keyframes __pl-onion { 0%, 49% { opacity: var(--pl-ov-op, .5); } 50%, 100% { opacity: 0; } }
    /* DOM change highlight — briefly box an element when its style/class changes or a node is added */
    #__pixellens-hilite { position: absolute; top: 0; left: 0; z-index: ${Z + 1}; pointer-events: none;
                          margin: 0 !important; padding: 0 !important; }
    #__pixellens-hilite .pl-hl {
      position: absolute; box-sizing: border-box;
      border: 2px solid #ff5c7a; border-radius: 2px; background: rgba(255,92,122,.10);
      box-shadow: 0 0 0 1px rgba(255,255,255,.45); transition: opacity .4s ease; opacity: 1;
    }
    #__pixellens-hilite .pl-hl-tag {
      position: absolute; top: -15px; left: -2px; white-space: nowrap;
      font: 700 9px/1.5 -apple-system, sans-serif; color: #fff;
      background: #ff5c7a; padding: 0 4px; border-radius: 3px 3px 3px 0;
    }
  `;
  document.documentElement.appendChild(pageStyle);

  const ovHost = document.createElement('div');
  ovHost.id = '__pixellens-overlay';
  const ovImg = document.createElement('img');
  ovImg.alt = '';
  ovHost.appendChild(ovImg);
  document.documentElement.appendChild(ovHost);

  // Container for the DOM change highlight boxes (toggled on/off from the Measure tab)
  const hiliteHost = document.createElement('div');
  hiliteHost.id = '__pixellens-hilite';
  document.documentElement.appendChild(hiliteHost);

  // ───────────────────────── Panel (Shadow DOM — isolated from page CSS) ─────────────────────────
  const hostEl = document.createElement('div');
  hostEl.id = '__pixellens-host';
  hostEl.style.cssText = `all: initial; position: fixed; z-index: ${Z + 2};`;
  const shadow = hostEl.attachShadow({ mode: 'open' });
  document.documentElement.appendChild(hostEl);

  shadow.innerHTML = `
<style>
  :host {
    --pl-bg: #16181d; --pl-surface: #1e2128; --pl-surface-2: #262a33; --pl-border: #343945;
    --pl-text: #e8eaef; --pl-text-dim: #9aa1ae;
    --pl-accent: #4f7cff; --pl-accent-soft: rgba(79,124,255,.16); --pl-accent-text: #8aa6ff;
    --pl-success: #3ecf8e; --pl-success-text: #3ecf8e; --pl-danger: #ff5c7a;
    --pl-header: #1b1e25;
  }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  #panel, #miniBar {
    font-family: -apple-system, "Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif;
  }
  #panel {
    position: fixed; top: 24px; right: 24px; width: 296px;
    background: var(--pl-bg); color: var(--pl-text);
    border: 1px solid var(--pl-border); border-radius: 12px;
    box-shadow: 0 16px 48px rgba(0,0,0,.35);
    font-size: 13px; user-select: none; overflow: hidden;
  }
  #panel.light, #miniBar.light {
    --pl-bg: #fff; --pl-surface: #f3f4f7; --pl-surface-2: #e8eaf0; --pl-border: #d9dce3;
    --pl-text: #1c1e24; --pl-text-dim: #6b7280; --pl-accent-soft: rgba(79,124,255,.12);
    --pl-accent-text: #3b63d9; --pl-header: #fafbfd; --pl-success-text: #1d9e66;
  }
  .panel-header {
    display: flex; align-items: center; gap: 6px; padding: 12px 14px; cursor: grab;
    background: linear-gradient(180deg, var(--pl-header), var(--pl-bg));
    border-bottom: 1px solid var(--pl-border);
  }
  .panel-header:active { cursor: grabbing; }
  .brand-dot {
    width: 22px; height: 22px; border-radius: 8px; flex: none;
    background: conic-gradient(from 200deg, #4f7cff, #9b6bff, #4f7cff);
    display: grid; place-items: center; font-size: 11px; font-weight: 900; color: #fff;
  }
  .panel-title {
    font-weight: 700; font-size: 13px; letter-spacing: -.2px; margin-right: auto;
    min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .mode-chip {
    font-size: 11px; font-weight: 700; white-space: nowrap; flex: none;
    background: rgba(62,207,142,.15); color: var(--pl-success-text);
    padding: 3px 7px; border-radius: 999px; display: none;
  }
  .mode-chip.on { display: inline-block; }
  .icon-btn {
    width: 24px; height: 24px; border: none; border-radius: 8px; flex: none;
    background: transparent; color: var(--pl-text-dim); cursor: pointer;
    display: grid; place-items: center; font-size: 13px; font-family: inherit;
  }
  .icon-btn:hover { background: var(--pl-surface-2); color: var(--pl-text); }
  .icon-btn[aria-pressed="true"] {
    background: var(--pl-accent-soft); color: var(--pl-accent-text);
    box-shadow: inset 0 0 0 1px var(--pl-accent);
  }
  #miniDrag[aria-pressed="true"] {
    background: rgba(62,207,142,.15); color: var(--pl-success-text);
    box-shadow: inset 0 0 0 1px var(--pl-success);
  }
  .icon-btn[aria-expanded="true"] { background: var(--pl-surface-2); color: var(--pl-text); }

  .popover {
    position: absolute; top: 46px; right: 10px; width: 226px; z-index: 5;
    background: var(--pl-surface); border: 1px solid var(--pl-border); border-radius: 8px;
    box-shadow: 0 12px 32px rgba(0,0,0,.4); padding: 10px;
    font-size: 11px; color: var(--pl-text-dim); line-height: 1.9; display: none;
  }
  .popover.show { display: block; }
  .menu-item {
    display: flex; width: 100%; gap: 8px; align-items: center; padding: 7px 8px;
    border: none; background: transparent; color: var(--pl-text);
    font-family: inherit; font-size: 12px; border-radius: 4px; cursor: pointer; text-align: left;
  }
  .menu-item:hover { background: var(--pl-surface-2); }
  kbd {
    background: var(--pl-surface-2); border: 1px solid var(--pl-border); border-radius: 4px;
    padding: 0 5px; font-size: 10px; font-family: inherit; color: var(--pl-text);
  }

  .tabs { display: flex; padding: 8px 10px 0; gap: 4px; }
  .tab {
    flex: 1; border: none; background: transparent; color: var(--pl-text-dim);
    font-size: 12px; font-weight: 600; padding: 8px 0 9px; cursor: pointer;
    border-radius: 8px 8px 0 0; border-bottom: 2px solid transparent; font-family: inherit;
  }
  .tab.active { color: var(--pl-text); border-bottom-color: var(--pl-accent); }
  .tab:hover:not(.active) { color: var(--pl-text); }

  .panel-body { padding: 14px; display: grid; gap: 14px; }
  .section-label {
    font-size: 11px; font-weight: 700; color: var(--pl-text-dim);
    text-transform: uppercase; letter-spacing: .6px; margin-bottom: 8px;
    display: flex; justify-content: space-between; align-items: center;
  }
  .control-val { color: var(--pl-accent-text); font-weight: 700; font-variant-numeric: tabular-nums; text-transform: none; }

  /* Layers are unlimited — only 3 rows (card 93px×3 + gaps) are visible, the rest scroll */
  .layer-grid {
    display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
    max-height: 313px; overflow-y: auto; padding: 3px; /* so the focus ring isn't clipped at the edge */
  }
  .layer-grid::-webkit-scrollbar { width: 8px; }
  .layer-grid::-webkit-scrollbar-thumb { background: var(--pl-border); border-radius: 4px; }
  .layer-grid::-webkit-scrollbar-track { background: transparent; }
  .layer-card {
    position: relative; border: 2px solid var(--pl-border); border-radius: 12px;
    overflow: hidden; cursor: pointer; background: var(--pl-surface);
    padding: 0; font-family: inherit; text-align: left;
  }
  .layer-card .layer-thumb { display: block; height: 64px; background-size: cover; background-position: top left; }
  .layer-card .layer-name {
    display: block; padding: 6px 8px; font-size: 11px; font-weight: 700;
    color: var(--pl-text-dim); background: var(--pl-surface-2);
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .layer-rename {
    display: block; width: 100%; padding: 5px 8px; font-size: 11px; font-weight: 700;
    color: var(--pl-text); background: var(--pl-surface-2);
    border: none; outline: 2px solid var(--pl-accent); outline-offset: -2px;
    font-family: inherit; box-sizing: border-box;
  }
  /* Drag-reorder feedback — only the card being held goes semi-transparent (no drop-position border shown) */
  .layer-card.dragging { opacity: .4; }
  .figma-input {
    flex: 1; min-width: 0; padding: 5px 8px; font-size: 11px;
    color: var(--pl-text); background: var(--pl-surface-2);
    border: 1px solid var(--pl-border); border-radius: 6px;
    font-family: inherit; outline: none;
  }
  .figma-input:focus { border-color: var(--pl-accent); }
  /* Figma import progress indicator — a spinner card in the layer slot */
  .layer-loading {
    display: grid; place-items: center; align-content: center; gap: 8px; min-height: 96px;
    border: 2px dashed var(--pl-accent); border-radius: 12px;
    background: var(--pl-accent-soft); color: var(--pl-accent-text);
    font-size: 11px; font-weight: 600; text-align: center; padding: 8px;
  }
  .layer-loading .spinner {
    width: 18px; height: 18px; border-radius: 50%;
    border: 2px solid transparent; border-top-color: var(--pl-accent); border-right-color: var(--pl-accent);
    animation: pl-spin .7s linear infinite;
  }
  @keyframes pl-spin { to { transform: rotate(360deg); } }
  .layer-loading .loading-label {
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%;
  }
  .layer-card:focus-visible { outline: 2px solid var(--pl-accent); outline-offset: 1px; }
  .layer-card.active { border-color: var(--pl-accent); }
  .layer-card.active .layer-name { background: var(--pl-accent-soft); color: var(--pl-accent-text); }
  .layer-del {
    position: absolute; top: 4px; left: 4px; width: 18px; height: 18px;
    border-radius: 4px; background: rgba(0,0,0,.55); color: #fff;
    display: none; place-items: center; font-size: 12px; line-height: 1; cursor: pointer;
    border: none; font-family: inherit; padding: 0;
  }
  .layer-card:hover .layer-del { display: grid; }
  .layer-del:hover { background: var(--pl-danger); }
  .layer-add {
    display: grid; place-items: center; align-content: center; gap: 4px; min-height: 96px;
    border: 2px dashed var(--pl-border); border-radius: 12px; background: transparent;
    color: var(--pl-text-dim); font-size: 11px; font-weight: 600;
    cursor: pointer; font-family: inherit; padding: 8px; text-align: center;
  }
  .layer-add .plus { font-size: 20px; line-height: 1; }
  .layer-add:hover, .layer-add.dragover { border-color: var(--pl-accent); color: var(--pl-accent-text); }
  .layer-add.hero { grid-column: 1 / -1; min-height: 140px; font-size: 12px; }

  input[type="range"] {
    -webkit-appearance: none; width: 100%; height: 4px; border-radius: 99px;
    background: linear-gradient(90deg, var(--pl-accent) var(--fill,50%), var(--pl-surface-2) var(--fill,50%));
    cursor: pointer;
  }
  input[type="range"]::-webkit-slider-thumb {
    -webkit-appearance: none; width: 15px; height: 15px; border-radius: 50%;
    background: #fff; border: 3px solid var(--pl-accent); box-shadow: 0 2px 6px rgba(0,0,0,.4);
  }
  .control-row { display: grid; gap: 7px; }

  .pos-row { display: flex; gap: 10px; align-items: center; }
  .pos-fields { flex: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .field { background: var(--pl-surface); border: 1px solid var(--pl-border); border-radius: 8px; padding: 6px 9px; }
  .field label { display: block; font-size: 10px; color: var(--pl-text-dim); font-weight: 700; }
  .field input {
    width: 100%; border: none; background: transparent; color: var(--pl-text);
    font-size: 13px; font-weight: 600; outline: none; font-variant-numeric: tabular-nums; font-family: inherit;
  }
  .dpad { display: grid; grid-template-columns: repeat(3, 26px); grid-auto-rows: 26px; gap: 4px; flex: none; }
  .dpad-btn {
    border: 1px solid var(--pl-border); background: var(--pl-surface); color: var(--pl-text);
    border-radius: 8px; cursor: pointer; font-size: 12px; font-family: inherit;
  }
  .dpad-btn:hover { border-color: var(--pl-accent); color: var(--pl-accent-text); }

  .seg { display: flex; background: var(--pl-surface); border: 1px solid var(--pl-border); border-radius: 8px; padding: 3px; gap: 3px; }
  .seg button {
    flex: 1; border: none; background: transparent; color: var(--pl-text-dim);
    font-size: 11px; font-weight: 600; padding: 7px 0; border-radius: 4px; cursor: pointer; font-family: inherit;
  }
  .seg button.active { background: var(--pl-accent-soft); color: var(--pl-accent-text); box-shadow: inset 0 0 0 1px var(--pl-accent); }

  .toggle-row { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; }
  .toggle {
    display: flex; gap: 5px; align-items: center; justify-content: center; padding: 8px 4px;
    background: var(--pl-surface); border: 1px solid var(--pl-border); border-radius: 8px;
    color: var(--pl-text-dim); cursor: pointer; font-size: 11px; font-weight: 600; font-family: inherit;
  }
  .toggle:focus-visible { outline: 2px solid var(--pl-accent); outline-offset: 1px; }
  .toggle .t-ico { font-size: 13px; }
  .toggle.on { border-color: var(--pl-accent); color: var(--pl-accent-text); background: var(--pl-accent-soft); }

  .hotspot-item {
    display: flex; align-items: center; gap: 9px; padding: 8px 10px;
    background: var(--pl-surface); border: 1px solid var(--pl-border);
    border-radius: 8px; font-size: 12px; margin-bottom: 6px;
  }
  .hot-dot { width: 8px; height: 8px; border-radius: 50%; flex: none; }
  .hotspot-item .where { color: var(--pl-text-dim); margin-left: auto; font-size: 11px; }
  .result-val { margin-left: auto; color: var(--pl-text); font-weight: 700; font-size: 12px; font-variant-numeric: tabular-nums; }
  .legend { font-size: 10px; color: var(--pl-text-dim); margin-top: 2px; }
  .shortcut-hint {
    font-size: 11px; color: var(--pl-text-dim); line-height: 1.7;
    background: var(--pl-surface); border-radius: 8px; padding: 10px 12px;
  }
  .disabled-section { opacity: .35; }
  .hidden { display: none !important; }

  /* MCP — button (at the very bottom of the panel) that copies the current screen metrics to the clipboard for pasting into Claude */
  .panel-footer { padding: 12px 14px; border-top: 1px solid var(--pl-border); background: var(--pl-header); }
  .mcp-btn {
    display: flex; align-items: center; justify-content: center; gap: 7px; width: 100%;
    padding: 10px; border-radius: 10px; cursor: pointer; font-family: inherit;
    font-size: 12px; font-weight: 700; line-height: 1;
    background: var(--pl-accent-soft); color: var(--pl-accent-text);
    border: 1px solid var(--pl-accent);
  }
  .mcp-btn:hover { background: var(--pl-accent); color: #fff; }
  .mcp-btn.copied {
    background: rgba(62,207,142,.16); color: var(--pl-success-text);
    border-color: var(--pl-success);
  }
  .mcp-ico { font-size: 14px; }

  #miniBar {
    position: fixed; top: 24px; right: 24px;
    display: none; align-items: center; gap: 4px;
    background: var(--pl-bg); color: var(--pl-text);
    border: 1px solid var(--pl-border); border-radius: 999px; padding: 6px 10px;
    box-shadow: 0 12px 32px rgba(0,0,0,.35); cursor: grab; font-size: 13px;
  }
  #miniBar.show { display: flex; }
  #miniBar .icon-btn { border-radius: 50%; }
  #miniBar .mini-op { font-size: 11px; font-weight: 700; color: var(--pl-accent-text); padding: 0 4px; font-variant-numeric: tabular-nums; }
</style>

<aside id="panel" role="dialog" aria-label="PixelLens" tabindex="-1">
  <div class="panel-header" id="dragHandle">
    <div class="brand-dot">P</div>
    <div class="panel-title">PixelLens</div>
    <span class="mode-chip" id="dragChip" data-i18n-title="dragChipTitle">✥</span>
    <button class="icon-btn" id="menuBtn" data-i18n-title="menuTitle" aria-haspopup="menu" aria-expanded="false">⋯</button>
    <button class="icon-btn" id="collapseBtn" data-i18n-title="collapseTitle">─</button>
    <button class="icon-btn" id="closeBtn" data-i18n-title="closeTitle">×</button>
  </div>

  <div class="popover" id="menuPop">
    <button class="menu-item" id="themeBtn" data-i18n="menuTheme">☾ Toggle theme</button>
    <button class="menu-item" id="langBtn">🌐 Language: English</button>
    <button class="menu-item" id="figmaTokenBtn" data-i18n="menuFigma">◇ Figma token</button>
  </div>

  <div class="tabs" role="tablist">
    <button class="tab active" role="tab" aria-selected="true" data-tab="overlay" data-i18n="tabOverlay">Overlay</button>
    <button class="tab" role="tab" aria-selected="false" data-tab="measure" data-i18n="tabMeasure">Measure</button>
  </div>

  <div class="panel-body" id="tab-overlay">
    <div>
      <div class="section-label"><span id="layersTitle">Layers (0)</span>
        <span style="font-weight:500;text-transform:none" data-i18n="pasteHint">paste (⌘V) supported</span></div>
      <div class="layer-grid" id="layerGrid">
        <button class="layer-add hero" id="addLayerBtn">
          <span class="plus">＋</span><span data-i18n="addHero">drag or ⌘V</span>
        </button>
      </div>
      <div class="shortcut-hint hidden" id="figmaTokenBox" style="margin-top:10px">
        <b style="color:var(--pl-text)">Figma Personal Access Token</b><br>
        <span data-i18n="figmaDesc">Issue a token in Figma Settings → Security, save it here, then paste a frame link to import.</span>
        <div style="display:flex;gap:6px;margin-top:6px">
          <input type="password" class="figma-input" id="figmaTokenInput" placeholder="figd_...">
          <button class="menu-item" id="figmaTokenSave" data-i18n="figmaSave"
            style="width:auto;flex:none;background:var(--pl-accent-soft);color:var(--pl-accent-text)">Save</button>
        </div>
      </div>
    </div>

    <div class="control-row needs-layer">
      <div class="section-label"><span data-i18n="opacity">Opacity</span> <span class="control-val" id="opVal">50%</span></div>
      <input type="range" id="opacity" min="0" max="100" value="50">
    </div>

    <div class="needs-layer">
      <div class="section-label"><span data-i18n="posScale">Position &amp; Scale</span>
        <button class="icon-btn" id="fitBtn" data-i18n-title="fitTitle" style="width:20px;height:20px">⤢</button>
      </div>
      <div class="pos-row">
        <div class="pos-fields">
          <div class="field"><label>X</label><input type="number" id="posX" value="0"></div>
          <div class="field"><label>Y</label><input type="number" id="posY" value="0"></div>
          <div class="field" style="grid-column:1/-1"><label data-i18n="fieldScale">Scale %</label><input type="number" id="scale" value="100"></div>
        </div>
        <div class="dpad">
          <span></span><button class="dpad-btn" data-dx="0" data-dy="-1" data-i18n-title="dpadUp">↑</button><span></span>
          <button class="dpad-btn" data-dx="-1" data-dy="0" data-i18n-title="dpadLeft">←</button>
          <button class="dpad-btn" id="nudgeReset" data-i18n-title="dpadReset">⌖</button>
          <button class="dpad-btn" data-dx="1" data-dy="0" data-i18n-title="dpadRight">→</button>
          <span></span><button class="dpad-btn" data-dx="0" data-dy="1" data-i18n-title="dpadDown">↓</button><span></span>
        </div>
      </div>
    </div>

    <div class="needs-layer">
      <div class="section-label" data-i18n="blend">Blend mode</div>
      <div class="seg" id="blendSeg">
        <button class="active" data-blend="normal">Normal</button>
        <button data-blend="diff" data-i18n-title="diffTitle">Diff <kbd>D</kbd></button>
        <button data-blend="onion" data-i18n-title="onionTitle">Onion <kbd>O</kbd></button>
      </div>
    </div>

    <div class="toggle-row needs-layer">
      <button class="toggle" id="tgDrag" role="switch" aria-checked="false" data-i18n-title="tgDragTitle">
        <span class="t-ico">✥</span><span data-i18n="tgDrag">Drag move</span></button>
      <button class="toggle" id="tgInvert" role="switch" aria-checked="false">
        <span class="t-ico">◐</span><span data-i18n="tgInvert">Invert</span></button>
      <button class="toggle" id="tgHide" role="switch" aria-checked="false">
        <span class="t-ico">⊘</span><span data-i18n="tgHide">Hide</span> <kbd>H</kbd></button>
      <button class="toggle" id="tgFixed" role="switch" aria-checked="false" data-i18n-title="tgFixedTitle">
        <span class="t-ico">⊡</span><span data-i18n="tgFixed">Fixed</span></button>
    </div>
  </div>

  <div class="panel-body hidden" id="tab-measure">
    <div class="toggle-row" style="grid-template-columns:1fr 1fr">
      <button class="toggle" id="measureBtn" role="switch" aria-checked="false">
        <span class="t-ico">⟷</span><span data-i18n="measureDist">Measure</span></button>
      <button class="toggle" id="eyedropBtn" aria-pressed="false">
        <span class="t-ico">◎</span><span data-i18n="eyedrop">Eyedropper</span></button>
    </div>
    <button class="toggle" id="domWatchBtn" role="switch" aria-checked="false" data-i18n-title="domWatchTitle">
      <span class="t-ico">◳</span><span data-i18n="domWatch">DOM change highlight</span></button>
    <div class="shortcut-hint" data-i18n-html="measureHint">
      Click two points on the page to show the distance (px). <kbd>Esc</kbd> to exit.<br>
      The eyedropper picks a color anywhere on screen and copies its HEX.
    </div>
    <div>
      <div class="section-label" data-i18n="pickedColor">Picked color</div>
      <div class="hotspot-item">
        <span id="pickedSwatch" style="width:16px;height:16px;border-radius:4px;background:var(--pl-surface-2);border:1px solid var(--pl-border);flex:none"></span>
        <b id="pickedHex">—</b>
        <span class="where" id="pickedNote" data-i18n="pickedNoteInit">click the eyedropper to pick</span>
      </div>
    </div>
    <div>
      <div class="section-label" data-i18n="recent">Recent measurements</div>
      <div id="recentMeasures"><div class="legend" data-i18n="recentEmpty">No measurements yet</div></div>
    </div>
  </div>

  <div class="panel-footer">
    <button class="mcp-btn" id="mcpBtn" data-i18n-title="mcpTitle">
      <span class="mcp-ico">⎘</span>
      <span data-i18n="mcpBtn">Copy context for Claude</span>
    </button>
  </div>
</aside>

<div id="miniBar">
  <button class="icon-btn" id="expandBtn" data-i18n-title="expandTitle">⬒</button>
  <button class="icon-btn" id="miniHide" data-i18n-title="miniHideTitle" aria-pressed="false">⊘</button>
  <button class="icon-btn" id="miniDiff" data-i18n-title="miniDiffTitle" aria-pressed="false">Δ</button>
  <span class="mini-op" id="miniOp" data-i18n-title="miniOpTitle">50%</span>
  <button class="icon-btn" id="miniDrag" data-i18n-title="miniDragTitle" aria-pressed="false">✥</button>
</div>

<input type="file" id="fileInput" accept="image/*" multiple style="display:none">
`;

  const $ = (sel) => shadow.querySelector(sel);
  const panel = $('#panel');
  const miniBar = $('#miniBar');
  const layerGrid = $('#layerGrid');
  const addBtn = $('#addLayerBtn');

  // ───────────────────────── Rendering ─────────────────────────
  function renderLayers() {
    layerGrid.querySelectorAll('.layer-card').forEach((c) => c.remove());
    for (const layer of st.layers) {
      // The card itself is a div[role=button] — avoids nesting interactive elements with the inner delete button
      const card = document.createElement('div');
      card.className = 'layer-card' + (layer.id === st.activeId ? ' active' : '');
      card.dataset.id = layer.id;
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-pressed', layer.id === st.activeId);
      card.title = t('cardTitle');
      card.draggable = true;
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'layer-del';
      del.title = t('delTitle');
      del.textContent = '×';
      const thumb = document.createElement('span');
      thumb.className = 'layer-thumb';
      thumb.style.backgroundImage = `url("${layer.dataUrl}")`;
      const name = document.createElement('span');
      name.className = 'layer-name';
      name.textContent = layer.name;
      name.title = t('nameTitle');
      card.append(del, thumb, name);
      layerGrid.insertBefore(card, addBtn);
    }
    const n = st.layers.length;
    $('#layersTitle').textContent = t('layers', { n });
    addBtn.classList.toggle('hero', n === 0);
  }

  function render() {
    const layer = activeLayer();
    const empty = !layer;

    // Overlay
    if (layer) {
      if (ovImg.src !== layer.dataUrl) ovImg.src = layer.dataUrl;
      ovImg.style.width = (layer.w * layer.scale) / 100 + 'px';
      ovHost.style.transform = `translate(${layer.x}px, ${layer.y}px)`;
      ovHost.style.opacity = layer.opacity / 100;
      ovHost.style.setProperty('--pl-ov-op', layer.opacity / 100);
    }
    ovHost.style.filter = st.invert ? 'invert(1)' : '';
    // Fixed toggle: on = pinned to the screen (position: fixed, scroll-independent), off = document coordinates (absolute, scrolls with the page)
    ovHost.style.position = st.fixed ? 'fixed' : 'absolute';
    ovHost.classList.toggle('pl-diff', st.blend === 'diff');
    ovHost.classList.toggle('pl-onion', st.blend === 'onion');
    ovHost.style.display = st.hidden || empty || !visible ? 'none' : '';
    const draggable = st.drag && !empty;
    ovHost.style.pointerEvents = draggable ? 'auto' : 'none';
    ovHost.style.cursor = draggable ? 'move' : '';

    // Panel controls
    const op = layer ? layer.opacity : 50;
    $('#opVal').textContent = $('#miniOp').textContent = op + '%';
    $('#opacity').value = op;
    $('#opacity').style.setProperty('--fill', op + '%');
    $('#posX').value = layer ? layer.x : 0;
    $('#posY').value = layer ? layer.y : 0;
    $('#scale').value = layer ? layer.scale : 100;
    shadow.querySelectorAll('#blendSeg button').forEach((b) =>
      b.classList.toggle('active', b.dataset.blend === st.blend));
    setToggle($('#tgDrag'), st.drag);
    setToggle($('#tgInvert'), st.invert);
    setToggle($('#tgHide'), st.hidden);
    setToggle($('#tgFixed'), st.fixed);
    $('#dragChip').classList.toggle('on', draggable);
    $('#miniHide').setAttribute('aria-pressed', st.hidden);
    $('#miniDiff').setAttribute('aria-pressed', st.blend === 'diff');
    $('#miniDrag').setAttribute('aria-pressed', draggable);

    // Empty state — inert blocks even keyboard focus
    shadow.querySelectorAll('.needs-layer').forEach((s) => {
      s.classList.toggle('disabled-section', empty);
      if (empty) s.setAttribute('inert', ''); else s.removeAttribute('inert');
    });

    // Theme · menu labels
    panel.classList.toggle('light', st.theme === 'light');
    miniBar.classList.toggle('light', st.theme === 'light');
    save();
  }

  function setToggle(el, on) {
    el.classList.toggle('on', on);
    el.setAttribute('aria-checked', on);
  }

  // ───────────────────────── Fit viewport (manual ⤢) ─────────────────────────
  let fitNoteTimer = null;
  function noteLayers(text) {
    $('#layersTitle').textContent = text;
    clearTimeout(fitNoteTimer);
    fitNoteTimer = setTimeout(() => {
      $('#layersTitle').textContent = t('layers', { n: st.layers.length });
    }, 2200);
  }

  // Resize the browser window so the viewport width = the design width (scale applied)
  // Window fitting is manual-only (⤢) — the default behavior is centering within the band
  async function fitViewport(layer) {
    if (!layer || !visible) return;
    const targetW = Math.round((layer.w * layer.scale) / 100);
    if (Math.abs(innerWidth - targetW) <= 2) return;
    try {
      const resp = await chrome.runtime.sendMessage({
        type: 'PL_FIT_VIEWPORT', targetW, innerWidth, innerHeight,
      });
      if (!resp?.ok) return;
      setTimeout(() => {
        if (Math.abs(innerWidth - targetW) > 2) {
          noteLayers(t('fitShort', { cur: innerWidth, w: targetW }));
        } else {
          noteLayers(t('fitDone', { w: targetW }));
        }
      }, 400);
    } catch { /* ignore SW non-response, etc. */ }
  }


  // ───────────────────────── Add/select/delete layers ─────────────────────────
  function addLayerFromBlob(blob, name, scale = 100) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const layer = {
          id: 'l' + Date.now() + Math.random().toString(36).slice(2, 6),
          name: name || t('pastedName'),
          dataUrl: reader.result,
          w: img.naturalWidth, h: img.naturalHeight,
          x: 0, y: 0, scale, opacity: 50,
        };
        st.layers.push(layer);
        st.activeId = layer.id;
        renderLayers();
        render();
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(blob);
  }

  let nameClickTimer = null; // holds off the select-toggle on a name-area click (avoids conflict with double-click)
  layerGrid.addEventListener('click', (e) => {
    clearTimeout(nameClickTimer); // if another click (delete/chip/other card) arrives during the 250ms hold, cancel the pending toggle
    const target = e.target;
    const card = target.closest('.layer-card');
    if (target.closest('.layer-del') && card) {
      e.stopPropagation();
      const id = card.dataset.id;
      st.layers = st.layers.filter((l) => l.id !== id);
      if (st.activeId === id) st.activeId = st.layers[0]?.id || null;
      renderLayers();
      render();
      return;
    }
    if (card) {
      if (target.closest('.layer-rename')) return; // no selection change while editing the name
      const id = card.dataset.id;
      if (target.closest('.layer-name')) {
        // The name area may receive a double-click (rename), so briefly hold off the select toggle —
        // if a double-click arrives it's canceled, so the selection state never wavers
        clearTimeout(nameClickTimer);
        nameClickTimer = setTimeout(() => toggleSelect(id), 250);
        return;
      }
      toggleSelect(id);
    }
  });

  // diff mode is a temporary state bound to the "currently active layer" (forces opacity 100 + backs up opBeforeDiff) —
  // restore the original opacity and drop to normal before the active layer changes, so the single global opBeforeDiff
  // is never wrongly restored onto a different layer and the previous layer isn't left stuck at 100%.
  function exitDiffIfActive() {
    if (st.blend !== 'diff') return;
    const cur = activeLayer();
    if (cur && opBeforeDiff !== null) cur.opacity = opBeforeDiff;
    opBeforeDiff = null;
    st.blend = 'normal';
  }

  function toggleSelect(id) {
    if (!st.layers.some((l) => l.id === id)) return; // guard against a layer removed by a pending delete/sync
    exitDiffIfActive();
    // Clicking the active card again deselects it → hides the overlay
    st.activeId = st.activeId === id ? null : id;
    renderLayers();
    render();
  }

  // Rename only via double-click on the name area — replaced with an inline input; Enter/blur = commit, Esc = cancel
  layerGrid.addEventListener('dblclick', (e) => {
    const nameEl = e.target.closest('.layer-name');
    const card = e.target.closest('.layer-card');
    if (!nameEl || !card) return;
    e.stopPropagation();             // stop bubbling to the card/panel
    clearTimeout(nameClickTimer);    // cancel the pending select toggle — only the rename happens
    const layer = st.layers.find((l) => l.id === card.dataset.id);
    if (!layer) return;
    card.draggable = false; // so text selection during name input doesn't spill into a card drag
    const input = document.createElement('input');
    input.className = 'layer-rename';
    input.value = layer.name;
    input.setAttribute('aria-label', t('renameAria'));
    nameEl.replaceWith(input);
    let done = false;
    const commit = (apply) => {
      if (done) return;
      done = true;
      const v = input.value.trim();
      if (apply && v) layer.name = v;
      renderLayers();
      render();
    };
    input.addEventListener('keydown', (ev) => {
      ev.stopPropagation(); // avoid conflicts with panel shortcuts (arrow keys, D/O/H, etc.)
      if (ev.key === 'Enter') commit(true);
      if (ev.key === 'Escape') commit(false);
    });
    input.addEventListener('blur', () => commit(true));
    input.addEventListener('click', (ev) => ev.stopPropagation()); // prevent the card select toggle
    input.addEventListener('dblclick', (ev) => ev.stopPropagation());
    input.focus();
    input.select();
  });

  // Reorder layers — drag a card to reposition it (insert before/after based on the horizontal midline)
  let dragLayerId = null;
  layerGrid.addEventListener('dragstart', (e) => {
    const card = e.target.closest?.('.layer-card');
    if (!card || e.target.closest?.('.layer-rename')) { e.preventDefault(); return; }
    clearTimeout(nameClickTimer); // so a drag right after a name click doesn't fire the pending toggle mid-drag
    dragLayerId = card.dataset.id;
    card.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', dragLayerId);
  });
  layerGrid.addEventListener('dragover', (e) => {
    // Always let file drags through — even if dragLayerId lingers because dragend didn't fire, don't intercept a file drop
    if (!dragLayerId || e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  });
  layerGrid.addEventListener('drop', (e) => {
    if (!dragLayerId || e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    const card = e.target.closest?.('.layer-card');
    const from = st.layers.findIndex((l) => l.id === dragLayerId);
    if (from >= 0) {
      const [moved] = st.layers.splice(from, 1);
      if (card && card.dataset.id === dragLayerId) {
        st.layers.splice(from, 0, moved); // dropping on itself = cancel gesture → back to original position
      } else if (card) {
        const r = card.getBoundingClientRect();
        let to = st.layers.findIndex((l) => l.id === card.dataset.id);
        if (e.clientX >= r.left + r.width / 2) to += 1;
        st.layers.splice(to, 0, moved);
      } else {
        st.layers.push(moved); // dropping on empty space/the add card = move to the end
      }
      renderLayers();
      render();
    }
    dragLayerId = null;
  });
  layerGrid.addEventListener('dragend', () => {
    dragLayerId = null;
    layerGrid.querySelectorAll('.dragging').forEach((c) => c.classList.remove('dragging'));
  });

  // Keyboard selection for div[role=button] cards — preserves the inner delete button's default behavior
  layerGrid.addEventListener('keydown', (e) => {
    if (e.target.closest?.('.layer-del')) return;
    const card = e.target.closest?.('.layer-card');
    if (card && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      const id = card.dataset.id;
      exitDiffIfActive(); // restore diff state before switching layers (same as click)
      st.activeId = st.activeId === id ? null : id; // reselect = deselect (same as click)
      renderLayers();
      render();
      layerGrid.querySelector(`[data-id="${id}"]`)?.focus(); // restore focus after re-render
    }
  });

  addBtn.addEventListener('click', () => $('#fileInput').click());
  $('#fileInput').addEventListener('change', (e) => {
    for (const f of e.target.files) if (f.type.startsWith('image/')) addLayerFromBlob(f, f.name);
    e.target.value = '';
  });
  addBtn.addEventListener('dragover', (e) => {
    if (dragLayerId) return; // don't highlight the add card while reordering internal cards
    e.preventDefault();
    addBtn.classList.add('dragover');
  });
  addBtn.addEventListener('dragleave', () => addBtn.classList.remove('dragover'));
  addBtn.addEventListener('drop', (e) => {
    e.preventDefault();
    addBtn.classList.remove('dragover');
    for (const f of e.dataTransfer.files) if (f.type.startsWith('image/')) addLayerFromBlob(f, f.name);
  });
  window.addEventListener('paste', (e) => {
    if (!visible) return;
    // Don't intercept paste into an editable element on the page
    // (paste originating inside the panel is retargeted to hostEl, so it keeps working)
    const target = e.target;
    if (target instanceof Element && target !== hostEl && target.closest('input, textarea, select, [contenteditable]')) return;
    // Text containing a Figma frame link → import the design via the API
    const fig = parseFigmaUrl(e.clipboardData?.getData('text/plain') || '');
    if (fig) { importFigma(fig); return; }
    for (const item of e.clipboardData?.items || []) {
      if (item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) addLayerFromBlob(f, t('pastedName') + ' ' + new Date().toLocaleTimeString(), 50); // Figma "Copy as PNG" is @2x, so 50% = CSS px 1:1
      }
    }
  }, { signal: ac.signal });

  // ───────────────────────── Figma import ─────────────────────────
  const FIGMA_TOKEN_KEY = 'pl:figmaToken';
  let figmaPending = null; // import request waiting on token entry

  // No matter where it appears in the text, find a figma.com/design|file|proto link and extract file_key + node-id
  function parseFigmaUrl(text) {
    const m = text.match(/https:\/\/(?:www\.)?figma\.com\/(?:design|file|proto)\/([A-Za-z0-9]+)[^\s"'<>]*/);
    if (!m) return null;
    const urlStr = m[0].replace(/[)\]}>.,;:!?'"]+$/, ''); // strip trailing punctuation from a link embedded in a sentence
    let nodeId = null;
    try { nodeId = new URL(urlStr).searchParams.get('node-id'); } catch { /* ignore */ }
    if (!nodeId) {
      noteLayers(t('figmaNodeId'));
      return null;
    }
    let title = '';
    try { title = decodeURIComponent(new URL(urlStr).pathname.split('/')[3] || ''); } catch { /* ignore */ }
    return { fileKey: m[1], nodeId: nodeId.replace(/-/g, ':'), title };
  }

  function showTokenBox(show) {
    const box = $('#figmaTokenBox');
    box.classList.toggle('hidden', !show);
    if (show) {
      const input = $('#figmaTokenInput');
      // Security: an open shadow root lets page scripts read the value, so don't prefill the token
      input.value = '';
      chrome.storage.local.get(FIGMA_TOKEN_KEY).then((d) => {
        input.placeholder = d[FIGMA_TOKEN_KEY] ? t('figmaPlaceholderSaved') : 'figd_...';
      }).catch(() => {});
      input.focus();
    }
  }

  async function importFigma(fig) {
    let token = '';
    try { token = (await chrome.storage.local.get(FIGMA_TOKEN_KEY))[FIGMA_TOKEN_KEY] || ''; } catch { /* ignore */ }
    if (!token) {
      figmaPending = fig;
      showTokenBox(true);
      noteLayers(t('figmaNeedToken'));
      return;
    }
    // Progress indicator — a spinner card in the layer grid (removed on success/failure)
    const loadingEl = document.createElement('div');
    loadingEl.className = 'layer-loading';
    const spinner = document.createElement('span');
    spinner.className = 'spinner';
    const label = document.createElement('span');
    label.className = 'loading-label';
    label.textContent = fig.title ? t('loadingNamed', { name: fig.title }) : t('loadingDefault');
    loadingEl.append(spinner, label);
    layerGrid.insertBefore(loadingEl, addBtn);
    loadingEl.scrollIntoView({ block: 'nearest' }); // keep the spinner visible even if the grid is scrolled
    try {
      const resp = await chrome.runtime.sendMessage({
        type: 'PL_FIGMA_IMPORT', fileKey: fig.fileKey, nodeId: fig.nodeId, token,
      });
      // No response at all means an old background is running — the extension needs a reload
      if (!resp) throw new Error(t('figmaReload'));
      if (!resp.ok) {
        const msg = resp.code === 'token' ? t('errToken')
          : resp.code === 'notfound' ? t('errNotFound')
          : resp.code === 'api' ? t('errApi', { status: resp.status })
          : resp.code === 'nourl' ? (resp.detail || t('errNoUrl'))
          : resp.code === 'imgfail' ? t('errImgFail', { status: resp.status })
          : resp.code === 'net' ? t('errNet', { detail: resp.detail || '' })
          : resp.detail || resp.error || t('figmaImportFail');
        throw new Error(msg);
      }
      const blob = await (await fetch(resp.dataUrl)).blob();
      const name = `Figma ${fig.title || fig.nodeId}`;
      addLayerFromBlob(blob, name, 50); // received at @2x, so 50% scale = CSS px 1:1
      noteLayers(t('figmaAdded'));
    } catch (err) {
      noteLayers(t('figmaFailPrefix') + String(err.message || err));
    } finally {
      loadingEl.remove();
    }
  }

  $('#figmaTokenBtn').addEventListener('click', () => {
    closePops();
    const willShow = $('#figmaTokenBox').classList.contains('hidden');
    if (!willShow) figmaPending = null; // closing it explicitly also cancels a pending import
    showTokenBox(willShow);
  });
  $('#figmaTokenSave').addEventListener('click', async () => {
    const v = $('#figmaTokenInput').value.trim();
    if (!v) return;
    try { await chrome.storage.local.set({ [FIGMA_TOKEN_KEY]: v }); } catch { /* ignore */ }
    showTokenBox(false);
    if (figmaPending) {
      const f = figmaPending;
      figmaPending = null;
      importFigma(f);
    } else {
      noteLayers(t('figmaTokenSaved'));
    }
  });
  $('#figmaTokenInput').addEventListener('keydown', (e) => {
    e.stopPropagation(); // isolate from panel shortcuts
    if (e.key === 'Enter') $('#figmaTokenSave').click();
    if (e.key === 'Escape') { figmaPending = null; showTokenBox(false); } // cancel = also cancel the pending import
  });

  // ───────────────────────── Controls ─────────────────────────
  function setOpacity(v) {
    const layer = activeLayer(); if (!layer) return;
    layer.opacity = Math.min(100, Math.max(0, v));
    if (st.blend === 'diff') opBeforeDiff = null;
    render();
  }
  function setBlend(mode) {
    const layer = activeLayer(); if (!layer) return;
    const next = st.blend === mode && mode !== 'normal' ? 'normal' : mode;
    if (next === 'diff' && st.blend !== 'diff') { opBeforeDiff = layer.opacity; layer.opacity = 100; }
    if (st.blend === 'diff' && next !== 'diff' && opBeforeDiff !== null) {
      layer.opacity = opBeforeDiff; opBeforeDiff = null;
    }
    st.blend = next;
    render();
  }
  function nudge(dx, dy) {
    const layer = activeLayer(); if (!layer) return;
    layer.x += dx; layer.y += dy;
    render();
  }

  $('#opacity').addEventListener('input', (e) => setOpacity(+e.target.value));
  function numInput(el, apply) {
    el.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      const layer = activeLayer();
      if (!Number.isNaN(v) && layer) { apply(layer, v); render(); }
    });
  }
  numInput($('#posX'), (l, v) => (l.x = v));
  numInput($('#posY'), (l, v) => (l.y = v));
  // Don't clamp while typing so input stays free; correct to a minimum of 1 only when the edit is committed (change/blur)
  numInput($('#scale'), (l, v) => (l.scale = v));
  $('#scale').addEventListener('change', () => {
    const layer = activeLayer();
    if (layer) { layer.scale = Math.max(1, layer.scale || 1); render(); }
  });

  $('#blendSeg').addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (btn) setBlend(btn.dataset.blend);
  });
  shadow.querySelectorAll('.dpad-btn[data-dx]').forEach((b) =>
    b.addEventListener('click', (e) => nudge(+b.dataset.dx * (e.shiftKey ? 10 : 1), +b.dataset.dy * (e.shiftKey ? 10 : 1))));
  $('#nudgeReset').addEventListener('click', () => {
    const layer = activeLayer(); if (!layer) return;
    layer.x = 0; layer.y = 0; render();
  });
  $('#tgDrag').addEventListener('click', () => { st.drag = !st.drag; render(); });
  $('#tgInvert').addEventListener('click', () => { st.invert = !st.invert; render(); });
  $('#tgHide').addEventListener('click', () => { st.hidden = !st.hidden; render(); });
  $('#tgFixed').addEventListener('click', () => { st.fixed = !st.fixed; render(); });

  // Tabs
  shadow.querySelectorAll('.tab').forEach((tab) =>
    tab.addEventListener('click', () => {
      shadow.querySelectorAll('.tab').forEach((t) => {
        t.classList.toggle('active', t === tab);
        t.setAttribute('aria-selected', t === tab);
      });
      ['overlay', 'measure'].forEach((id) =>
        $('#tab-' + id).classList.toggle('hidden', id !== tab.dataset.tab));
    }));

  // ───────────────────────── Keyboard ─────────────────────────
  // Shortcut policy: single keys only when the panel is focused; Alt+combo when the page is focused
  function handleKey(e, requireAlt) {
    if (requireAlt && !e.altKey) return false;
    if (!requireAlt && e.altKey) return false;
    if (!activeLayer()) return false;
    const step = e.shiftKey ? 10 : 1;
    const map = {
      ArrowLeft: () => nudge(-step, 0), ArrowRight: () => nudge(step, 0),
      ArrowUp: () => nudge(0, -step), ArrowDown: () => nudge(0, step),
    };
    if (map[e.key]) { map[e.key](); return true; }
    const k = e.key.toLowerCase();
    if (e.code === 'BracketLeft' || k === '[') { setOpacity(activeLayer().opacity - 5); return true; }
    if (e.code === 'BracketRight' || k === ']') { setOpacity(activeLayer().opacity + 5); return true; }
    if (k === 'd' || e.code === 'KeyD') { setBlend('diff'); return true; }
    if (k === 'o' || e.code === 'KeyO') { setBlend('onion'); return true; }
    if (k === 'h' || e.code === 'KeyH') { st.hidden = !st.hidden; render(); return true; }
    return false;
  }
  shadow.addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, select')) return;
    if (e.key === 'Escape') { closePops(); return; }
    // When the panel is focused, allow both single keys and Alt+combos
    if (handleKey(e, e.altKey)) e.preventDefault();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { exitMeasure(); closePops(); return; }
    if (!visible) return;
    const target = e.target;
    if (target instanceof Element && (target.closest('input, textarea, select, [contenteditable]') || target === hostEl)) return;
    if (handleKey(e, true)) e.preventDefault();
  }, { capture: true, signal: ac.signal });

  // ───────────────────────── Dragging (panel · mini bar · overlay) ─────────────────────────
  function makeDraggable(el, handle) {
    (handle || el).addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      const r = el.getBoundingClientRect();
      const dx = e.clientX - r.left, dy = e.clientY - r.top;
      const move = (ev) => {
        el.style.left = ev.clientX - dx + 'px';
        el.style.top = ev.clientY - dy + 'px';
        el.style.right = 'auto';
      };
      const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
    });
  }
  makeDraggable(panel, $('#dragHandle'));
  makeDraggable(miniBar);

  ovHost.addEventListener('pointerdown', (e) => {
    const layer = activeLayer();
    if (!st.drag || !layer) return;
    e.preventDefault();
    const id = layer.id;
    const sx = e.clientX - layer.x, sy = e.clientY - layer.y;
    const move = (ev) => {
      // st.layers may be replaced by cross-tab sync mid-drag, so look it up again by id
      const cur = st.layers.find((l) => l.id === id);
      if (!cur) return;
      cur.x = ev.clientX - sx;
      cur.y = ev.clientY - sy;
      render();
    };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
  });

  // ───────────────────────── Header: menu / theme / collapse / close ─────────────────────────
  const menuPop = $('#menuPop');
  function syncPopBtns() {
    $('#menuBtn').setAttribute('aria-expanded', menuPop.classList.contains('show'));
  }
  function closePops() {
    menuPop.classList.remove('show');
    syncPopBtns();
  }
  $('#menuBtn').addEventListener('click', () => { menuPop.classList.toggle('show'); syncPopBtns(); });
  shadow.addEventListener('click', (e) => {
    if (!e.target.closest('.popover, #menuBtn')) closePops();
  });
  // click is composed, so even clicks inside the panel bubble up to window — close only on clicks outside the panel
  window.addEventListener('click', (e) => {
    if (!e.composedPath().includes(hostEl)) closePops();
  }, { signal: ac.signal });

  $('#themeBtn').addEventListener('click', () => {
    st.theme = st.theme === 'dark' ? 'light' : 'dark';
    closePops();
    render();
  });

  // Language switch — each click cycles en → ko → ja (the menu stays open)
  $('#langBtn').addEventListener('click', () => {
    st.lang = LANG_ORDER[(LANG_ORDER.indexOf(st.lang) + 1) % LANG_ORDER.length];
    applyI18n();
    render(); // save
  });

  $('#fitBtn').addEventListener('click', () => fitViewport(activeLayer()));

  // ───────────────────────── MCP: copy screen context for Claude ─────────────────────────
  // Builds the precise metrics of the current design/overlay into structured text and copies it to the clipboard.
  // Pasting it into Claude (together with the screenshot) lets it align pixels using the detailed values.
  // The payload is fixed in English since it targets the AI — guaranteeing consistent numeric context regardless of UI language.
  function buildMcpContext(stamp) {
    const dpr = window.devicePixelRatio || 1;
    const vw = window.innerWidth, vh = window.innerHeight;
    const layer = activeLayer();
    // Write the actual filenames of the two downloaded images verbatim so the prompt points precisely at the attachments.
    // screen is always PNG (the capture result); design derives its extension from the design original's mime type.
    const screenName = `pixellens-${stamp}-screen.png`;
    let designName = null;
    if (layer?.dataUrl) {
      const m = /^data:image\/([a-z0-9.+-]+)/i.exec(layer.dataUrl);
      const ext = (m ? m[1] : 'png').replace('jpeg', 'jpg').replace('svg+xml', 'svg');
      designName = `pixellens-${stamp}-design.${ext}`;
    }
    const L = [];
    L.push('# PixelLens — Pixel Alignment Context');
    L.push('');
    L.push('You are aligning this live web page to a design mockup that PixelLens overlays on top of it.');
    L.push('Use the exact numbers below to compute pixel offsets and propose concrete CSS fixes so the implementation matches the design 1:1.');
    L.push('');
    L.push('## Attached images');
    L.push('Alongside this text, the following image file(s) were downloaded and should be attached to this message. Match them by filename:');
    L.push(`- \`${screenName}\` — the LIVE page with the design overlaid on top (blended). Use it to see where the implementation currently diverges from the design.`);
    if (designName) {
      L.push(`- \`${designName}\` — the PRISTINE design mockup (no blending). This is the target the live page must match 1:1.`);
    } else {
      L.push('- (no design layer selected, so no pristine "…-design.*" image was exported — select a layer in PixelLens to include it)');
    }
    L.push('If an image is missing, ask the user to drag the matching downloaded file into the chat before proceeding.');
    L.push('');
    L.push('## Page');
    L.push(`- URL: ${location.href}`);
    L.push(`- Title: ${document.title}`);
    L.push(`- Captured: ${new Date().toISOString()}`);
    L.push('');
    L.push('## Viewport');
    L.push(`- CSS size: ${vw} × ${vh} px`);
    L.push(`- devicePixelRatio: ${dpr}`);
    L.push(`- Scroll: x=${Math.round(scrollX)}, y=${Math.round(scrollY)}`);
    L.push('');

    if (layer) {
      const dispW = Math.round((layer.w * layer.scale) / 100);
      const dispH = Math.round((layer.h * layer.scale) / 100);
      // Measure the actual render box (including transform) straight from the DOM — if hidden/not shown, compute it from center alignment
      const r = ovImg.getBoundingClientRect();
      let docLeft, docTop, vpLeft, vpTop, bw, bh;
      if (r.width > 0) {
        vpLeft = r.left; vpTop = r.top; bw = r.width; bh = r.height;
        docLeft = r.left + scrollX; docTop = r.top + scrollY;
      } else {
        const band = ovHost.clientWidth || vw; // the design is horizontally centered on a viewport-width band
        docLeft = (band - dispW) / 2 + layer.x; docTop = layer.y;
        vpLeft = docLeft - scrollX; vpTop = docTop - scrollY; bw = dispW; bh = dispH;
      }
      L.push(`## Active design layer: "${layer.name}"`);
      L.push(`- Source size (1:1 export): ${layer.w} × ${layer.h} px`);
      L.push(`- Scale: ${layer.scale}%  → rendered ${dispW} × ${dispH} px`);
      L.push(`- Opacity: ${layer.opacity}% · Blend: ${st.blend} · Invert: ${st.invert ? 'on' : 'off'} · Hidden: ${st.hidden ? 'yes' : 'no'}`);
      L.push(`- Alignment: horizontally centered on a viewport-width band, manual offset (x, y) = (${layer.x}, ${layer.y}) px`);
      L.push(`- Design box (document coords): left=${Math.round(docLeft)}, top=${Math.round(docTop)}, width=${Math.round(bw)}, height=${Math.round(bh)}`);
      L.push(`- Design box (viewport coords, current scroll): left=${Math.round(vpLeft)}, top=${Math.round(vpTop)}`);
      L.push('');
    } else {
      L.push('## Active design layer');
      L.push('- (none selected — select a layer card in PixelLens to include design metrics)');
      L.push('');
    }

    if (st.layers.length) {
      L.push(`## All layers (${st.layers.length})`);
      st.layers.forEach((l, i) => {
        const dW = Math.round((l.w * l.scale) / 100), dH = Math.round((l.h * l.scale) / 100);
        const act = l.id === st.activeId ? ' [active]' : '';
        L.push(`${i + 1}.${act} "${l.name}" — src ${l.w}×${l.h}, scale ${l.scale}% → ${dW}×${dH}, pos (${l.x},${l.y}), opacity ${l.opacity}%`);
      });
      L.push('');
    }

    L.push('## What to do');
    L.push('1. Compare the design mockup against the live DOM at the same scroll position.');
    L.push('2. Find mismatches in layout, spacing, font size/weight, and color, using the pixel numbers above (design px = source px × scale%).');
    L.push('3. Propose concrete CSS edits (selectors + properties) to make the implementation match the design 1:1.');
    return L.join('\n');
  }

  // Capture the current screen with the overlay applied (PNG dataURL). The PixelLens panel is briefly hidden to exclude it
  // from the capture, while the overlay (ovHost) is kept. The SW performs the capture via chrome.tabs.captureVisibleTab. null on failure.
  function nextPaint() { return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); }
  async function captureOverlayShot() {
    const prev = hostEl.style.visibility;
    hostEl.style.visibility = 'hidden';
    try {
      await nextPaint();
      const res = await chrome.runtime.sendMessage({ type: 'PL_CAPTURE' });
      if (!res?.ok) console.warn('[PixelLens] screenshot capture failed:', res?.error || res);
      return res?.ok ? res.dataUrl : null;
    } catch (e) {
      console.warn('[PixelLens] screenshot capture error:', e?.message || e);
      return null;
    } finally {
      hostEl.style.visibility = prev;
    }
  }

  // Save a dataURL as a file. label distinguishes the composited screenshot (screen) from the design original (design),
  // and a shared stamp groups the files from a single copy together by name.
  function downloadDataUrl(dataUrl, label, stamp) {
    const m = /^data:image\/([a-z0-9.+-]+)/i.exec(dataUrl);
    const ext = (m ? m[1] : 'png').replace('jpeg', 'jpg').replace('svg+xml', 'svg');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `pixellens-${stamp}-${label}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  $('#mcpBtn').addEventListener('click', async () => {
    const btn = $('#mcpBtn');
    const labelEl = btn.querySelector('[data-i18n="mcpBtn"]');
    // Create the stamp first so the context text and the download filenames share the same value.
    // That way the prompt can name the actual files verbatim and point precisely at the attached images.
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const text = buildMcpContext(stamp);

    // 1) Copy the metrics text — write to the clipboard within the user gesture, before awaiting the capture
    //    (even if you put text+image in one clipboard item, paste accepts only one, so the image is delivered as a separate download)
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch { /* fallback below */ }
    if (!ok) {
      // If the async copy fails due to permission/focus issues, fall back to execCommand
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0;';
        document.body.appendChild(ta);
        ta.focus(); ta.select();
        ok = document.execCommand('copy');
        ta.remove();
      } catch { /* ignore */ }
    }

    // 2) Download both images with the same stamp:
    //    - screen: the current screen with the overlay composited (best-effort — may fail on capture-blocked pages, etc.)
    //    - design: the active layer's design original (layer.dataUrl) — delivers the unblended comparison source as-is
    const shot = await captureOverlayShot();
    if (shot) downloadDataUrl(shot, 'screen', stamp);
    const layer = activeLayer();
    if (layer?.dataUrl) downloadDataUrl(layer.dataUrl, 'design', stamp);

    // 3) Show the result — text+screenshot both / text only / failure
    const result = ok ? (shot ? 'mcpShotOk' : 'mcpShotFail') : 'mcpCopyFail';
    btn.classList.toggle('copied', ok);
    labelEl.textContent = t(result);
    setTimeout(() => {
      btn.classList.remove('copied');
      labelEl.textContent = t('mcpBtn');
    }, 2400);
  });

  $('#collapseBtn').addEventListener('click', () => {
    const r = panel.getBoundingClientRect();
    miniBar.style.left = r.left + 'px'; miniBar.style.top = r.top + 'px'; miniBar.style.right = 'auto';
    panel.classList.add('hidden');
    miniBar.classList.add('show');
  });
  $('#expandBtn').addEventListener('click', () => {
    const r = miniBar.getBoundingClientRect();
    panel.style.left = Math.min(r.left, innerWidth - 320) + 'px';
    panel.style.top = Math.min(r.top, innerHeight - 200) + 'px';
    panel.style.right = 'auto';
    miniBar.classList.remove('show');
    panel.classList.remove('hidden');
  });
  $('#closeBtn').addEventListener('click', () => setVisible(false));

  $('#miniHide').addEventListener('click', () => { st.hidden = !st.hidden; render(); });
  $('#miniDiff').addEventListener('click', () => setBlend('diff'));
  $('#miniDrag').addEventListener('click', () => { st.drag = !st.drag; render(); });
  miniBar.addEventListener('wheel', (e) => {
    e.preventDefault();
    const layer = activeLayer();
    if (layer) setOpacity(layer.opacity + (e.deltaY < 0 ? 5 : -5));
  }, { passive: false });

  // ───────────────────────── Measure: distance + eyedropper ─────────────────────────
  let measureEl = null, measurePts = [], measurePairEls = [];
  const recents = [];

  function addRecent(label, value) {
    recents.unshift({ label, value });
    if (recents.length > 5) recents.pop();
    const box = $('#recentMeasures');
    box.innerHTML = '';
    for (const r of recents) {
      const item = document.createElement('div');
      item.className = 'hotspot-item';
      const dot = document.createElement('span');
      dot.className = 'hot-dot';
      dot.style.background = 'var(--pl-accent)';
      const l = document.createElement('span');
      l.className = 'where';
      l.style.marginLeft = '0';
      l.textContent = r.label;
      const v = document.createElement('span');
      v.className = 'result-val';
      v.textContent = r.value;
      item.append(dot, l, v);
      box.appendChild(item);
    }
  }

  function exitMeasure() {
    if (measureEl) { measureEl.remove(); measureEl = null; }
    measurePts = [];
    measurePairEls = [];
    setToggle($('#measureBtn'), false);
  }

  $('#measureBtn').addEventListener('click', () => {
    if (measureEl) { exitMeasure(); return; }
    setToggle($('#measureBtn'), true);
    measureEl = document.createElement('div');
    measureEl.style.cssText = `position: fixed; inset: 0; z-index: ${Z + 1}; cursor: crosshair;`;
    measureEl.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      measurePts.push({ x: e.clientX, y: e.clientY });
      const dot = document.createElement('div');
      dot.style.cssText = `position:absolute; width:8px; height:8px; border-radius:50%;
        background:#4f7cff; border:2px solid #fff; transform:translate(-50%,-50%);
        left:${e.clientX}px; top:${e.clientY}px; box-shadow:0 1px 4px rgba(0,0,0,.4);`;
      measureEl.appendChild(dot);
      measurePairEls.push(dot);
      if (measurePts.length === 2) {
        const [a, b] = measurePts;
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        const line = document.createElement('div');
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        line.style.cssText = `position:absolute; left:${a.x}px; top:${a.y}px; width:${dist}px; height:2px;
          background:#4f7cff; transform-origin:0 50%; transform:rotate(${ang}rad);`;
        const label = document.createElement('div');
        label.textContent = Math.round(dist) + 'px';
        label.style.cssText = `position:absolute; left:${(a.x + b.x) / 2}px; top:${(a.y + b.y) / 2 - 24}px;
          transform:translateX(-50%); background:#16181d; color:#fff; font:700 11px sans-serif;
          padding:3px 8px; border-radius:6px; border:1px solid #343945;`;
        measureEl.append(line, label);
        addRecent(`(${a.x},${a.y}) ↔ (${b.x},${b.y})`, Math.round(dist) + 'px');
        measurePts = [];
        // Clear only the elements of this completed measurement — leave any newly started measurement untouched
        measurePairEls.push(line, label);
        const done = measurePairEls;
        measurePairEls = [];
        setTimeout(() => done.forEach((d) => d.remove()), 2500);
      }
    });
    document.documentElement.appendChild(measureEl);
  });

  $('#eyedropBtn').addEventListener('click', async () => {
    const note = $('#pickedNote');
    if (!window.EyeDropper) { note.textContent = t('eyedropUnsupported'); return; }
    $('#eyedropBtn').setAttribute('aria-pressed', 'true');
    $('#eyedropBtn').classList.add('on');
    try {
      const { sRGBHex } = await new EyeDropper().open();
      const hex = sRGBHex.toUpperCase();
      $('#pickedSwatch').style.background = hex;
      $('#pickedHex').textContent = hex;
      try { await navigator.clipboard.writeText(hex); note.textContent = t('copied'); }
      catch { note.textContent = t('copyFail'); }
      addRecent(t('pickedColor'), hex);
    } catch { note.textContent = t('canceled'); }
    $('#eyedropBtn').setAttribute('aria-pressed', 'false');
    $('#eyedropBtn').classList.remove('on');
  });

  // ───────────────────────── DOM change highlight (Measure tab toggle) ─────────────────────────
  // Uses a MutationObserver to detect style/class changes and node additions on the page and briefly box the element.
  // Useful for visually confirming which element changed when Claude edits CSS and it's reflected via HMR.
  let domWatch = false;
  let domObserver = null;
  const hlMap = new WeakMap(); // Element → {box, tag, timer, removeTimer} (reuse the box on re-change)
  const PL_IDS = ['__pixellens-host', '__pixellens-overlay', '__pixellens-hilite'];

  // Whether the changed element is PixelLens itself (panel/overlay/highlight) — blocks self-change infinite loops and noise
  function isOurNode(node) {
    let el = node instanceof Element ? node : node?.parentElement || null;
    while (el) {
      if (PL_IDS.includes(el.id)) return true;
      el = el.parentElement;
    }
    return false;
  }

  // Returns true only when the element was actually flashed (so callers can count real highlights, not filtered noise)
  function flashElement(el, kind) {
    if (!(el instanceof Element) || !el.isConnected || isOurNode(el)) return false;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return false; // skip invisible elements
    let entry = hlMap.get(el);
    if (!entry) {
      const box = document.createElement('div');
      box.className = 'pl-hl';
      const tag = document.createElement('span');
      tag.className = 'pl-hl-tag';
      box.appendChild(tag);
      hiliteHost.appendChild(box);
      entry = { box, tag };
      hlMap.set(el, entry);
    }
    entry.box.style.left = r.left + scrollX + 'px';
    entry.box.style.top = r.top + scrollY + 'px';
    entry.box.style.width = r.width + 'px';
    entry.box.style.height = r.height + 'px';
    entry.box.style.opacity = '1';
    entry.tag.textContent = kind;
    clearTimeout(entry.timer);
    clearTimeout(entry.removeTimer);
    entry.timer = setTimeout(() => {
      entry.box.style.opacity = '0';
      entry.removeTimer = setTimeout(() => { entry.box.remove(); hlMap.delete(el); }, 450);
    }, 1500);
    return true;
  }

  function onMutations(muts) {
    if (!domWatch || !visible) return;
    let count = 0; // per-batch cap counts only real highlights — prevents excessive boxing during a re-render storm
    for (const m of muts) {
      if (count > 60) break;
      if (m.type === 'childList') {
        // Newly inserted elements (e.g. nodes added via HMR/JS) — box each top-level added node
        for (const node of m.addedNodes) {
          if (count > 60) break;
          if (flashElement(node, 'added')) count++;
        }
      } else if (flashElement(m.target, m.attributeName === 'class' ? 'class' : 'style')) {
        count++;
      }
    }
  }

  function clearHilites() {
    hiliteHost.querySelectorAll('.pl-hl').forEach((b) => b.remove());
  }

  function setDomWatch(on) {
    domWatch = on;
    setToggle($('#domWatchBtn'), on);
    if (on) {
      domObserver = new MutationObserver(onMutations);
      domObserver.observe(document.documentElement, {
        attributes: true, attributeFilter: ['style', 'class'],
        childList: true, // also detect newly added nodes (our own nodes are filtered out in flashElement → no self-trigger loop)
        subtree: true,
      });
    } else {
      domObserver?.disconnect();
      domObserver = null;
      clearHilites();
    }
  }

  $('#domWatchBtn').addEventListener('click', () => setDomWatch(!domWatch));

  // ───────────────────────── Show/hide toggle (toolbar icon · shortcut) ─────────────────────────
  function setVisible(v) {
    visible = v;
    hostEl.style.display = v ? '' : 'none';
    ovHost.style.display = v && !st.hidden && activeLayer() ? '' : 'none';
    hiliteHost.style.display = v ? '' : 'none';
    if (!v) { exitMeasure(); clearHilites(); }
  }
  window.__pixelLens = {
    toggle: () => setVisible(!visible),
    // For detecting/cleaning up an orphaned instance after an extension reload (used by the re-injection guard)
    alive: () => { try { return !!chrome.runtime.id; } catch { return false; } },
    destroy: () => {
      ac.abort(); // remove all window-level listeners (paste/keydown/click) at once
      try { chrome.storage.onChanged.removeListener(onStorageChanged); } catch { /* invalidated */ }
      clearTimeout(saveTimer);   // prevent the deferred save in an invalidated context
      clearTimeout(fitNoteTimer);
      clearTimeout(nameClickTimer);
      domObserver?.disconnect(); // disconnect the DOM change highlight observer
      hostEl.remove();
      ovHost.remove();
      hiliteHost.remove();
      pageStyle.remove();
      if (measureEl) measureEl.remove();
      delete window.__pixelLens;
    },
  };
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === 'PL_TOGGLE') window.__pixelLens.toggle();
  });

  // ───────────────────────── Init: restore saved state ─────────────────────────
  chrome.storage.local.get(null).then(async (data) => {
    // Migrate all old (per-URL) keys by merging them into the shared key — don't lose any page's design
    // Legacy keys are only those of the form 'pl:' + origin ('pl:https://...') — other 'pl:' keys like the token are excluded
    const legacyKeys = Object.keys(data).filter((k) => k !== STORAGE_KEY && /^pl:(https?|file):/.test(k));
    let saved = data[STORAGE_KEY] || null;
    if (legacyKeys.length) {
      const base = saved || data[legacyKeys[0]] || {};
      const layers = [...(saved?.layers || [])];
      const seen = new Set(layers.map((l) => l.id));
      for (const k of legacyKeys) {
        for (const l of data[k]?.layers || []) {
          if (l?.id && !seen.has(l.id)) { seen.add(l.id); layers.push(l); }
        }
      }
      saved = { ...base, layers, writer: INSTANCE_ID };
      try {
        await chrome.storage.local.set({ [STORAGE_KEY]: saved });
        await chrome.storage.local.remove(legacyKeys); // remove only after the write is confirmed (closes the loss window)
      } catch { /* keep the legacy keys if the write fails */ }
    }
    if (saved?.layers?.length) {
      Object.assign(st, saved);
      delete st.writer; // don't keep snapshot metadata in the state
      if (!I18N[st.lang]) st.lang = 'en';
      // null = explicitly deselected state — restore as-is; fall back to the first layer only on an invalid id
      if (st.activeId !== null && !st.layers.some((l) => l.id === st.activeId)) {
        st.activeId = st.layers[0]?.id || null;
      }
    }
    applyI18n(); // includes renderLayers
    render();
    panel.focus();
  }).catch(() => {
    applyI18n();
    render();
  });
})();
