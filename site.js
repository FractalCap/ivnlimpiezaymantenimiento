/* IVN Limpieza y Mantención · sitio público
   - Registra visitas anónimas y su origen (redes sociales, Google, directo…)
   - Registra los clics a WhatsApp
   - Carga precios, imágenes y datos de contacto editados desde el panel */
(function () {
  'use strict';

  var CFG = window.IVN_CONFIG || {};
  var API = String(CFG.supabaseUrl || '').replace(/\/+$/, '');
  var KEY = String(CFG.supabaseAnonKey || '');
  var CONFIGURED = API.indexOf('http') === 0 && API.indexOf('TU-PROYECTO') === -1 && KEY.length > 20 && KEY.indexOf('PEGA_AQUI') === -1;
  var CACHE_KEY = 'ivn_content_v1';

  /* ---------- utilidades ---------- */
  function store(kind) {
    try { var s = window[kind]; var t = '__ivn'; s.setItem(t, t); s.removeItem(t); return s; } catch (e) { return null; }
  }
  var LS = store('localStorage');
  var SS = store('sessionStorage');
  function readJSON(s, k) { try { return s ? JSON.parse(s.getItem(k) || 'null') : null; } catch (e) { return null; } }
  function writeJSON(s, k, v) { try { if (s) s.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }
  function headers() {
    var h = { apikey: KEY, 'Content-Type': 'application/json' };
    if (KEY.indexOf('eyJ') === 0) h.Authorization = 'Bearer ' + KEY; // llave "anon" antigua (JWT)
    return h;
  }
  function cut(v, n) { return v ? String(v).slice(0, n) : null; }

  /* ---------- origen de la visita ---------- */
  var UTM_MAP = {
    facebook: ['facebook', 'fb', 'meta'], instagram: ['instagram', 'ig'], tiktok: ['tiktok', 'tt'],
    whatsapp: ['whatsapp', 'wa'], google: ['google', 'gads', 'adwords'], youtube: ['youtube', 'yt'],
    linkedin: ['linkedin'], x: ['twitter', 'x'], email: ['email', 'correo', 'mail', 'newsletter']
  };
  var REF_RULES = [
    [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, 'facebook'], [/(^|\.)instagram\.com$/, 'instagram'],
    [/(^|\.)tiktok\.com$/, 'tiktok'], [/(^|\.)(whatsapp\.com|wa\.me)$/, 'whatsapp'],
    [/(^|\.)google\.[a-z.]+$/, 'google'], [/(^|\.)bing\.com$/, 'bing'], [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'],
    [/(^|\.)(linkedin\.com|lnkd\.in)$/, 'linkedin'], [/(^|\.)(t\.co|twitter\.com|x\.com)$/, 'x'],
    [/(^|\.)pinterest\.[a-z.]+$/, 'pinterest'], [/(^|\.)yahoo\.[a-z.]+$/, 'yahoo'], [/(^|\.)duckduckgo\.com$/, 'duckduckgo']
  ];
  function detectSource() {
    var p = new URLSearchParams(location.search);
    var out = { source: null, referrer_host: null, utm_source: p.get('utm_source'), utm_medium: p.get('utm_medium'), utm_campaign: p.get('utm_campaign'), campaign: false };
    var utm = (out.utm_source || '').toLowerCase().trim();
    var host = '';
    try { host = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : ''; } catch (e) {}
    if (/(^|\.)(claude\.ai|claudeusercontent\.com)$/.test(host)) host = ''; // vista previa: cuenta como directo
    if (host && host !== location.hostname.replace(/^www\./, '')) out.referrer_host = host;
    if (utm) {
      out.campaign = true;
      out.source = utm.slice(0, 40);
      Object.keys(UTM_MAP).forEach(function (k) { if (UTM_MAP[k].indexOf(utm) !== -1) out.source = k; });
      return out;
    }
    if (p.get('fbclid')) { out.source = 'facebook'; out.campaign = true; return out; }
    if (p.get('ttclid')) { out.source = 'tiktok'; out.campaign = true; return out; }
    if (p.get('gclid') || p.get('gbraid') || p.get('wbraid')) { out.source = 'google'; out.campaign = true; return out; }
    if (!out.referrer_host) { out.source = host ? null : 'directo'; return out; } // null = navegación interna
    for (var i = 0; i < REF_RULES.length; i++) if (REF_RULES[i][0].test(out.referrer_host)) { out.source = REF_RULES[i][1]; return out; }
    out.source = 'otros';
    return out;
  }
  function getSession() {
    var det = detectSource();
    var s = readJSON(SS, 'ivn_session');
    var external = det.campaign || (det.source && det.source !== 'directo');
    // Nueva sesión, o una sesión "directa" que ahora llega desde una red/campaña.
    if (!s || (external && (det.campaign || s.source === 'directo'))) {
      s = {
        id: s ? s.id : uuid(),
        source: det.source || 'directo', referrer_host: det.referrer_host,
        utm_source: det.utm_source, utm_medium: det.utm_medium, utm_campaign: det.utm_campaign
      };
      writeJSON(SS, 'ivn_session', s);
    }
    return s;
  }
  function visitorId() {
    var v = LS && LS.getItem('ivn_visitor');
    if (!v) { v = uuid(); try { LS && LS.setItem('ivn_visitor', v); } catch (e) {} }
    return v;
  }
  function device() {
    var ua = navigator.userAgent || '';
    if (/iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return 'tablet';
    if (/Mobi|Android|iPhone|iPod/i.test(ua)) return 'mobile';
    return 'desktop';
  }
  function isBot() {
    return navigator.webdriver || /bot|crawl|spider|slurp|lighthouse|headless|preview/i.test(navigator.userAgent || '');
  }
  function trackingOff() { return isBot() || (LS && LS.getItem('ivn_no_track') === '1'); }
  function cleanPath() {
    var last = (location.pathname || '/').split('/').pop() || '';
    return (last === '' || last === 'index.html' ? '/' : '/' + last).slice(0, 200);
  }

  // Modo demostración (sin Supabase): las visitas se guardan solo en este navegador.
  function demoSave(body) {
    var list = readJSON(LS, 'ivn_demo_events') || [];
    body.t = Date.now();
    list.push(body);
    if (list.length > 5000) list = list.slice(-5000);
    writeJSON(LS, 'ivn_demo_events', list);
  }

  function send(event, extra) {
    if (trackingOff()) return;
    var s = getSession();
    var body = {
      event: event, path: cleanPath(), source: cut(s.source, 40), referrer_host: cut(s.referrer_host, 120),
      utm_source: cut(s.utm_source, 100), utm_medium: cut(s.utm_medium, 100), utm_campaign: cut(s.utm_campaign, 100),
      device: device(), visitor_id: visitorId(), session_id: s.id, label: extra && extra.label ? cut(extra.label, 80) : null
    };
    if (!CONFIGURED) { demoSave(body); return; }
    try {
      fetch(API + '/rest/v1/analytics_events', {
        method: 'POST', keepalive: true,
        headers: Object.assign(headers(), { Prefer: 'return=minimal' }),
        body: JSON.stringify(body)
      }).catch(function () {});
    } catch (e) {}
  }

  /* ---------- WhatsApp ---------- */
  var settings = {};
  function digits(v) { return String(v || '').replace(/\D/g, ''); }
  function waDisplay(v) {
    var d = digits(v);
    if (!d) return '';
    if (d.length === 11 && d.indexOf('569') === 0) return '+56 9 ' + d.slice(3, 7) + ' ' + d.slice(7);
    return '+' + d;
  }
  function applyWhatsApp() {
    var num = digits(settings.whatsapp) || digits(CFG.whatsapp);
    var links = document.querySelectorAll('[data-wa]');
    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      if (!num) continue;
      var msg = a.getAttribute('data-wa') || settings.whatsapp_message || 'Hola IVN Limpieza, quiero cotizar un servicio de aseo.';
      a.href = 'https://wa.me/' + num + (msg ? '?text=' + encodeURIComponent(msg) : '');
      a.target = '_blank';
      a.rel = 'noopener';
    }
  }
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('[data-wa]') : null;
    if (!a) return;
    send('whatsapp_click', { label: a.getAttribute('data-wa-label') || (a.textContent || '').trim() });
  }, true);

  /* ---------- contenido editable ---------- */
  var CLP = (window.Intl && Intl.NumberFormat) ? new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }) : null;
  function money(n) { return CLP ? CLP.format(n) : '$' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }

  function applySettings(s) {
    settings = s || {};
    var vals = {
      city: settings.city || '', comunas: settings.comunas || '', email: settings.email || '',
      about: settings.about || '', mission: settings.mission || '', vision: settings.vision || '',
      whatsapp_display: waDisplay(settings.whatsapp || CFG.whatsapp)
    };
    var els = document.querySelectorAll('[data-setting]');
    for (var i = 0; i < els.length; i++) {
      var key = els[i].getAttribute('data-setting');
      if (!els[i].hasAttribute('data-default')) els[i].setAttribute('data-default', els[i].textContent);
      els[i].textContent = vals[key] || els[i].getAttribute('data-default');
    }
    var mails = document.querySelectorAll('a[data-mail]');
    for (var m = 0; m < mails.length; m++) if (vals.email) mails[m].href = 'mailto:' + vals.email;
    var tels = document.querySelectorAll('a[data-tel]'), num = digits(settings.whatsapp || CFG.whatsapp);
    for (var t = 0; t < tels.length; t++) if (num) tels[t].href = 'tel:+' + num;
    var show = document.querySelectorAll('[data-show-if]');
    for (var j = 0; j < show.length; j++) show[j].hidden = !vals[show[j].getAttribute('data-show-if')];

    var logos = document.querySelectorAll('img[data-logo]');
    for (var k = 0; k < logos.length; k++) {
      if (!logos[k].hasAttribute('data-src-default')) logos[k].setAttribute('data-src-default', logos[k].getAttribute('src'));
      logos[k].src = settings.logo_url || logos[k].getAttribute('data-src-default');
    }
    var hero = document.querySelector('img[data-hero-photo]');
    var heroArt = document.querySelector('[data-hero-default]');
    if (hero && heroArt) {
      if (settings.hero_image_url) { hero.src = settings.hero_image_url; hero.hidden = false; heroArt.hidden = true; }
      else { hero.hidden = true; heroArt.hidden = false; }
    }
    applyWhatsApp();
    updateSchema();
  }

  function upFirst(v) { v = String(v || '').trim(); return v.charAt(0).toUpperCase() + v.slice(1); }
  function setText(node, txt) { if (node && txt && node.textContent !== txt) node.textContent = txt; }

  // Ítems agregados desde el panel: se crean copiando el diseño de uno existente.
  var HOLDERS = { plan: '.plans', extra: '.extras-list', area: '.area-grid' };
  function syncAdded(list) {
    var wanted = {};
    list.forEach(function (s) { if (String(s.slug).indexOf('nuevo-') === 0 && s.visible !== false) wanted[s.slug] = s; });
    var old = document.querySelectorAll('[data-added]');
    for (var i = 0; i < old.length; i++) if (!wanted[old[i].getAttribute('data-service')]) old[i].parentNode.removeChild(old[i]);
    Object.keys(wanted).forEach(function (slug) {
      if (document.querySelector('[data-service="' + slug + '"]')) return;
      var box = document.querySelector(HOLDERS[wanted[slug].kind] || '.no-existe');
      var model = box && box.querySelector('[data-service]');
      if (!model) return;
      var card = model.cloneNode(true);
      card.hidden = false;
      card.setAttribute('data-service', slug);
      card.setAttribute('data-added', '');
      box.insertBefore(card, box.querySelector('.highlight'));
    });
  }
  // Nombre y descripción. En los planes, el nombre "2 baños, cocina, 3 dormitorios" arma el título y la lista.
  function applyTexts(card, svc) {
    var name = String(svc.name || '').trim();
    if (!name) return;
    var link = card.querySelector('[data-wa]');
    var title = card.querySelector('h3');
    if (card.classList.contains('plan')) {
      var parts = name.split(',').map(upFirst).filter(Boolean);
      var ul = card.querySelector('.plan-list');
      var now = [title].concat([].slice.call(ul.children)).map(function (n) { return n.textContent.trim(); }).join('|');
      if (now === parts.join('|')) return;
      title.textContent = parts[0];
      var icon = card.querySelector('.plan-list svg') || document.querySelector('.plan-list svg');
      ul.textContent = '';
      parts.slice(1).forEach(function (p) {
        var n = document.createElement('li');
        if (icon) n.appendChild(icon.cloneNode(true));
        n.appendChild(document.createTextNode(p));
        ul.appendChild(n);
      });
      link.setAttribute('data-wa', 'Hola IVN Limpieza, quiero cotizar este plan: ' + name + '.');
      link.setAttribute('data-wa-label', 'Plan: ' + name);
    } else if (title) {
      if (title.textContent !== name) {
        title.textContent = name;
        if (link) {
          link.textContent = 'Cotizar este servicio →';
          link.setAttribute('data-wa', 'Hola IVN Limpieza, quiero cotizar: ' + name + '.');
          link.setAttribute('data-wa-label', 'Servicio: ' + name);
        }
      }
      var p = card.querySelector('p:not(.price)');
      if (p) {
        p.hidden = card.hasAttribute('data-added') && !svc.description;
        setText(p, svc.description);
      }
    } else setText(card.querySelector('span:not(.price)'), name);
  }

  function applyServices(list) {
    var bySlug = {};
    list = list || [];
    list.forEach(function (s) { bySlug[s.slug] = s; });
    syncAdded(list);
    var cards = document.querySelectorAll('[data-service]');
    for (var i = 0; i < cards.length; i++) {
      var svc = bySlug[cards[i].getAttribute('data-service')];
      if (!svc) continue;
      cards[i].hidden = svc.visible === false;
      applyTexts(cards[i], svc);
      var price = cards[i].querySelector('[data-price]');
      if (price) {
        price.textContent = '';
        if (svc.price !== null && svc.price !== undefined && svc.price !== '') {
          price.classList.remove('is-quote');
          if (svc.price_prefix) price.appendChild(document.createTextNode(svc.price_prefix + ' '));
          var strong = document.createElement('strong');
          strong.textContent = money(Number(svc.price));
          price.appendChild(strong);
          if (svc.price_suffix) price.appendChild(document.createTextNode(' ' + svc.price_suffix));
        } else {
          price.classList.add('is-quote');
          price.textContent = price.getAttribute('data-price-empty') || 'Precio según cotización';
        }
      }
      var photo = cards[i].querySelector(':scope > img[data-photo]');
      if (photo) {
        if (svc.image_url) { photo.src = svc.image_url; photo.alt = 'Servicio de aseo: ' + (svc.name || ''); photo.hidden = false; }
        else photo.hidden = true;
      }
    }
    applyInlinePrices(bySlug);
    applyWhatsApp();
    updateSchema(list);
  }

  // Montos sueltos dentro de textos, ej: "Planes desde $30.000"
  function applyInlinePrices(bySlug) {
    var els = document.querySelectorAll('[data-service-price]');
    for (var i = 0; i < els.length; i++) {
      var svc = bySlug[els[i].getAttribute('data-service-price')];
      if (svc && svc.price !== null && svc.price !== undefined && svc.price !== '') els[i].textContent = money(Number(svc.price));
    }
    // Sumas de ejemplo en los artículos, ej: data-sum="plan-2,extra-logia"
    var sums = document.querySelectorAll('[data-sum]');
    for (var j = 0; j < sums.length; j++) {
      var total = 0, ok = true;
      sums[j].getAttribute('data-sum').split(',').forEach(function (k) {
        var s = bySlug[k.trim()];
        if (s && s.price !== null && s.price !== undefined && s.price !== '') total += Number(s.price); else ok = false;
      });
      if (ok) sums[j].textContent = money(total);
    }
  }

  // Mantiene los datos para buscadores iguales a lo que se ve en la página.
  function updateSchema(list) {
    var node = document.getElementById('ld-business');
    if (node) {
      try {
        var data = JSON.parse(node.textContent);
        data.url = location.origin + '/';
        if (settings.comunas && settings.comunas !== 'Talca y alrededores') data.areaServed = settings.comunas.split(',').map(function (c) { return c.trim(); });
        if (settings.city) data.address = Object.assign({}, data.address, { addressLocality: settings.city });
        var tel = digits(settings.whatsapp) || digits(CFG.whatsapp);
        if (tel) data.telephone = '+' + tel;
        if (settings.email) data.email = settings.email;
        data.logo = settings.logo_url || (location.origin + '/logo-ivn.png');
        data.image = settings.hero_image_url || (location.origin + '/og-ivn.jpg');
        var plans = (list || []).filter(function (s) { return s.kind === 'plan' && s.visible !== false && s.price; });
        if (plans.length) {
          data.hasOfferCatalog = { '@type': 'OfferCatalog', name: 'Planes de limpieza de casas', itemListElement: plans.map(function (s) {
            return { '@type': 'Offer', price: Number(s.price), priceCurrency: 'CLP', itemOffered: { '@type': 'Service', name: 'Limpieza de casa: ' + s.name } };
          }) };
          data.priceRange = 'Desde ' + money(Math.min.apply(null, plans.map(function (s) { return Number(s.price); })));
        }
        node.textContent = JSON.stringify(data);
      } catch (e) {}
    }
    var faq = document.getElementById('ld-faq');
    var items = document.querySelectorAll('.faq details');
    if (faq && items.length) {
      faq.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: [].map.call(items, function (d) {
        return { '@type': 'Question', name: d.querySelector('summary').firstChild.textContent.trim(), acceptedAnswer: { '@type': 'Answer', text: d.querySelector('p').textContent.trim() } };
      }) });
    }
  }
  // Dirección oficial de cada página, para que Google no la cuente repetida (?utm_source=…, /index.html).
  function setCanonical() {
    if (!/^https?:$/.test(location.protocol) || document.querySelector('link[rel="canonical"]')) return;
    var l = document.createElement('link');
    l.rel = 'canonical';
    l.href = location.origin + cleanPath();
    document.head.appendChild(l);
  }

  function get(path) {
    return fetch(API + '/rest/v1/' + path, { headers: headers() }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  function loadContent() {
    if (!CONFIGURED) {
      applySettings(readJSON(LS, 'ivn_demo_settings') || {});
      applyServices(readJSON(LS, 'ivn_demo_services') || []);
      return;
    }
    var cached = readJSON(LS, CACHE_KEY);
    if (cached) { applySettings(cached.settings); applyServices(cached.services); }
    Promise.all([
      get('settings?select=*&id=eq.1'),
      get('services?select=*&order=sort_order')
    ]).then(function (res) {
      var data = { settings: res[0][0] || {}, services: res[1] || [] };
      writeJSON(LS, CACHE_KEY, data);
      applySettings(data.settings);
      applyServices(data.services);
    }).catch(function () { /* si falla, el sitio sigue funcionando con su contenido base */ });
  }

  /* ---------- reseñas ---------- */
  var REVIEWS_STEP = 6, reviewsShown = REVIEWS_STEP, reviews = [];
  var REVIEW_ERRORS = {
    datos_invalidos: 'Revisa tu nombre, tu puntuación y tu opinión.',
    sin_enlaces: 'La reseña no puede llevar enlaces. Quítalos y vuelve a publicarla.',
    ya_existe: 'Ya dejaste tu reseña. Solo se puede publicar una por persona.',
    muchas_resenas: 'Estamos recibiendo muchas reseñas. Inténtalo de nuevo en una hora.'
  };
  function byId(id) { return document.getElementById(id); }
  function make(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt) n.textContent = txt;
    return n;
  }
  function starRow(n) {
    var row = make('div', 'rv-stars'), model = document.querySelector('.rv-stars-row svg');
    row.setAttribute('role', 'img');
    row.setAttribute('aria-label', n + ' de 5 estrellas');
    for (var i = 1; i <= 5; i++) {
      var st = model.cloneNode(true);
      st.setAttribute('width', 22); st.setAttribute('height', 22);
      if (i > n) st.setAttribute('class', 'off');
      row.appendChild(st);
    }
    return row;
  }
  function reviewDate(v) {
    try { return new Date(v).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return ''; }
  }
  function renderReviews() {
    var list = byId('rv-list'), n = reviews.length;
    list.textContent = '';
    reviews.slice(0, reviewsShown).forEach(function (r) {
      var card = make('article', 'rv-card'), foot = make('footer');
      card.appendChild(starRow(Number(r.rating)));
      card.appendChild(make('blockquote', '', r.comment));
      foot.appendChild(make('strong', '', r.name));
      foot.appendChild(document.createTextNode(reviewDate(r.created_at)));
      card.appendChild(foot);
      list.appendChild(card);
    });
    byId('rv-more').hidden = n <= reviewsShown;
    var sum = byId('rv-summary');
    sum.textContent = '';
    if (n) {
      var avg = reviews.reduce(function (t, r) { return t + Number(r.rating); }, 0) / n;
      sum.appendChild(make('strong', '', avg.toFixed(1).replace('.', ',') + ' de 5'));
      sum.appendChild(document.createTextNode(' · ' + n + (n === 1 ? ' reseña' : ' reseñas')));
    } else sum.textContent = '¿Ya limpiamos tu casa u oficina? Cuéntanos cómo te fue.';
    // Si ya publicó desde este navegador, no se le vuelve a ofrecer el botón.
    var mine = LS && LS.getItem('ivn_my_review');
    var done = reviews.some(function (r) { return r.id === mine; });
    byId('rv-open').hidden = done || !byId('rv-form').hidden;
    var msg = byId('rv-done');
    msg.hidden = !done;
    if (done) msg.textContent = '¡Gracias! Tu reseña ya está publicada.';
  }
  function fetchReviews() {
    if (!CONFIGURED) return Promise.resolve((readJSON(LS, 'ivn_demo_reviews') || []).filter(function (r) { return r.visible !== false; }));
    return get('reviews?select=id,created_at,name,rating,comment&visible=is.true&order=created_at.desc&limit=500');
  }
  function loadReviews() {
    var box = byId('resenas');
    if (!box) return Promise.resolve();
    return fetchReviews().then(function (list) {
      var first = box.hidden;
      reviews = list;
      box.hidden = false;
      [].forEach.call(document.querySelectorAll('[data-reviews-link]'), function (a) { a.hidden = false; });
      renderReviews();
      if (first && location.hash === '#resenas') box.scrollIntoView();
    }).catch(function () { /* sin la tabla de reseñas o sin conexión, la sección no se muestra */ });
  }
  function postReview(body) {
    if (!CONFIGURED) {
      var all = readJSON(LS, 'ivn_demo_reviews') || [];
      if (all.some(function (r) { return r.visitor_id === body.p_visitor; })) return Promise.reject(new Error('ya_existe'));
      var row = { id: uuid(), created_at: new Date().toISOString(), visitor_id: body.p_visitor, name: body.p_name, rating: body.p_rating, comment: body.p_comment, visible: true };
      writeJSON(LS, 'ivn_demo_reviews', [row].concat(all));
      return Promise.resolve(row.id);
    }
    return fetch(API + '/rest/v1/rpc/add_review', { method: 'POST', headers: headers(), body: JSON.stringify(body) }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) throw new Error(d && d.message);
        return d;
      });
    });
  }
  function initReviews() {
    var form = byId('rv-form'), open = byId('rv-open'), send = byId('rv-send');
    if (!form) return;
    function fail(msg, field) {
      byId('rv-error').textContent = msg || '';
      byId('rv-error').hidden = !msg;
      if (field) field.focus();
    }
    function toggle(on) {
      form.hidden = !on;
      open.setAttribute('aria-expanded', String(on));
      fail('');
      renderReviews();
    }
    open.addEventListener('click', function () { toggle(true); byId('rv-name').focus(); });
    byId('rv-cancel').addEventListener('click', function () { toggle(false); open.focus(); });
    byId('rv-more').addEventListener('click', function () { reviewsShown += REVIEWS_STEP; renderReviews(); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (send.disabled) return;
      var clean = function (id) { return byId(id).value.replace(/\s+/g, ' ').trim(); };
      var name = clean('rv-name'), comment = clean('rv-comment'), star = form.querySelector('[name="rating"]:checked');
      if (name.length < 2) return fail('Escribe tu nombre.', byId('rv-name'));
      if (!star) return fail('Elige cuántas estrellas nos das.', form.querySelector('[name="rating"]'));
      if (comment.length < 5) return fail('Cuéntanos un poco más sobre tu experiencia.', byId('rv-comment'));
      if (/https?:\/\/|www\./i.test(name + ' ' + comment)) return fail(REVIEW_ERRORS.sin_enlaces);
      fail('');
      send.disabled = true; send.textContent = 'Publicando…';
      postReview({ p_visitor: visitorId(), p_name: name, p_rating: Number(star.value), p_comment: comment }).then(function (id) {
        try { if (LS) LS.setItem('ivn_my_review', id); } catch (err) {}
        form.reset();
        form.hidden = true;
        reviews = [{ id: id, created_at: new Date().toISOString(), name: name, rating: Number(star.value), comment: comment }].concat(reviews);
        renderReviews();
        byId('rv-open').hidden = true;
        byId('rv-done').hidden = false;
        byId('rv-done').textContent = '¡Gracias! Tu reseña ya está publicada.';
        byId('rv-done').focus();
      }).catch(function (err) {
        fail(REVIEW_ERRORS[err && err.message] || 'No se pudo publicar. Revisa tu conexión e inténtalo de nuevo.');
      }).then(function () { send.disabled = false; send.textContent = 'Publicar mi reseña'; });
    });
  }

  function init() {
    // Acceso directo al panel: tusitio.cl/#panel
    if (location.hash === '#panel') { location.replace('admin.html'); return; }
    window.addEventListener('hashchange', function () { if (location.hash === '#panel') location.replace('admin.html'); });
    // Modo demostración: si cambias precios o fotos en el panel (otra pestaña), se ven al instante aquí.
    window.addEventListener('storage', function (e) { if (!CONFIGURED && e.key && e.key.indexOf('ivn_demo_') === 0) { loadContent(); loadReviews(); } });
    var y = document.querySelectorAll('[data-year]');
    for (var i = 0; i < y.length; i++) y[i].textContent = new Date().getFullYear();
    setCanonical();
    loadContent();
    initReviews();
    loadReviews();
    send('page_view');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
