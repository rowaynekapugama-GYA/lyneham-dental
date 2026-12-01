/*
 * Visual editor, in-page half. Loaded only inside the dashboard's page editor (POST /admin/preview/edit with
 * mode=edit, signed-in users, same origin). Never on the public site.
 *
 * Marks (added by src/render/page.ts markEditable):
 *   [data-edit="sec|fN"][data-edit-type]  wording: edited in place
 *   [data-edit-img="sec|fN"]              a photo: click to replace
 *   [data-edit-href="sec|fN"]             a link address: "Change link" chip
 *   [data-edit-section] [data-edit-item]  a section, a card or question (for "show on the page")
 *   [data-edit-note]                      comes from elsewhere: menu, settings (the shaded chips), posts
 *   .ldc-chip[data-token]                 a practice detail from Site Settings; kept as {{site:token}}
 *
 * Talks to the dashboard with postMessage (source "ldc-edit" out, "ldc-admin" in).
 */
(function () {
  'use strict';
  var ORIGIN = location.origin;
  var parentWin = window.parent;
  if (!parentWin || parentWin === window) return;

  function post(msg) {
    msg.source = 'ldc-edit';
    parentWin.postMessage(msg, ORIGIN);
  }

  /* The wording of an element with each practice detail put back as its {{site:...}} token. */
  function serialise(el) {
    var copy = el.cloneNode(true);
    copy.querySelectorAll('.ldc-chip[data-token]').forEach(function (c) {
      c.replaceWith(document.createTextNode('{{site:' + c.getAttribute('data-token') + '}}'));
    });
    copy.querySelectorAll('[data-edit-wrap]').forEach(function (w) {
      while (w.firstChild) w.parentNode.insertBefore(w.firstChild, w);
      w.remove();
    });
    return { html: copy.innerHTML, text: copy.textContent || '' };
  }

  var css = document.createElement('style');
  css.textContent = [
    '.rv,.rv-stagger,.rv-stagger>*,.reveal{opacity:1!important;transform:none!important;transition:none!important}',
    '[data-edit]{outline:1.5px dashed transparent;outline-offset:3px;border-radius:3px;cursor:text;transition:outline-color .15s}',
    '[data-edit]:hover{outline-color:rgba(47,149,214,.75)}',
    '[data-edit]:focus,.ldc-selected{outline:2px solid #2F95D6!important;outline-offset:3px;background:rgba(47,149,214,.08)}',
    '[data-edit]:empty{display:inline-block;min-width:3em;min-height:1em}',
    '[data-edit]:empty::before{content:"Type here";opacity:.45}',
    '.ldc-chip{background:rgba(23,97,140,.13);border-radius:5px;padding:0 3px;box-shadow:inset 0 0 0 1px rgba(23,97,140,.25);cursor:help;white-space:nowrap}',
    'img[data-edit-img]{cursor:pointer}',
    'img[data-edit-img]:hover{outline:3px solid #2F95D6;outline-offset:-3px}',
    '.ldc-tip{position:fixed;z-index:2147483646;pointer-events:none;background:#0E2F48;color:#fff;font:600 12px/1 Arial,sans-serif;padding:7px 10px;border-radius:7px;opacity:0;transition:opacity .12s}',
    '.ldc-linkchip{position:fixed;z-index:2147483647;display:none;align-items:center;gap:8px;background:#0E2F48;color:#fff;font:500 12.5px/1.2 Arial,sans-serif;padding:6px 6px 6px 11px;border-radius:999px;box-shadow:0 6px 18px rgba(0,0,0,.25);max-width:420px}',
    '.ldc-linkchip span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.ldc-linkchip button{border:0;border-radius:999px;background:#2F95D6;color:#fff;font:700 12px/1 Arial,sans-serif;padding:7px 10px;cursor:pointer;white-space:nowrap}',
    '.ldc-flash{animation:ldcFlash 1.4s ease-out}',
    '@keyframes ldcFlash{0%{box-shadow:inset 0 0 0 4px #2F95D6}100%{box-shadow:inset 0 0 0 4px transparent}}',
    'iframe{pointer-events:none!important}',
    'html{scroll-behavior:auto!important}',
  ].join('\n');
  document.head.appendChild(css);

  var tip = document.createElement('div');
  tip.className = 'ldc-tip';
  document.body.appendChild(tip);
  function showTip(text, e) {
    tip.textContent = text;
    tip.style.opacity = 1;
    tip.style.left = Math.min(e.clientX + 14, innerWidth - 220) + 'px';
    tip.style.top = e.clientY + 14 + 'px';
  }
  function hideTip() { tip.style.opacity = 0; }

  var selected = null;
  function select(el) {
    if (selected && selected !== el) selected.classList.remove('ldc-selected');
    selected = el;
    if (el && !el.matches('[data-edit]')) el.classList.add('ldc-selected');
  }

  /* ---- nothing navigates, submits or opens while editing ---- */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t.closest('.ldc-linkchip')) return;
    var a = t.closest('a,button');
    var editable = t.closest('[data-edit]');
    if (a) e.preventDefault();
    var sum = t.closest('summary');
    if (sum && editable && sum.contains(editable)) e.preventDefault();
    var chip = t.closest('.ldc-chip');
    if (chip) { e.preventDefault(); post({ type: 'note', note: 'settings', token: chip.getAttribute('data-token') }); return; }
    var note = t.closest('[data-edit-note]');
    if (note && !editable && !t.closest('[data-edit-img]') && !t.closest('[data-edit-href]')) post({ type: 'note', note: note.getAttribute('data-edit-note') });
  }, true);
  document.querySelectorAll('form').forEach(function (f) {
    f.addEventListener('submit', function (e) { e.preventDefault(); }, true);
  });

  /* ---- wording ---- */
  function inAwkwardParent(el) {
    // typing inside a button, a question's summary or a form label toggles it, so those open a small form instead
    return el.closest('button,summary,select,option,label');
  }
  document.querySelectorAll('[data-edit]').forEach(function (el) {
    var id = el.getAttribute('data-edit');
    var type = el.getAttribute('data-edit-type');
    if (inAwkwardParent(el)) {
      el.style.cursor = 'pointer';
      el.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        select(el);
        post({ type: 'edit-field', id: id });
      });
      el.addEventListener('mousemove', function (e) { showTip('Click to change this wording', e); });
      el.addEventListener('mouseleave', hideTip);
      return;
    }
    el.setAttribute('contenteditable', 'true');
    el.setAttribute('spellcheck', 'true');
    el.addEventListener('input', function () {
      var s = serialise(el);
      post({ type: 'text', id: id, html: s.html, text: s.text });
    });
    el.addEventListener('paste', function (e) {
      e.preventDefault();
      var t = (e.clipboardData || window.clipboardData).getData('text/plain');
      document.execCommand('insertText', false, t.replace(/\s*\n\s*/g, ' '));
    });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (type === 'rich') document.execCommand('insertLineBreak');
      }
      if (e.key === 'Escape') el.blur();
      // only the words change: no bold or italic shortcuts beyond what the wording already has
      if ((e.ctrlKey || e.metaKey) && /^[biu]$/i.test(e.key)) e.preventDefault();
    });
    el.addEventListener('focus', function () {
      select(el);
      var link = el.closest('[data-edit-href]');
      post({ type: 'focus', id: id, link: link ? link.getAttribute('data-edit-href') : null });
    });
  });

  /* ---- photos ----
     A photo is often under something else (the hero's shade, a card overlay), so the photo under the pointer
     is found by position, not by what was clicked. */
  function photoAt(x, y) {
    var best = null;
    var bestArea = Infinity;
    document.querySelectorAll('[data-edit-img]').forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height || x < r.left || x > r.right || y < r.top || y > r.bottom) return;
      if (getComputedStyle(el).visibility === 'hidden') return;
      var area = r.width * r.height;
      if (area < bestArea) { best = el; bestArea = area; }
    });
    return best;
  }
  function wordingOrControl(t) {
    return t.closest && t.closest('[data-edit],.ldc-linkchip,.ldc-chip,a,button,summary,label,input,textarea,select');
  }
  document.addEventListener('mousemove', function (e) {
    if (wordingOrControl(e.target)) { if (!e.target.closest('[data-edit-wrap],summary,button,label')) hideTip(); return; }
    var img = photoAt(e.clientX, e.clientY);
    if (img) { showTip('Click to replace this photo', e); document.documentElement.style.cursor = 'pointer'; }
    else { hideTip(); document.documentElement.style.cursor = ''; }
  });
  document.addEventListener('mouseleave', hideTip);
  document.addEventListener('click', function (e) {
    if (wordingOrControl(e.target)) return;
    var img = photoAt(e.clientX, e.clientY);
    if (!img) return;
    e.preventDefault();
    e.stopPropagation();
    select(img);
    post({ type: 'pick-image', id: img.getAttribute('data-edit-img') });
  }, true);

  /* ---- link addresses: a chip above the link ---- */
  var chip = document.createElement('div');
  chip.className = 'ldc-linkchip';
  chip.innerHTML = '<span></span><button type="button">Change link</button>';
  document.body.appendChild(chip);
  var chipFor = null;
  function placeChip() {
    if (!chipFor) return;
    var r = chipFor.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) { chip.style.display = 'none'; return; }
    chip.style.display = 'flex';
    var top = r.top - chip.offsetHeight - 8;
    chip.style.top = (top < 4 ? r.bottom + 8 : top) + 'px';
    chip.style.left = Math.max(4, Math.min(r.left, innerWidth - chip.offsetWidth - 4)) + 'px';
  }
  function openChip(a) {
    chipFor = a;
    chip.querySelector('span').textContent = 'Goes to: ' + (a.getAttribute('href') || '(no link)');
    chip.style.display = 'flex';
    placeChip();
  }
  chip.querySelector('button').addEventListener('click', function (e) {
    e.preventDefault();
    if (chipFor) post({ type: 'edit-field', id: chipFor.getAttribute('data-edit-href') });
  });
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-edit-href]');
    if (a) {
      openChip(a);
      if (!e.target.closest('[data-edit]')) { select(a); post({ type: 'focus', id: null, link: a.getAttribute('data-edit-href') }); }
    } else if (!e.target.closest('.ldc-linkchip')) { chip.style.display = 'none'; chipFor = null; }
  });
  document.addEventListener('focusin', function (e) {
    var a = e.target.closest && e.target.closest('[data-edit-href]');
    if (a) openChip(a);
  });
  addEventListener('scroll', placeChip, { passive: true });
  addEventListener('resize', placeChip);

  /* ---- scroll position survives a canvas reload ---- */
  var sTimer = null;
  addEventListener('scroll', function () {
    clearTimeout(sTimer);
    sTimer = setTimeout(function () { post({ type: 'scroll', y: scrollY }); }, 150);
  }, { passive: true });

  /* ---- messages from the dashboard ---- */
  function each(sel, fn) { document.querySelectorAll(sel).forEach(fn); }
  function attrSel(name, id) { return '[' + name + '="' + String(id).replace(/["\\]/g, '\\$&') + '"]'; }
  addEventListener('message', function (e) {
    if (e.origin !== ORIGIN || e.source !== parentWin || !e.data || e.data.source !== 'ldc-admin') return;
    var m = e.data;
    if (m.type === 'start' && m.y) scrollTo(0, m.y);
    if (m.type === 'set-image') {
      each(attrSel('data-edit-img', m.id), function (img) {
        img.removeAttribute('srcset');
        img.src = m.src;
        if (m.alt != null) img.alt = m.alt;
      });
    }
    if (m.type === 'set-href') {
      each(attrSel('data-edit-href', m.id), function (a) { a.setAttribute('href', m.href); });
      if (chipFor) openChip(chipFor);
    }
    if (m.type === 'scroll-to') {
      var el = document.querySelector(attrSel('data-edit-section', m.id)) || document.querySelector(attrSel('data-edit-item', m.id)) ||
        document.querySelector(attrSel('data-edit-img', m.id)) || document.querySelector(attrSel('data-edit', m.id)) || document.querySelector(attrSel('data-edit-href', m.id));
      if (el) {
        var d = el.closest('details');
        if (d) d.open = true;
        el.scrollIntoView({ behavior: 'smooth', block: m.block || 'start' });
        el.classList.remove('ldc-flash');
        void el.offsetWidth;
        el.classList.add('ldc-flash');
      }
    }
  });

  post({ type: 'ready', editable: document.querySelectorAll('[data-edit]').length, images: document.querySelectorAll('[data-edit-img]').length, links: document.querySelectorAll('[data-edit-href]').length });
})();
