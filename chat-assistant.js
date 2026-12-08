/* AI with Chanakian – "Find your AI path" chat assistant.
   Talks to the Supabase function `website-chat`, which holds the Claude API key. */
(function () {
  'use strict';
  var ENDPOINT = 'https://yztkcryvfekaotdjzubw.supabase.co/functions/v1/website-chat';
  var WHATSAPP = '918056327917';
  var CALENDLY = 'https://calendly.com/chanakian-p/30min';
  var TITLE = 'CK-AI Assistant';
  var GREETING = "Hi! 👋 I'm CK-AI Assistant. I'll help you find the right way to start with AI in 3 quick questions.\n\nFirst: are you working in a job, or do you run your own business?";
  var OFFERS = {
    'A.01': 'AI Coworker Basics · ₹2,499',
    'A.02': 'Personal AI Coworker Setup · ₹7,999',
    'A.03': 'Team AI Coworker Day · from ₹40,000',
    'B.01': 'AI Co-Founder Audit · ₹4,999',
    'B.02': 'AI Co-Founder Setup · ₹24,999',
    'B.03': 'Co-Founder on Call · ₹9,999/mo'
  };
  var KEY = 'awc_chat_v1';
  var history = [];
  var busy = false;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function track(name, params) {
    try { if (window.gtag) gtag('event', name, params || {}); } catch (e) {}
  }

  // ---------- UI ----------
  var root = el('div', 'awc-root');
  var launcher = el('button', 'awc-launcher');
  launcher.type = 'button';
  launcher.setAttribute('aria-label', 'Talk to CK-AI Assistant');
  launcher.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M12 3C6.5 3 2 6.9 2 11.7c0 2.4 1.1 4.6 3 6.2L4.3 21l3.6-1.8c1.2.4 2.6.6 4.1.6 5.5 0 10-3.9 10-8.7S17.5 3 12 3z"/></svg><span>TALK TO CK-AI ASSISTANT</span>';

  var panel = el('div', 'awc-panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', TITLE);
  panel.hidden = true;

  var head = el('div', 'awc-head');
  var htxt = el('div', 'awc-head-txt');
  htxt.appendChild(el('strong', null, 'CK-AI ASSISTANT'));
  htxt.appendChild(el('small', null, 'AI assistant · replies in seconds'));
  var acts = el('div', 'awc-head-actions');
  var resetBtn = el('button', 'awc-icon', '↺'); resetBtn.type = 'button'; resetBtn.title = 'Start over';
  var closeBtn = el('button', 'awc-icon', '×'); closeBtn.type = 'button'; closeBtn.title = 'Close';
  acts.appendChild(resetBtn); acts.appendChild(closeBtn);
  head.appendChild(htxt); head.appendChild(acts);

  var log = el('div', 'awc-log');
  log.setAttribute('aria-live', 'polite');

  var form = el('form', 'awc-form');
  var input = el('textarea', 'awc-input');
  input.rows = 1; input.maxLength = 800; input.placeholder = 'Type your answer…';
  var send = el('button', 'awc-send', '➤'); send.type = 'submit'; send.setAttribute('aria-label', 'Send');
  form.appendChild(input); form.appendChild(send);

  var foot = el('div', 'awc-foot', 'AI can make mistakes. Chanakian confirms every detail personally.');

  panel.appendChild(head); panel.appendChild(log); panel.appendChild(form); panel.appendChild(foot);
  root.appendChild(panel); root.appendChild(launcher);
  document.body.appendChild(root);

  // ---------- Rendering ----------
  function bubble(role, text) {
    var b = el('div', 'awc-msg awc-' + role);
    text.split(/\n+/).forEach(function (line, i) {
      if (i) b.appendChild(document.createElement('br'));
      b.appendChild(document.createTextNode(line));
    });
    log.appendChild(b);
    log.scrollTop = log.scrollHeight;
  }

  function card(code) {
    var label = OFFERS[code] || code;
    var c = el('div', 'awc-card');
    c.appendChild(el('small', null, 'RECOMMENDED FOR YOU · ' + code));
    c.appendChild(el('strong', null, label));

    var kind = code.charAt(0) === 'A' ? 'coworker' : 'cofounder';
    var dlg = document.getElementById('form-' + kind);
    if (dlg && dlg.showModal) {
      var f = el('button', 'awc-btn awc-btn-primary', 'Send my details ↗');
      f.type = 'button';
      f.addEventListener('click', function () {
        track('chat_cta', { cta: 'form', offer: code });
        toggle(false);
        dlg.showModal();
      });
      c.appendChild(f);
    }
    var wa = el('a', 'awc-btn awc-btn-wa', 'Ask on WhatsApp');
    wa.href = 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent('Hi Chanakian! I used the assistant on your website and it suggested ' + label.split(' · ')[0] + '. Can we talk?');
    wa.target = '_blank'; wa.rel = 'noopener';
    wa.addEventListener('click', function () { track('chat_cta', { cta: 'whatsapp', offer: code }); });
    c.appendChild(wa);

    var cal = el('a', 'awc-link', 'Or book a 30-min call');
    cal.href = CALENDLY; cal.target = '_blank'; cal.rel = 'noopener';
    cal.addEventListener('click', function () { track('chat_cta', { cta: 'calendly', offer: code }); });
    c.appendChild(cal);

    log.appendChild(c);
    log.scrollTop = log.scrollHeight;
  }

  function typing(on) {
    var t = log.querySelector('.awc-typing');
    if (on && !t) {
      t = el('div', 'awc-msg awc-assistant awc-typing');
      t.innerHTML = '<span></span><span></span><span></span>';
      log.appendChild(t);
      log.scrollTop = log.scrollHeight;
    } else if (!on && t) t.remove();
  }

  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(history)); } catch (e) {} }
  function load() { try { return JSON.parse(sessionStorage.getItem(KEY)) || []; } catch (e) { return []; } }

  function renderAll() {
    log.innerHTML = '';
    bubble('assistant', GREETING);
    history.forEach(function (m) {
      bubble(m.role, m.content);
      if (m.recommend) card(m.recommend);
    });
  }

  // ---------- Send ----------
  function submit(text) {
    text = (text || '').trim();
    if (!text || busy) return;
    busy = true; send.disabled = true;
    if (!history.length) track('chat_start');
    history.push({ role: 'user', content: text });
    bubble('user', text);
    save();
    input.value = ''; autosize();
    typing(true);

    var payload = [{ role: 'user', content: '(Visitor opened the chat.)' }, { role: 'assistant', content: GREETING }]
      .concat(history.map(function (m) { return { role: m.role, content: m.content }; }));

    function fail(msg) {
      typing(false);
      history.pop(); save();
      bubble('assistant', msg);
    }

    fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: payload }) })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok || !res.d.reply) return fail((res.d && res.d.error) || 'Something went wrong. Please try again.');
        typing(false);
        var msg = { role: 'assistant', content: res.d.reply };
        if (res.d.recommend) { msg.recommend = res.d.recommend; track('chat_recommend', { offer: res.d.recommend }); }
        history.push(msg); save();
        bubble('assistant', res.d.reply);
        if (res.d.recommend) card(res.d.recommend);
      })
      .catch(function () { fail('Connection problem. Please try again, or message Chanakian on WhatsApp.'); })
      .then(function () { busy = false; send.disabled = false; input.focus(); });
  }

  function autosize() {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 110) + 'px';
  }

  function toggle(open) {
    panel.hidden = !open;
    root.classList.toggle('awc-open', open);
    if (open) {
      if (!log.childNodes.length) renderAll();
      track('chat_open');
      setTimeout(function () { input.focus(); }, 50);
    }
  }

  launcher.addEventListener('click', function () { toggle(panel.hidden); });
  closeBtn.addEventListener('click', function () { toggle(false); });
  resetBtn.addEventListener('click', function () { history = []; save(); renderAll(); });
  form.addEventListener('submit', function (e) { e.preventDefault(); submit(input.value); });
  input.addEventListener('input', autosize);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(input.value); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) toggle(false); });
  // Any link to #ai-assistant (or element with class awc-open-chat) opens the chat.
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('.awc-open-chat, a[href="#ai-assistant"]');
    if (t) { e.preventDefault(); toggle(true); }
  });

  history = load();
})();
