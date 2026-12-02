(function () {
  var LS = 'spot_accounts', accounts = [], cur = '', list = [], idx = -1;
  var $ = function (s) { return document.querySelector(s); };
  try { accounts = JSON.parse(localStorage.getItem(LS) || '[]'); } catch (e) { accounts = []; }
  function save() { try { localStorage.setItem(LS, JSON.stringify(accounts)); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function chips() {
    $('#chips').innerHTML = accounts.map(function (u) { return '<button data-f data-u="' + esc(u) + '">' + esc(u) + '</button>'; }).join('');
  }
  function addAccount() {
    var v = $('#add').value.trim().replace(/^@/, '');
    if (!/^[A-Za-z0-9._-]{1,40}$/.test(v)) { $('#meta').textContent = 'اسم غير صالح'; return; }
    if (accounts.indexOf(v) < 0) { accounts.push(v); save(); chips(); }
    $('#add').value = '';
    load(v);
  }
  function load(u) {
    cur = u; list = [];
    $('#meta').textContent = 'جاري التحميل...';
    $('#grid').innerHTML = '';
    fetch('/api/profile?u=' + encodeURIComponent(u)).then(function (r) { return r.json(); }).then(function (d) {
      if (cur !== u) return;
      if (d.error && !d.items) {
        $('#meta').textContent = d.error === 'no_spotlight' ? 'ما لقيت Spotlight عام لهذا الحساب' : 'تعذّر التحميل: ' + d.error;
        return;
      }
      list = d.items;
      $('#meta').textContent = d.name + (d.subscribers ? ' · ' + d.subscribers : '') + ' · ' + list.length + ' فيديو';
      $('#grid').innerHTML = list.map(function (it, i) {
        return '<button class="card" data-f data-i="' + i + '"><img src="' + esc(it.thumb) + '" referrerpolicy="no-referrer" loading="lazy" alt=""><span>' + esc(it.views || it.caption.slice(0, 30)) + '</span></button>';
      }).join('');
      var first = $('.card'); if (first) first.focus();
    }).catch(function (e) { $('#meta').textContent = 'تعذّر التحميل'; });
  }
  function play(i) {
    if (i < 0 || i >= list.length) return;
    idx = i;
    var it = list[i], v = $('#v');
    $('#player').hidden = false;
    $('#info').textContent = 'جاري التحميل...';
    v.removeAttribute('src');
    fetch('/api/spotlight?u=' + encodeURIComponent(cur) + '&id=' + encodeURIComponent(it.id)).then(function (r) { return r.json(); }).then(function (d) {
      if (idx !== i) return;
      if (d.error) { $('#info').textContent = 'تعذّر تشغيل الفيديو: ' + d.error; return; }
      v.src = d.video;
      var p = v.play(); if (p && p.catch) p.catch(function () {});
      $('#info').textContent = [d.stats, d.posted, it.caption.slice(0, 80)].filter(Boolean).join(' · ');
    }).catch(function () { if (idx === i) $('#info').textContent = 'تعذّر تشغيل الفيديو'; });
  }
  function closePlayer() {
    var v = $('#v'); v.pause(); v.removeAttribute('src');
    $('#player').hidden = true;
    var c = document.querySelector('.card[data-i="' + idx + '"]'); if (c) c.focus();
    idx = -1;
  }
  function nav(key) {
    var els = [].slice.call(document.querySelectorAll('[data-f]')), a = document.activeElement;
    if (!a || !a.hasAttribute || !a.hasAttribute('data-f')) { if (els[0]) els[0].focus(); return; }
    var r = a.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, best = null, bs = 1e9;
    els.forEach(function (e) {
      if (e === a) return;
      var q = e.getBoundingClientRect(), dx = q.left + q.width / 2 - cx, dy = q.top + q.height / 2 - cy, p, s;
      if (key === 'ArrowRight') { if (dx <= 4) return; p = dx; s = Math.abs(dy); }
      else if (key === 'ArrowLeft') { if (dx >= -4) return; p = -dx; s = Math.abs(dy); }
      else if (key === 'ArrowDown') { if (dy <= 4) return; p = dy; s = Math.abs(dx); }
      else { if (dy >= -4) return; p = -dy; s = Math.abs(dx); }
      var sc = p + s * 2; if (sc < bs) { bs = sc; best = e; }
    });
    if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); }
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-u],[data-i],#addbtn') : null;
    if (!t) return;
    if (t.id === 'addbtn') addAccount();
    else if (t.hasAttribute('data-u')) load(t.getAttribute('data-u'));
    else play(+t.getAttribute('data-i'));
  });
  document.addEventListener('keydown', function (e) {
    var k = e.key, inInput = document.activeElement && document.activeElement.tagName === 'INPUT';
    if (!$('#player').hidden) {
      if (k === 'Escape' || k === 'Backspace' || k === 'GoBack' || k === 'BrowserBack') { closePlayer(); e.preventDefault(); }
      else if (k === 'ArrowRight') { play(idx + 1); e.preventDefault(); }
      else if (k === 'ArrowLeft') { play(idx - 1); e.preventDefault(); }
      else if (k === 'Enter' || k === ' ') { var v = $('#v'); if (v.paused) v.play(); else v.pause(); e.preventDefault(); }
      return;
    }
    if (inInput && k === 'Enter') { addAccount(); e.preventDefault(); return; }
    if (inInput && (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Backspace')) return;
    if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown') { nav(k); e.preventDefault(); }
    else if ((k === 'Delete' || k === 'ContextMenu') && document.activeElement && document.activeElement.hasAttribute('data-u')) {
      var u = document.activeElement.getAttribute('data-u');
      accounts = accounts.filter(function (x) { return x !== u; }); save(); chips(); $('#add').focus(); e.preventDefault();
    }
  });
  $('#v').addEventListener('ended', function () { if (idx + 1 < list.length) play(idx + 1); });
  chips();
  if (accounts.length) load(accounts[0]); else $('#add').focus();
})();
