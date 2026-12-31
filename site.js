(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var CONFIG = window.HEALO_CONFIG, DETAILS = window.HEALO;

  /* ---------- Business details, from the JSON block at the top of this file ---------- */
  $$('[data-detail]').forEach(function (el) {
    var key = el.dataset.detail, value = String(DETAILS[key] || '').trim();
    el.textContent = value;
    if (key === 'email' && value) el.href = 'mailto:' + value;
    if (key === 'phone' && value) {
      var call = document.createElement('a');
      call.className = 'link';
      call.href = 'tel:' + value.replace(/[^\d+]/g, '');
      call.textContent = value;
      el.replaceChildren(call);
    }
    // A blank detail hides its whole labelled row.
    if (!value && el.tagName === 'DD') el.parentElement.hidden = true;
  });

  /* ---------- Payment switch, from details.js ---------- */
  var canPay = DETAILS.paymentsEnabled === true && (DETAILS.paymentMethods || []).some(function (m) {
    return m.enabled === true && (m.link === 'invoice-lookup' || /^https:\/\//.test(m.link));
  });
  $$('[data-pay]').forEach(function (el) { el.hidden = (el.dataset.pay === 'on') !== canPay; });

  /* ---------- Content ---------- */
  // Prices and specialties live in content.js
  var CONTENT = window.CONTENT || { prices: [], specialties: [] };
  var COSTS = CONTENT.prices, SPECIALTIES = CONTENT.specialties;
  var STATES = 'Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|District of Columbia|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming|US territory'.split('|');

  var usd = function (n) { return '$' + n.toLocaleString('en-US'); };
  var range = function (r) { return usd(r[0]) + ' to ' + usd(r[1]); };
  var bar = function (r, max, cls) {
    return '<div class="track ' + cls + '"><i style="--from:' + (r[0] / max * 100).toFixed(1) + '%;--to:' + (r[1] / max * 100).toFixed(1) + '%"></i></div>';
  };

  if ($('#cost-rows')) $('#cost-rows').innerHTML = COSTS.map(function (c) {
    return '<tr data-group="' + c.group + '"><th scope="row">' + c.name + '<span class="unit">' + c.unit + '</span></th>' +
      '<td data-label="US, Estimated Range (Non-Binding)">' + range(c.us) + '</td>' +
      '<td data-label="India, Estimated Range (Non-Binding)" class="text-accent font-semibold">' + range(c.india) + '</td>' +
      '<td class="bars"><div aria-hidden="true">' + bar(c.us, c.us[1], '') + bar(c.india, c.us[1], 'india') + '</div></td></tr>';
  }).join('');

  var SPEC_ART = {"Orthopedics": "<path d=\"M27 8v22c0 7-11 8-11 19 0 9 12 10 20 4 8 6 20 5 20-4 0-11-11-12-11-19V8\"/><path d=\"M15 65h42c1 9-10 10-11 18v6M15 65c-1 9 10 10 11 18v6\"/>", "Cardiology": "<path d=\"M36 80C14 62 6 48 8 34 11 18 28 16 36 30c8-14 25-12 28 4 2 14-6 28-28 46Z\"/><path d=\"M10 48h14l5-10 8 20 6-10h19\"/>", "Spine": "<path d=\"M28 12h20l4 8-4 6H28l-4-6ZM26 32h20l4 8-4 6H26l-4-6ZM26 52h20l4 8-4 6H26l-4-6ZM29 72h20l4 7-4 6H29l-4-6ZM52 20h9M50 40h9M50 60h9M53 79h8\"/>", "Dental": "<path d=\"M36 22c-10-9-26-6-26 12 0 14 6 18 8 30 2 11 3 18 8 18 6 0 4-20 10-20s4 20 10 20c5 0 6-7 8-18 2-12 8-16 8-30 0-18-16-21-26-12Z\"/><path d=\"M20 32c1-5 5-7 9-6\"/>", "Bariatric": "<path d=\"M28 10v14c0 8-16 8-16 28 0 20 16 30 30 30 16 0 22-12 22-26 0-16-8-22-16-20-8 2-10-4-10-12V10\"/><path d=\"M36 40c-6 6-6 22 4 30\" stroke-dasharray=\"4 5\"/>", "General Surgery": "<path d=\"M18 12v20a16 16 0 0 0 32 0V12M18 12h-6M50 12h6M34 48v12a16 16 0 0 0 20 14\"/><circle cx=\"59\" cy=\"66\" r=\"8\"/>"};
  if ($('#spec-grid')) $('#spec-grid').innerHTML = SPECIALTIES.map(function (s) {
    return '<article class="spec rise"><svg class="draw" viewBox="0 0 72 96" aria-hidden="true">' + SPEC_ART[s.name].replace(/<(path|circle)/g, '<$1 pathLength="1"') + '</svg>' +
      '<div><h3>' + s.name + '</h3><p>' + s.items + '</p>' +
      '<a class="link" href="#consultation" data-specialty="' + s.name + '">Ask about ' + (s.ask || s.name.toLowerCase()) + '</a></div></article>';
  }).join('');

  if ($('#intake')) {
  STATES.forEach(function (s) { $('#state').add(new Option(s, s)); });
  SPECIALTIES.forEach(function (s) { $('#specialty').add(new Option(s.name, s.name)); });
  $('#specialty').add(new Option('Not sure yet', 'Not sure yet'));
  }
  $('#year').textContent = new Date().getFullYear();

  $$('[data-specialty]').forEach(function (a) {
    a.addEventListener('click', function () { $('#specialty').value = a.dataset.specialty; $('#specialty').dispatchEvent(new Event('change')); });
  });

  if ($('#cost-rows')) (function () {
  /* ---------- Cost filter ---------- */
  var chips = $$('[data-filter]');
  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      var n = 0;
      chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c === chip)); });
      $$('#cost-rows tr').forEach(function (row) {
        row.hidden = chip.dataset.filter !== 'all' && row.dataset.group !== chip.dataset.filter;
        if (!row.hidden) n++;
      });
      $('#filter-status').textContent = 'Showing ' + n + (n === 1 ? ' procedure' : ' procedures');
    });
  });
  })();

  /* ---------- Scroll story: no library, one scroll reader, transforms only ---------- */
  (function () {
    var root = document.documentElement;
    var still = matchMedia('(prefers-reduced-motion: reduce)');
    var clamp = function (n, a, b) { return Math.min(b, Math.max(a, n)); };

    // Things that enter once
    $$('.spec-grid, .guide-grid').forEach(function (g) { $$('.rise', g).forEach(function (el, i) { el.style.setProperty('--n', i % 3); }); });
    var seen = new IntersectionObserver(function (list) {
      list.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add(e.target.id === 'cost-rows' ? 'bars-in' : 'in'); seen.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -10% 0px' });
    $$('.rise, #cost-rows').forEach(function (el) { seen.observe(el); });

    // Which part of the page you are in
    var links = $$('header a.navlink[href^="#"]');
    var spy = new IntersectionObserver(function (list) {
      list.forEach(function (e) {
        links.forEach(function (a) {
          if (a.getAttribute('href') !== '#' + e.target.id) return;
          if (e.isIntersecting) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -54% 0px' });
    links.forEach(function (a) { var t = $(a.getAttribute('href')); if (t && a.closest('.hidden')) spy.observe(t); });

    var bar = function () { root.style.setProperty('--read', (scrollY / Math.max(1, root.scrollHeight - innerHeight)).toFixed(4)); };
    if (!$('.hero')) { addEventListener('scroll', bar, { passive: true }); bar(); return; }

    var hero = $('.hero'), route = $('#route'), plane = $('#plane'), layers = $$('.hero-art [data-depth]');
    var len = route.getTotalLength(), flown = 0, goal = 0, intro = 0;
    var steps = $$('.jstep'), scenes = $$('.scene'), stepLinks = $$('.stage-nav a'), track = $('.track-line'), settle = $('.settle'), current = 0;
    route.style.strokeDasharray = len;

    function fly(t) {
      var at = route.getPointAtLength(t * len), a = route.getPointAtLength(Math.max(0, t * len - 2)), b = route.getPointAtLength(Math.min(len, t * len + 2));
      plane.setAttribute('transform', 'translate(' + at.x.toFixed(1) + ' ' + at.y.toFixed(1) + ') rotate(' + (Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI).toFixed(1) + ')');
      route.style.strokeDashoffset = len * (1 - t);
    }

    function setStep(i) {
      if (i === current && steps[i].classList.contains('is-on')) return;
      current = i;
      steps.forEach(function (el, n) { el.classList.toggle('is-on', n === i); });
      scenes.forEach(function (el, n) { el.classList.toggle('is-on', n === i); });
      stepLinks.forEach(function (el, n) { if (n === i) el.setAttribute('aria-current', 'step'); else el.removeAttribute('aria-current'); });
    }

    var asked = false;
    function read() {
      asked = false;
      var y = scrollY, vh = innerHeight;
      bar();

      var h = hero.offsetHeight;
      if (y < h) {
        goal = still.matches ? 1 : clamp(.3 + y / (h * .75) * .7, 0, 1);
        if (!still.matches) layers.forEach(function (g) { g.setAttribute('transform', 'translate(0 ' + (-y * g.dataset.depth).toFixed(1) + ')'); });
        wake();
      }

      // The line you are reading sits just under the picture on phones, mid-screen on desktop
      var line = innerWidth >= 1024 ? vh * .5 : Math.min(vh * .72, $('.stage').getBoundingClientRect().height + 72 + 90);
      var first = steps[0].getBoundingClientRect(), last = steps[steps.length - 1].getBoundingClientRect();
      if (first.top < vh && last.bottom > 0) {
        var on = 0;
        steps.forEach(function (el, n) { if (el.getBoundingClientRect().top <= line) on = n; });
        setStep(on);
        var box = steps[on].getBoundingClientRect();
        track.style.setProperty('--p', clamp((on + clamp((line - box.top) / box.height, 0, 1)) / steps.length, 0, 1).toFixed(4));
      }

      if (!still.matches) settle.style.setProperty('--settle', (.94 + .06 * clamp((vh - settle.getBoundingClientRect().top) / (vh * .55), 0, 1)).toFixed(4));
    }
    function ask() { if (!asked) { asked = true; requestAnimationFrame(read); } }

    // The plane eases toward where the scroll puts it, then rests
    var flying = false;
    function wake() { if (!flying) { flying = true; requestAnimationFrame(step); } }
    function step() {
      flown = still.matches ? goal : flown + (goal - flown) * .08;
      if (Math.abs(goal - flown) < .0005) { flown = goal; flying = false; }
      fly(flown);
      if (flying) requestAnimationFrame(step);
    }

    addEventListener('scroll', ask, { passive: true });
    addEventListener('resize', ask);
    fly(0); setStep(0); read();
  })();

  /* ---------- Mobile menu ---------- */
  var menu = $('#mobile-menu'), menuButton = $('#menu-button');
  function setMenu(open) {
    menu.hidden = !open;
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    $('#menu-lines').setAttribute('d', open ? 'M6 6l12 12M18 6L6 18' : 'M4 7h16M4 12h16M4 17h16');
  }
  menuButton.addEventListener('click', function () { setMenu(menu.hidden); });
  $$('a', menu).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuButton.focus(); }
  });

  /* ---------- Policy dialogs: also open from a direct link such as /#privacy-policy ---------- */
  function openPolicy(id) {
    var d = document.getElementById(id);
    if (d && d.matches('dialog.policy') && !d.open) { d.showModal(); $('.sheet-body', d).scrollTop = 0; document.body.style.overflow = 'hidden'; }
  }
  $$('dialog.policy').forEach(function (d) {
    $('[data-close]', d).addEventListener('click', function () { d.close(); });
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    d.addEventListener('close', function () {
      document.body.style.overflow = '';
      if (location.hash === '#' + d.id) history.replaceState(null, '', location.pathname + location.search);
    });
    $$('a[href="#' + d.id + '"]').forEach(function (a) {
      a.addEventListener('click', function (e) { e.preventDefault(); openPolicy(d.id); });
    });
  });
  function fromHash() { if (location.hash.length > 1) openPolicy(location.hash.slice(1)); }
  window.addEventListener('hashchange', fromHash);
  fromHash();

  /* ---------- Cookie consent ---------- */
  var banner = $('#cookie-banner');
  function showBanner(show) {
    banner.hidden = !show;
    document.body.style.paddingBottom = show ? banner.offsetHeight + 'px' : '';
  }
  $$('[data-consent]').forEach(function (b) {
    b.addEventListener('click', function () { window.healoConsent.set(b.dataset.consent); showBanner(false); });
  });
  $('#cookie-settings').addEventListener('click', function () { showBanner(true); $('[data-consent]').focus(); });
  if (!window.healoConsent.current()) showBanner(true);

  if ($('#intake')) (function () {
  /* ---------- Intake form ---------- */
  var form = $('#intake'), submit = $('#submit'), done = $('#confirmation');
  form.noValidate = true;
  var MESSAGES = {
    name: 'Enter your name.', specialty: 'Select a specialty, or choose Not sure yet.', email: 'Enter an email address, like name@example.com.',
    phone: 'Enter a phone number with area code.', dob: 'Enter a past date.', consent: 'Check this box so we can handle your inquiry.'
  };
  var fields = Object.keys(MESSAGES).map(function (id) { return document.getElementById(id); });

  function setError(el, msg) {
    document.getElementById(el.id + '-err').textContent = msg;
    if (msg) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
  }
  var today = new Date(), iso = function (d) { return d.toISOString().slice(0, 10); };
  var adult = iso(new Date(Date.UTC(today.getFullYear() - 18, today.getMonth(), today.getDate())));
  $('#dob').max = iso(today);

  // Returns the message to show, or nothing when the field is fine.
  function problem(el) {
    var v = el.value.trim();
    if (el.type === 'checkbox') return el.checked ? '' : MESSAGES.consent;
    if (el.id === 'email') {
      if (!v) return $('#phone').value.trim() ? '' : 'Enter an email or a phone number.';
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : MESSAGES.email;
    }
    if (el.id === 'phone') {
      var digits = v.replace(/\D/g, '').length;
      return !v || (digits >= 10 && digits <= 15) ? '' : MESSAGES.phone;
    }
    if (el.id === 'dob') {
      if (el.validity.badInput || (v && (v > iso(today) || v < '1900-01-01'))) return MESSAGES.dob;
      return v > adult && $('#patient').value !== 'My child' ? 'For a patient under 18, a parent or guardian must send this. Choose My child above.' : '';
    }
    return v ? '' : MESSAGES[el.id];
  }
  function check(el) { var msg = problem(el); setError(el, msg); return !msg; }
  $('#phone').addEventListener('input', function () { if ($('#email').getAttribute('aria-invalid')) check($('#email')); });
  $('#patient').addEventListener('change', function () { if ($('#dob').getAttribute('aria-invalid')) check($('#dob')); });
  fields.forEach(function (el) {
    el.addEventListener(el.matches('input:not([type=checkbox])') ? 'input' : 'change', function () {
      if (el.getAttribute('aria-invalid')) check(el);
    });
  });

  function confirmState(title, text) {
    form.hidden = true;
    done.hidden = false;
    $('#confirm-title').textContent = title;
    $('#confirm-text').textContent = text;
    done.focus();
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    $('#form-err').textContent = '';
    var bad = fields.filter(function (el) { return !check(el); });
    if (bad.length) { if (bad[0].id === 'dob') $('#extra').open = true; bad[0].focus(); return; }
    if (form.elements.company_website.value) return; // filled only by bots

    if (!CONFIG.formEndpoint) {
      $('#form-err').textContent = 'This form is temporarily unavailable. Please email ' + DETAILS.email + ' instead.';
      return;
    }

    submit.disabled = true;
    submit.textContent = 'Sending';
    var data = { consent: true, consentTextVersion: CONFIG.consentTextVersion, consentAt: new Date().toISOString() };
    ['name', 'specialty', 'email', 'phone', 'patient', 'dob', 'state', 'timeline'].forEach(function (id) { data[id] = document.getElementById(id).value.trim(); });

    fetch(CONFIG.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (body) {
          if (!r.ok) throw new Error(body.error || 'HTTP ' + r.status);
          return body;
        });
      })
      .then(function () {
        // Nothing typed in the form is ever passed to Google.
        gtag('event', 'generate_lead');
        confirmState('Your request was received', 'A Healow coordinator will contact you about next steps. This is an administrative inquiry, not a medical consultation.');
        form.reset();
      })
      .catch(function (err) {
        $('#form-err').textContent = (err && err.message && err.message.indexOf('HTTP ') !== 0)
          ? err.message
          : 'Your request did not go through. Try again, or email ' + DETAILS.email + '.';
      })
      .then(function () { submit.disabled = false; submit.textContent = 'Request a Consultation'; });
  });
  $('#again').addEventListener('click', function () { form.reset(); done.hidden = true; form.hidden = false; $('#name').focus(); });
  })();

  /* ---------- Launch check ---------- */
  var todo = Object.keys(DETAILS).filter(function (k) { return k.indexOf('payment') !== 0 && k !== 'googleTagId' && !DETAILS[k]; });
  if (todo.length) console.warn('Healow launch check. Still blank: ' + todo.join(', '));
})();
