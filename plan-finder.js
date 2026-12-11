/* AI with Chanakian – "Find your plan" quiz. No AI, no cost: tap answers, get a plan. */
(function () {
  'use strict';
  var root = document.getElementById('pf-card');
  if (!root) return;

  var WHATSAPP = '918056327917';
  var CALENDLY = 'https://calendly.com/chanakian-p/30min';

  var PLANS = {
    'A.01': { name: 'AI Coworker Basics', price: '₹2,499', kind: 'coworker',
      incl: '4-hour live workshop organised by role. You leave with your own prompt library.' },
    'A.02': { name: 'Personal AI Coworker Setup', price: '₹7,999', kind: 'coworker',
      incl: '4 one-to-one sessions on your actual work, set up in your own account.' },
    'A.03': { name: 'Team AI Coworker Day', price: 'from ₹40,000', kind: 'coworker',
      incl: 'Half or full day for your team of up to 20 people, organised by department.' },
    'B.01': { name: 'AI Co-Founder Audit', price: '₹4,999', kind: 'cofounder',
      incl: '90-minute review of your week and a written map of 5 jobs to hand to AI. The fee is credited if you upgrade.' },
    'B.02': { name: 'AI Co-Founder Setup', price: '₹24,999', kind: 'cofounder',
      incl: '30 days, 6 sessions plus one staff session. Your AI co-founder, built and running. Our most chosen plan.' },
    'B.03': { name: 'Co-Founder on Call', price: '₹9,999/month', kind: 'cofounder',
      incl: '2 sessions a month, WhatsApp support and one new workflow every month.' }
  };

  // Questions. `show` decides whether a question applies; options can depend on earlier answers.
  var QUESTIONS = [
    { id: 'role', q: 'Who are you?', sub: 'Pick the one closest to you.',
      opts: function () { return [
        { v: 'employee', t: 'I work in a company', s: 'HR, sales, marketing, admin, operations…' },
        { v: 'owner', t: 'I run my own business', s: 'Clinic, salon, shop, agency, practice…' }
      ]; } },
    { id: 'who', q: 'Who is this for?', sub: '',
      opts: function (a) { return a.role === 'owner' ? [
        { v: 'me', t: 'Mostly me', s: 'I want AI to take work off my plate.' },
        { v: 'team', t: 'Me and my staff', s: 'I want my team using it too.' }
      ] : [
        { v: 'me', t: 'Just me', s: 'I want to be faster at my own job.' },
        { v: 'team', t: 'My whole team', s: 'I manage or train a team of people.' }
      ]; } },
    { id: 'help', q: 'How much help do you want?', sub: '',
      show: function (a) { return !(a.role === 'employee' && a.who === 'team'); },
      opts: function (a) { return a.role === 'owner' ? [
        { v: 'start', t: 'Show me where to start', s: 'I want a clear plan before I commit.' },
        { v: 'setup', t: 'Set it all up with me', s: 'Build it with me, one-to-one, until it runs.' },
        { v: 'ongoing', t: 'I want ongoing support', s: 'I am using AI already. Keep me growing every month.' }
      ] : [
        { v: 'start', t: 'Teach me the basics', s: 'A quick, low-cost start.' },
        { v: 'setup', t: 'Set it up on my real work', s: 'One-to-one, built around my job.' }
      ]; } },
    { id: 'goal', q: 'What do you most want AI to do?', sub: 'This helps Chanakian prepare for you.',
      opts: function (a) { return a.role === 'owner' ? [
        { v: 'follow-ups', t: 'Customer follow-ups', s: 'Reminders, recalls, no more lost leads.' },
        { v: 'marketing', t: 'Marketing & posts', s: 'Instagram, offers, Google reviews.' },
        { v: 'WhatsApp replies', t: 'WhatsApp replies', s: 'Answer enquiries fast and consistently.' },
        { v: 'staff training and SOPs', t: 'Staff training & SOPs', s: 'Systems my team can follow.' }
      ] : [
        { v: 'emails and reports', t: 'Emails & reports', s: 'Write faster, sound better.' },
        { v: 'presentations and documents', t: 'Decks & documents', s: 'Proposals, slides, summaries.' },
        { v: 'research and ideas', t: 'Research & ideas', s: 'Think, plan and analyse faster.' },
        { v: 'social media posts', t: 'Social posts', s: 'Content for work or my brand.' }
      ]; } }
  ];

  var answers = {};
  var step = 0;

  function track(name, params) { try { if (window.gtag) gtag('event', name, params || {}); } catch (e) {} }
  function active() { return QUESTIONS.filter(function (q) { return !q.show || q.show(answers); }); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function pick(a) {
    if (a.role === 'employee') {
      if (a.who === 'team') return 'A.03';
      return a.help === 'setup' ? 'A.02' : 'A.01';
    }
    if (a.help === 'setup') return 'B.02';
    if (a.help === 'ongoing') return 'B.03';
    return 'B.01';
  }

  function why(code, a) {
    var g = a.goal ? ' — starting with your ' + a.goal + '.' : '.';
    switch (code) {
      case 'A.01': return 'You want a quick, low-cost start. In one workshop you learn how to use AI for your role' + g;
      case 'A.02': return 'You want AI built around your real work, not theory. We set it up together in your own account' + g;
      case 'A.03': return 'You want your whole team using AI the same way. One focused day, organised by department' + g;
      case 'B.01': return 'The best first step for an owner: we map exactly which jobs in your week AI should take over' + g;
      case 'B.02': return 'You want it done properly. In 30 days we build your AI co-founder and get it running' +
        (a.who === 'team' ? ', with a session for your staff too' : '') + g;
      case 'B.03': return 'You are already moving. Every month we add a new workflow and keep you supported on WhatsApp' + g;
    }
    return '';
  }

  function progress(card, i, total) {
    var top = el('div', 'pf-top');
    var dots = el('div', 'pf-steps');
    for (var k = 0; k < total; k++) {
      var d = el('i');
      if (k <= i) d.className = 'on';
      dots.appendChild(d);
    }
    top.appendChild(dots);
    top.appendChild(el('span', 'pf-count', i < total ? 'QUESTION ' + (i + 1) + ' OF ' + total : 'YOUR PLAN'));
    card.appendChild(top);
  }

  function render() {
    var qs = active();
    root.innerHTML = '';
    var card = el('div', 'pf-anim');
    card.style.cssText = 'display:flex;flex-direction:column;gap:22px;flex:1';

    if (step >= qs.length) return renderResult(card, qs.length);

    var q = qs[step];
    progress(card, step, qs.length);
    card.appendChild(el('h3', 'pf-q', q.q));
    if (q.sub) card.appendChild(el('p', 'pf-sub', q.sub));

    var opts = el('div', 'pf-opts');
    q.opts(answers).forEach(function (o) {
      var b = el('button', 'pf-opt' + (answers[q.id] === o.v ? ' sel' : ''));
      b.type = 'button';
      b.appendChild(el('b', null, o.t));
      b.appendChild(el('small', null, o.s));
      b.addEventListener('click', function () {
        answers[q.id] = o.v;
        if (step === 0) track('plan_finder_start');
        track('plan_finder_answer', { question: q.id, answer: o.v });
        // Clear answers that no longer apply after a change.
        if (q.id === 'role') { delete answers.who; delete answers.help; delete answers.goal; }
        if (q.id === 'who') { delete answers.help; }
        step++;
        render();
      });
      opts.appendChild(b);
    });
    card.appendChild(opts);

    if (step > 0) {
      var back = el('button', 'pf-back', '← Back');
      back.type = 'button';
      back.addEventListener('click', function () { step--; render(); });
      card.appendChild(back);
    }
    root.appendChild(card);
  }

  function renderResult(card, total) {
    var code = pick(answers);
    var p = PLANS[code];
    track('plan_finder_result', { offer: code });

    progress(card, total, total);
    card.appendChild(el('span', 'pf-res-label', 'RECOMMENDED FOR YOU · ' + code));
    var head = el('div');
    head.style.cssText = 'display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:8px 20px';
    head.appendChild(el('h3', 'pf-res-name', p.name));
    head.appendChild(el('span', 'pf-res-price', p.price));
    card.appendChild(head);
    card.appendChild(el('p', 'pf-res-why', why(code, answers)));
    card.appendChild(el('p', 'pf-res-incl', 'What you get: ' + p.incl));

    var ctas = el('div', 'pf-ctas');
    var dlg = document.getElementById('form-' + p.kind);
    if (dlg && dlg.showModal) {
      var f = el('button', 'pf-btn red', 'Send my details ↗');
      f.type = 'button';
      f.addEventListener('click', function () { track('plan_finder_cta', { cta: 'form', offer: code }); dlg.showModal(); });
      ctas.appendChild(f);
    }
    var msg = 'Hi Chanakian! I used the plan finder on your website and it suggested ' + p.name + ' (' + p.price + ')' +
      (answers.goal ? '. I mainly want AI to help with ' + answers.goal : '') + '. Can we talk?';
    var wa = el('a', 'pf-btn wa', 'Ask on WhatsApp');
    wa.href = 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(msg);
    wa.target = '_blank'; wa.rel = 'noopener';
    wa.addEventListener('click', function () { track('plan_finder_cta', { cta: 'whatsapp', offer: code }); });
    ctas.appendChild(wa);
    card.appendChild(ctas);

    var links = el('div', 'pf-links');
    var cal = el('a', null, 'Book a 30-min call');
    cal.href = CALENDLY; cal.target = '_blank'; cal.rel = 'noopener';
    cal.addEventListener('click', function () { track('plan_finder_cta', { cta: 'calendly', offer: code }); });
    links.appendChild(cal);
    var chat = el('a', null, 'Not sure? Talk to CK-AI Assistant');
    chat.href = '#ai-assistant';
    links.appendChild(chat);
    var again = el('button', null, 'Start again');
    again.type = 'button';
    again.addEventListener('click', function () { answers = {}; step = 0; render(); });
    links.appendChild(again);
    card.appendChild(links);

    root.appendChild(card);
  }

  render();
})();
