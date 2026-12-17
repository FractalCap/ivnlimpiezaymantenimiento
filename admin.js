/* IVN Limpieza y Mantención · panel de administración */
(function () {
  'use strict';

  /* ================= Configuración ================= */
  var CFG = window.IVN_CONFIG || {};
  var API = String(CFG.supabaseUrl || '').replace(/\/+$/, '');
  var KEY = String(CFG.supabaseAnonKey || '');
  var CONFIGURED = API.indexOf('http') === 0 && API.indexOf('TU-PROYECTO') === -1 && KEY.length > 20 && KEY.indexOf('PEGA_AQUI') === -1;
  var DEMO = !CONFIGURED || !window.supabase;
  var sb = DEMO ? null : window.supabase.createClient(API, KEY);
  var BUCKET = 'site-images';
  var COLOR_VIEWS = '#0B9A91';
  var COLOR_CLICKS = '#E8662A';

  /* ================= Utilidades ================= */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function el(tag, attrs) {
    var n = document.createElement(tag);
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k === 'style') n.setAttribute('style', v);
      else if (k.indexOf('on') === 0) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) append(n, arguments[i]);
    return n;
  }
  function append(n, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { append(n, x); }); return; }
    n.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  var SVGNS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, text) {
    var n = document.createElementNS(SVGNS, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text !== undefined) n.textContent = text;
    return n;
  }
  var NF = new Intl.NumberFormat('es-CL');
  var CLP = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });
  function fmt(n) { return NF.format(Math.round(n || 0)); }
  function compact(n) {
    if (n >= 1000000) return (n / 1000000).toFixed(n % 1000000 ? 1 : 0).replace('.', ',') + ' M';
    if (n >= 10000) return Math.round(n / 1000) + ' mil';
    return fmt(n);
  }
  function parseDay(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  var DF_SHORT = new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'short' });
  var DF_LONG = new Intl.DateTimeFormat('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
  function digits(v) { return String(v || '').replace(/\D/g, ''); }

  var toastTimer;
  function toast(msg, isError) {
    var t = $('#toast');
    t.textContent = msg;
    t.className = 'toast' + (isError ? ' error' : '');
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 3200);
  }
  function showError(id, msg) { var e = $(id); e.textContent = msg || ''; e.hidden = !msg; }

  var SOURCE_LABELS = {
    facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', whatsapp: 'WhatsApp', google: 'Google',
    bing: 'Bing', youtube: 'YouTube', linkedin: 'LinkedIn', x: 'X (Twitter)', pinterest: 'Pinterest',
    yahoo: 'Yahoo', duckduckgo: 'DuckDuckGo', email: 'Correo', directo: 'Directo (sin referencia)', otros: 'Otros sitios'
  };
  function sourceLabel(s) { return SOURCE_LABELS[s] || (s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Directo'); }
  var PAGE_LABELS = {
    '/': 'Inicio',
    '/blog-limpieza-rapida-o-profunda.html': 'Blog: limpieza rápida o profunda',
    '/blog-aseo-profundo-cocina-y-bano.html': 'Blog: aseo profundo de cocina y baño',
    '/blog-aseo-de-oficinas.html': 'Blog: aseo de oficinas',
    '/blog-precios-limpieza-de-casas-talca.html': 'Blog: precios de limpieza en Talca',
    '/blog-aseo-a-domicilio-talca.html': 'Blog: aseo a domicilio en Talca',
    '/blog-limpieza-entrega-de-arriendo-talca.html': 'Blog: entrega de arriendo en Talca'
  };
  function pageLabel(p) { return PAGE_LABELS[p] || PAGE_LABELS[String(p).replace(/\.html$/, '') + '.html'] || p; }
  var DEVICE_LABELS = { mobile: 'Celular', desktop: 'Computador', tablet: 'Tablet' };

  /* ================= Datos de ejemplo (solo modo demostración) ================= */
  /* Almacenamiento del modo demostración: todo queda solo en este navegador. */
  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function dayKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

  // Calcula lo mismo que la función get_stats de Supabase, con las visitas registradas en este navegador.
  function computeStats(events, days) {
    var now = new Date();
    var start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1));
    var prevStart = new Date(start.getFullYear(), start.getMonth(), start.getDate() - days);
    var cur = [], prev = [];
    events.forEach(function (e) {
      var t = new Date(e.t);
      if (t >= start) cur.push(e); else if (t >= prevStart) prev.push(e);
    });
    function count(arr, ev) { return arr.filter(function (e) { return e.event === ev; }).length; }
    function uniq(arr) { var u = {}; arr.forEach(function (e) { if (e.event === 'page_view' && e.visitor_id) u[e.visitor_id] = 1; }); return Object.keys(u).length; }
    function group(arr, keyFn) {
      var g = {};
      arr.forEach(function (e) {
        var k = keyFn(e);
        if (k === null || k === undefined || k === '') return;
        if (!g[k]) g[k] = { key: k, views: 0, clicks: 0, vis: {}, source: e.source || '' };
        if (e.event === 'page_view') { g[k].views++; if (e.visitor_id) g[k].vis[e.visitor_id] = 1; }
        else g[k].clicks++;
      });
      return Object.keys(g).map(function (k) { var x = g[k]; x.visitors = Object.keys(x.vis).length; return x; });
    }
    function byViews(a, b) { return b.views - a.views || b.clicks - a.clicks; }
    var byDay = [];
    for (var i = 0; i < days; i++) {
      var d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i), key = dayKey(d);
      var list = cur.filter(function (e) { return dayKey(new Date(e.t)) === key; });
      byDay.push({ day: key, views: count(list, 'page_view'), visitors: uniq(list), clicks: count(list, 'whatsapp_click') });
    }
    var views = cur.filter(function (e) { return e.event === 'page_view'; });
    return {
      days: days,
      views: count(cur, 'page_view'), visitors: uniq(cur), clicks: count(cur, 'whatsapp_click'),
      views_prev: count(prev, 'page_view'), visitors_prev: uniq(prev), clicks_prev: count(prev, 'whatsapp_click'),
      by_day: byDay,
      by_source: group(cur, function (e) { return e.source || 'directo'; }).sort(byViews).map(function (x) { return { source: x.key, views: x.views, visitors: x.visitors, clicks: x.clicks }; }),
      by_page: group(views, function (e) { return e.path || '/'; }).sort(byViews).slice(0, 10).map(function (x) { return { path: x.key, views: x.views }; }),
      by_device: group(views, function (e) { return e.device || 'desktop'; }).sort(byViews).map(function (x) { return { device: x.key, views: x.views }; }),
      by_campaign: group(cur, function (e) { return e.utm_campaign; }).sort(byViews).slice(0, 10).map(function (x) { return { campaign: x.key, source: x.source, views: x.views, clicks: x.clicks }; }),
      by_button: group(cur.filter(function (e) { return e.event === 'whatsapp_click'; }), function (e) { return e.label || 'Sin nombre'; })
        .sort(function (a, b) { return b.clicks - a.clicks; }).slice(0, 10).map(function (x) { return { label: x.key, clicks: x.clicks }; })
    };
  }
  function blobToDataURL(blob) {
    return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = rej; r.readAsDataURL(blob); });
  }
  var demoServices = [
    { slug: 'plan-1', name: '1 baño, cocina, 1 y 2 dormitorios', kind: 'plan', price: 30000, price_prefix: '', price_suffix: '', image_url: null },
    { slug: 'plan-2', name: '2 baños, cocina, 2 y 3 dormitorios', kind: 'plan', price: 36000, price_prefix: '', price_suffix: '', image_url: null },
    { slug: 'plan-3', name: '3 baños, cocina, 2 y 3 dormitorios', kind: 'plan', price: 42000, price_prefix: '', price_suffix: '', image_url: null },
    { slug: 'plan-4', name: '3 baños, cocina, 3 y 4 dormitorios', kind: 'plan', price: 48000, price_prefix: '', price_suffix: '', image_url: null },
    { slug: 'plan-5', name: '4 baños, cocina, 3 y 4 dormitorios', kind: 'plan', price: 53000, price_prefix: '', price_suffix: '', image_url: null },
    { slug: 'extra-banos', name: 'Baños (desinfección)', kind: 'extra', price: 5000, price_prefix: '', price_suffix: '', image_url: null },
    { slug: 'extra-jacuzzi', name: 'Jacuzzi', kind: 'extra', price: 5000, price_prefix: '', price_suffix: '', image_url: null },
    { slug: 'extra-mascotas', name: 'Mascotas en el interior de la casa', kind: 'extra', price: 5000, price_prefix: '', price_suffix: '', image_url: null },
    { slug: 'extra-pieza', name: 'Pieza', kind: 'extra', price: 5000, price_prefix: '', price_suffix: '', image_url: null },
    { slug: 'extra-acumulacion', name: 'Acumulación', kind: 'extra', price: 5000, price_prefix: '', price_suffix: '', image_url: null },
    { slug: 'extra-dificil-acceso', name: 'Difícil acceso', kind: 'extra', price: 5000, price_prefix: '', price_suffix: '', image_url: null },
    { slug: 'extra-horno', name: 'Horno de cocina', kind: 'extra', price: null, price_prefix: '', price_suffix: '', image_url: null },
    { slug: 'extra-parrilla', name: 'Parrilla', kind: 'extra', price: null, price_prefix: '', price_suffix: '', image_url: null },
    { slug: 'extra-campana', name: 'Campana con tiempo sin limpiar', kind: 'extra', price: null, price_prefix: '', price_suffix: '', image_url: null },
    { slug: 'extra-cocina-grande', name: 'Cocina grande', kind: 'extra', price: 5000, price_prefix: '', price_suffix: '', image_url: null },
    { slug: 'extra-logia', name: 'Logia', kind: 'extra', price: 5000, price_prefix: '', price_suffix: '', image_url: null },
    { slug: 'extra-sala-estar', name: 'Sala de estar', kind: 'extra', price: 5000, price_prefix: '', price_suffix: '', image_url: null },
    { slug: 'extra-pasillo', name: 'Pasillo', kind: 'extra', price: 5000, price_prefix: '', price_suffix: '', image_url: null },
    { slug: 'extra-closet', name: 'Orden de clóset', kind: 'extra', price: 12000, price_prefix: '', price_suffix: '', image_url: null },
    { slug: 'extra-ventana', name: 'Ventana', kind: 'extra', price: 1000, price_prefix: '', price_suffix: '', image_url: null },
    { slug: 'extra-ventana-proteccion', name: 'Ventana con protección', kind: 'extra', price: 2500, price_prefix: '', price_suffix: '', image_url: null },
    { slug: 'extra-loza', name: 'Lavar loza', kind: 'extra', price: 5000, price_prefix: '', price_suffix: '', image_url: null },
    { slug: 'extra-terraza', name: 'Terraza', kind: 'extra', price: 25000, price_prefix: '', price_suffix: '', image_url: null },
    { slug: 'recargo-full', name: 'Limpieza full (tipos B y C, se suma al total)', kind: 'extra', price: 25000, price_prefix: '+', price_suffix: '', image_url: null },
    { slug: 'limpieza-rapida', name: 'Limpieza rápida', description: 'Una limpieza práctica para mantener el orden y la frescura de tus espacios en el día a día. Ideal para una puesta al día general.', kind: 'principal', price: null, price_prefix: 'Desde', price_suffix: '', image_url: null },
    { slug: 'limpieza-profunda', name: 'Limpieza profunda', description: 'Una limpieza más detallada de las distintas áreas, para atender la suciedad acumulada y dejar los espacios renovados.', kind: 'principal', price: null, price_prefix: 'Desde', price_suffix: '', image_url: null },
    { slug: 'bano', name: 'Baño', description: 'Limpieza profunda de piso, paredes con cerámica, WC, tina o jacuzzi, ventana, guardapolvos y puerta.', kind: 'area', price: null, price_prefix: 'Desde', price_suffix: '', image_url: null },
    { slug: 'cocina', name: 'Cocina', description: 'Limpieza profunda de piso, paredes con cerámica, cocina encimera, horno, microondas, campana, exterior de muebles y superficies, guardapolvos, puerta y ventanas.', kind: 'area', price: null, price_prefix: 'Desde', price_suffix: '', image_url: null },
    { slug: 'dormitorio', name: 'Dormitorio', description: 'Limpieza profunda de piso, ventanas, guardapolvos, puerta y exterior de muebles.', kind: 'area', price: null, price_prefix: 'Desde', price_suffix: '', image_url: null },
    { slug: 'vidrios-ventanas', name: 'Vidrios y ventanas', description: 'Limpieza de vidrios y ventanas, según accesibilidad y condiciones del lugar.', kind: 'area', price: null, price_prefix: 'Desde', price_suffix: '', image_url: null },
    { slug: 'terraza', name: 'Terraza', description: 'Limpieza de piso, ventanas y muebles de la terraza, según sus características.', kind: 'area', price: null, price_prefix: 'Desde', price_suffix: '', image_url: null },
    { slug: 'logia', name: 'Logia', description: 'Limpieza de repisas, exterior de lavadora y secadora, piso y paredes con cerámica.', kind: 'area', price: null, price_prefix: 'Desde', price_suffix: '', image_url: null },
    { slug: 'despensa', name: 'Despensa', description: 'Limpieza interior y exterior de muebles, eliminación de productos vencidos, organización de productos, piso, pared con cerámica, puerta y ventanas.', kind: 'area', price: null, price_prefix: 'Desde', price_suffix: '', image_url: null }
  ];
  var demoSettings = { whatsapp: '56973789211', whatsapp_message: 'Hola IVN Limpieza, quiero cotizar un servicio de aseo.', city: 'Talca', comunas: 'Talca y alrededores',
    email: 'ivn.valdivia@gmail.com',
    about: 'Una empresa comprometida con la limpieza, el orden y la calidad, brindando confianza y satisfacción en cada servicio.',
    mission: 'Brindar servicios de limpieza y mantención con responsabilidad, dedicación y calidad, creando espacios limpios, ordenados y agradables.',
    vision: 'Ser una empresa reconocida por su trabajo, excelencia, confianza y compromiso, creciendo junto a las necesidades de nuestros clientes.',
    logo_url: null, hero_image_url: null };

  /* ================= Acceso ================= */
  function showLogin(msg) {
    $('#app-view').hidden = true;
    $('#login-view').hidden = false;
    showError('#login-error', msg || '');
    setTimeout(function () { $('#login-email').focus(); }, 50);
  }
  var started = false;
  function showApp(email) {
    $('#login-view').hidden = true;
    $('#app-view').hidden = false;
    $('#user-email').textContent = email || '';
    if (started) return;
    started = true;
    initTabs();
    loadStats(30);
    loadServices();
    loadSettings();
    loadReviews();
  }
  function enter(session) {
    return sb.from('admins').select('user_id').eq('user_id', session.user.id).maybeSingle().then(function (res) {
      if (res.error || !res.data) {
        return sb.auth.signOut().then(function () {
          showLogin('Tu usuario no tiene permiso para usar el panel. Revisa el último paso del archivo supabase-setup.sql.');
        });
      }
      showApp(session.user.email);
    });
  }
  $('#login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var email = $('#login-email').value.trim(), pass = $('#login-pass').value;
    if (!email || !pass) { showError('#login-error', 'Escribe tu correo y contraseña.'); return; }
    var btn = $('#login-btn');
    btn.disabled = true; btn.textContent = 'Ingresando…';
    sb.auth.signInWithPassword({ email: email, password: pass }).then(function (res) {
      if (res.error) {
        var m = /invalid login/i.test(res.error.message) ? 'Correo o contraseña incorrectos.' : 'No se pudo ingresar: ' + res.error.message;
        showError('#login-error', m);
        return;
      }
      return enter(res.data.session);
    }).catch(function () { showError('#login-error', 'No se pudo conectar. Revisa tu internet y config.js.'); })
      .then(function () { btn.disabled = false; btn.textContent = 'Ingresar'; });
  });
  $('#logout').addEventListener('click', function () {
    if (DEMO) { toast('Modo demostración: no hay sesión abierta.'); return; }
    sb.auth.signOut().then(function () { location.reload(); });
  });

  /* ================= Pestañas ================= */
  function selectTab(id) {
    $$('.tabs [role="tab"]').forEach(function (b) {
      var on = b.getAttribute('aria-controls') === id;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
      $('#' + b.getAttribute('aria-controls')).hidden = !on;
    });
    if (history.replaceState) history.replaceState(null, '', '#/' + id); // "#/" evita que el navegador salte a la sección
    if (id === 'visitas' && lastStats) renderTrend(lastStats.by_day);
  }
  function initTabs() {
    var tabs = $$('.tabs [role="tab"]');
    tabs.forEach(function (b, i) {
      b.addEventListener('click', function () { selectTab(b.getAttribute('aria-controls')); });
      b.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        var next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
        next.focus(); selectTab(next.getAttribute('aria-controls'));
      });
    });
    var initial = (location.hash || '').replace(/^#\/?/, '');
    selectTab(['visitas', 'precios', 'textos', 'resenas', 'imagenes', 'contacto'].indexOf(initial) !== -1 ? initial : 'visitas');
  }

  /* ================= Estadísticas ================= */
  var lastStats = null, currentDays = 30;
  function loadStats(days) {
    currentDays = days;
    $$('.segmented button').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-days') === days)); });
    var body = $('#stats-body');
    body.classList.add('is-loading');
    showError('#stats-error', '');
    var p = DEMO ? Promise.resolve({ data: computeStats(lsGet('ivn_demo_events') || [], days) }) : sb.rpc('get_stats', { p_days: days });
    p.then(function (res) {
      if (res.error) throw res.error;
      lastStats = res.data;
      renderStats(res.data);
    }).catch(function (err) {
      showError('#stats-error', 'No se pudieron cargar las estadísticas. ' + (err && err.message ? err.message : ''));
    }).then(function () { body.classList.remove('is-loading'); });
  }
  $$('.segmented button').forEach(function (b) { b.addEventListener('click', function () { loadStats(+b.getAttribute('data-days')); }); });
  $('#refresh-stats').addEventListener('click', function () { loadStats(currentDays); });

  function setDelta(id, cur, prev, days, isRate) {
    var n = $(id);
    n.className = 'kpi-delta';
    n.textContent = '';
    if (!prev && !cur) { n.textContent = 'Sin datos aún'; return; }
    if (!prev) { n.textContent = 'Sin datos del período anterior'; return; }
    var diff, text;
    if (isRate) { diff = cur - prev; text = Math.abs(diff * 100).toFixed(1).replace('.', ',') + ' pts'; }
    else { diff = (cur - prev) / prev; text = Math.round(Math.abs(diff) * 100) + '%'; }
    if (Math.abs(diff) < 0.0005) { n.textContent = 'Igual que los ' + days + ' días anteriores'; return; }
    var up = diff > 0;
    n.classList.add(up ? 'up' : 'down');
    n.textContent = (up ? '▲ ' : '▼ ') + text + ' vs. ' + days + ' días anteriores';
  }
  function renderStats(s) {
    var rate = s.visitors ? s.clicks / s.visitors : 0;
    var ratePrev = s.visitors_prev ? s.clicks_prev / s.visitors_prev : 0;
    $('#k-views').textContent = fmt(s.views);
    $('#k-visitors').textContent = fmt(s.visitors);
    $('#k-clicks').textContent = fmt(s.clicks);
    $('#k-rate').textContent = (rate * 100).toFixed(1).replace('.', ',') + '%';
    setDelta('#d-views', s.views, s.views_prev, s.days);
    setDelta('#d-visitors', s.visitors, s.visitors_prev, s.days);
    setDelta('#d-clicks', s.clicks, s.clicks_prev, s.days);
    setDelta('#d-rate', rate, ratePrev, s.days, true);

    renderTrend(s.by_day || []);
    renderTrendTable(s.by_day || []);

    renderBarTable('#sources', s.by_source || [], [
      { title: 'Origen', get: function (r) { return sourceLabel(r.source); }, cls: 'name' },
      { title: '', bar: 'views' },
      { title: 'Visitas', get: function (r) { return fmt(r.views); }, cls: 'num' },
      { title: 'Clics WhatsApp', get: function (r) { return fmt(r.clicks); }, cls: 'num' }
    ], 'Aún no hay visitas en este período.');
    renderBarTable('#pages', s.by_page || [], [
      { title: 'Página', get: function (r) { return pageLabel(r.path); }, cls: 'name' },
      { title: '', bar: 'views' },
      { title: 'Visitas', get: function (r) { return fmt(r.views); }, cls: 'num' }
    ], 'Aún no hay visitas en este período.');
    renderBarTable('#devices', s.by_device || [], [
      { title: 'Dispositivo', get: function (r) { return DEVICE_LABELS[r.device] || r.device; }, cls: 'name' },
      { title: '', bar: 'views' },
      { title: 'Visitas', get: function (r) { return fmt(r.views); }, cls: 'num' }
    ], 'Sin datos.');
    renderBarTable('#buttons', s.by_button || [], [
      { title: 'Botón', get: function (r) { return r.label; }, cls: 'name' },
      { title: 'Clics', get: function (r) { return fmt(r.clicks); }, cls: 'num' }
    ], 'Aún no hay clics a WhatsApp en este período.');
    renderBarTable('#campaigns', s.by_campaign || [], [
      { title: 'Campaña', get: function (r) { return r.campaign; }, cls: 'name' },
      { title: 'Red', get: function (r) { return sourceLabel(r.source); } },
      { title: 'Visitas', get: function (r) { return fmt(r.views); }, cls: 'num' },
      { title: 'Clics', get: function (r) { return fmt(r.clicks); }, cls: 'num' }
    ], 'Todavía no hay visitas con enlaces de campaña.');
  }

  function renderBarTable(target, rows, cols, emptyText) {
    var box = $(target);
    box.textContent = '';
    if (!rows.length) { box.appendChild(el('p', { class: 'empty', text: emptyText })); return; }
    var barKey = null;
    cols.forEach(function (c) { if (c.bar) barKey = c.bar; });
    var max = 1;
    if (barKey) rows.forEach(function (r) { max = Math.max(max, r[barKey] || 0); });
    var thead = el('thead', null, el('tr', null, cols.map(function (c) {
      return el('th', { class: c.cls === 'num' ? 'num' : null, scope: 'col' }, c.bar ? el('span', { class: 'visually-hidden', text: 'Proporción' }) : c.title);
    })));
    var tbody = el('tbody', null, rows.map(function (r) {
      return el('tr', null, cols.map(function (c) {
        if (c.bar) {
          var w = Math.max(1, Math.round(((r[c.bar] || 0) / max) * 100));
          return el('td', { class: 'barcell', 'aria-hidden': 'true' }, el('span', { class: 'bar', style: 'width:' + w + '%' }));
        }
        return el('td', { class: c.cls || null }, c.get(r));
      }));
    }));
    box.appendChild(el('table', { class: 'tbl' }, thead, tbody));
  }

  function niceTicks(max) {
    var raw = max / 4, mag = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1))));
    var norm = raw / mag, mult = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
    var step = Math.max(1, mult * mag), top = Math.max(step, Math.ceil(max / step) * step), out = [];
    for (var v = 0; v <= top + 1e-9; v += step) out.push(v);
    return out;
  }

  function renderTrend(days) {
    var box = $('#trend-chart');
    if (!box || box.offsetParent === null) return; // pestaña oculta: se dibuja al volver
    box.textContent = '';
    if (!days.length) { box.appendChild(el('p', { class: 'empty', text: 'Sin datos.' })); return; }
    var W = Math.max(320, box.clientWidth), H = 280, m = { t: 14, r: 18, b: 30, l: 44 };
    var iw = W - m.l - m.r, ih = H - m.t - m.b, n = days.length;
    var maxV = 1;
    days.forEach(function (d) { maxV = Math.max(maxV, d.views, d.clicks); });
    var ticks = niceTicks(maxV), top = ticks[ticks.length - 1];
    function X(i) { return m.l + (n <= 1 ? iw / 2 : i * iw / (n - 1)); }
    function Y(v) { return m.t + ih - (v / top) * ih; }

    var root = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', 'aria-label': 'Visitas y clics a WhatsApp por día en los últimos ' + n + ' días' });
    ticks.forEach(function (t) {
      root.appendChild(svg('line', { x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t), stroke: t === 0 ? '#c2c2c2' : '#e7e7e7', 'stroke-width': 1 }));
      root.appendChild(svg('text', { x: m.l - 8, y: Y(t) + 4, 'text-anchor': 'end', class: 'axis-text' }, compact(t)));
    });
    // Etiquetas de fecha: tantas como quepan sin chocar (~80 px cada una).
    var maxLabels = Math.max(2, Math.floor(iw / 80));
    var step = Math.max(1, Math.ceil(n / maxLabels));
    for (var i = 0; i < n; i += step) {
      if (i !== 0 && X(n - 1) - X(i) < 70) continue; // deja espacio para la última fecha
      root.appendChild(svg('text', { x: X(i), y: H - 8, 'text-anchor': i === 0 ? 'start' : 'middle', class: 'axis-text' }, DF_SHORT.format(parseDay(days[i].day))));
    }
    if (n > 1) root.appendChild(svg('text', { x: X(n - 1), y: H - 8, 'text-anchor': 'end', class: 'axis-text' }, DF_SHORT.format(parseDay(days[n - 1].day))));

    function path(key) { return days.map(function (d, j) { return (j ? 'L' : 'M') + X(j).toFixed(1) + ',' + Y(d[key]).toFixed(1); }).join(''); }
    root.appendChild(svg('path', { d: path('views') + 'L' + X(n - 1) + ',' + Y(0) + 'L' + X(0) + ',' + Y(0) + 'Z', fill: COLOR_VIEWS, 'fill-opacity': 0.1 }));
    root.appendChild(svg('path', { d: path('views'), fill: 'none', stroke: COLOR_VIEWS, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    root.appendChild(svg('path', { d: path('clicks'), fill: 'none', stroke: COLOR_CLICKS, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    var last = days[n - 1];
    root.appendChild(svg('circle', { cx: X(n - 1), cy: Y(last.views), r: 4, fill: COLOR_VIEWS, stroke: '#fff', 'stroke-width': 2 }));
    root.appendChild(svg('circle', { cx: X(n - 1), cy: Y(last.clicks), r: 4, fill: COLOR_CLICKS, stroke: '#fff', 'stroke-width': 2 }));

    var cross = svg('line', { y1: m.t, y2: m.t + ih, stroke: '#9AA5B1', 'stroke-width': 1, visibility: 'hidden' });
    var dv = svg('circle', { r: 5, fill: COLOR_VIEWS, stroke: '#fff', 'stroke-width': 2, visibility: 'hidden' });
    var dc = svg('circle', { r: 5, fill: COLOR_CLICKS, stroke: '#fff', 'stroke-width': 2, visibility: 'hidden' });
    var hit = svg('rect', { x: m.l - 10, y: m.t, width: iw + 20, height: ih, fill: 'transparent' });
    root.appendChild(cross); root.appendChild(dv); root.appendChild(dc); root.appendChild(hit);
    box.appendChild(root);

    var tip = el('div', { class: 'tooltip', hidden: true });
    box.appendChild(tip);
    var idx = n - 1;
    function show(k) {
      idx = Math.max(0, Math.min(n - 1, k));
      var d = days[idx], x = X(idx);
      [cross, dv, dc].forEach(function (s) { s.setAttribute('visibility', 'visible'); });
      cross.setAttribute('x1', x); cross.setAttribute('x2', x);
      dv.setAttribute('cx', x); dv.setAttribute('cy', Y(d.views));
      dc.setAttribute('cx', x); dc.setAttribute('cy', Y(d.clicks));
      tip.textContent = '';
      tip.appendChild(el('div', { class: 'tt-date', text: DF_LONG.format(parseDay(d.day)) }));
      tip.appendChild(el('div', { class: 'tt-row' }, el('i', { style: 'background:' + COLOR_VIEWS }), el('strong', { text: fmt(d.views) }), 'visitas'));
      tip.appendChild(el('div', { class: 'tt-row' }, el('i', { style: 'background:' + COLOR_CLICKS }), el('strong', { text: fmt(d.clicks) }), 'clics a WhatsApp'));
      tip.hidden = false;
      var scale = box.clientWidth / W;
      var left = x * scale + 14;
      if (left + tip.offsetWidth > box.clientWidth) left = x * scale - tip.offsetWidth - 14;
      tip.style.left = Math.max(0, left) + 'px';
      tip.style.top = '8px';
    }
    function hide() { [cross, dv, dc].forEach(function (s) { s.setAttribute('visibility', 'hidden'); }); tip.hidden = true; }
    hit.addEventListener('pointermove', function (e) {
      var rect = root.getBoundingClientRect();
      var px = (e.clientX - rect.left) * (W / rect.width);
      show(Math.round(n <= 1 ? 0 : (px - m.l) / iw * (n - 1)));
    });
    hit.addEventListener('pointerleave', hide);
    box.onfocus = function () { show(idx); };
    box.onblur = hide;
    box.onkeydown = function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(idx - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); show(idx + 1); }
    };
  }
  function renderTrendTable(days) {
    var box = $('#trend-table');
    box.textContent = '';
    var rows = days.slice().reverse();
    box.appendChild(el('table', { class: 'tbl' },
      el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Día' }), el('th', { class: 'num', scope: 'col', text: 'Visitas' }), el('th', { class: 'num', scope: 'col', text: 'Visitantes' }), el('th', { class: 'num', scope: 'col', text: 'Clics WhatsApp' }))),
      el('tbody', null, rows.map(function (d) {
        return el('tr', null, el('td', { text: DF_LONG.format(parseDay(d.day)) }), el('td', { class: 'num', text: fmt(d.views) }), el('td', { class: 'num', text: fmt(d.visitors) }), el('td', { class: 'num', text: fmt(d.clicks) }));
      }))));
  }
  var resizeTimer;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { if (lastStats) renderTrend(lastStats.by_day || []); }, 150);
  });

  /* ================= Subida de imágenes ================= */
  function resizeImage(file, maxSide) {
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type) || !window.createImageBitmap) return Promise.resolve(file);
    return createImageBitmap(file).then(function (bmp) {
      var scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
      var c = document.createElement('canvas');
      c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      return new Promise(function (res) {
        c.toBlob(function (b) { res(b && b.size < file.size ? b : file); }, 'image/webp', 0.85);
      });
    }).catch(function () { return file; });
  }
  function uploadImage(file, prefix, maxSide) {
    if (!/^image\/(png|jpe?g|webp|gif|svg\+xml)$/.test(file.type)) return Promise.reject(new Error('Formato no permitido. Usa JPG, PNG, WebP o SVG.'));
    if (file.size > 15 * 1024 * 1024) return Promise.reject(new Error('La imagen pesa más de 15 MB.'));
    if (DEMO) return resizeImage(file, Math.min(maxSide, 1200)).then(blobToDataURL);
    return resizeImage(file, maxSide).then(function (blob) {
      var type = blob.type || file.type;
      var ext = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/svg+xml': 'svg' }[type] || 'jpg';
      var name = prefix + '-' + Date.now() + '.' + ext;
      return sb.storage.from(BUCKET).upload(name, blob, { cacheControl: '31536000', contentType: type, upsert: false }).then(function (res) {
        if (res.error) throw res.error;
        return sb.storage.from(BUCKET).getPublicUrl(name).data.publicUrl;
      });
    });
  }

  /* ================= Precios y fotos ================= */
  var services = [], dirty = {};
  var QUOTA_MSG = 'La imagen es muy pesada para el modo demostración. Prueba con una más liviana.';
  function updateService(slug, patch) {
    if (DEMO) {
      // Los ítems nuevos que todavía no se guardan no se escriben.
      var next = services.filter(function (x) { return !x.isNew || x.slug === slug; })
        .map(function (x) { return x.slug === slug ? Object.assign({}, x, patch, { isNew: undefined }) : x; });
      if (!lsSet('ivn_demo_services', next)) return Promise.reject(new Error(QUOTA_MSG));
      return Promise.resolve();
    }
    return sb.from('services').update(patch).eq('slug', slug).select('slug').then(function (res) {
      if (res.error) throw res.error;
      if (!res.data || !res.data.length) throw new Error('Tu usuario no tiene permiso para guardar.');
    });
  }
  /* Los ítems agregados desde el panel tienen un código que empieza con "nuevo-" y se pueden eliminar.
     Los originales están en la página, así que solo se ocultan. */
  function isAdded(svc) { return String(svc.slug).indexOf('nuevo-') === 0; }
  function createService(svc) {
    var row = {
      slug: svc.slug, name: svc.name, kind: svc.kind, description: svc.description || '', visible: svc.visible !== false,
      price: svc.price, price_prefix: svc.price_prefix || '', price_suffix: svc.price_suffix || '', sort_order: svc.sort_order
    };
    if (DEMO) return updateService(svc.slug, row).then(function () { svc.isNew = false; });
    return sb.from('services').insert(row).then(function (res) { if (res.error) throw res.error; svc.isNew = false; });
  }
  function deleteService(svc) {
    var rest = services.filter(function (x) { return x !== svc; });
    var p = Promise.resolve();
    if (!svc.isNew) {
      if (DEMO) p = lsSet('ivn_demo_services', rest.filter(function (x) { return !x.isNew; })) ? p : Promise.reject(new Error(QUOTA_MSG));
      else p = sb.from('services').delete().eq('slug', svc.slug).select('slug').then(function (res) {
        if (res.error) throw res.error;
        if (!res.data || !res.data.length) throw new Error('Tu usuario no tiene permiso para eliminar.');
      });
    }
    return p.then(function () { services = rest; delete dirty[svc.slug]; });
  }
  function addService(kind) {
    var max = services.reduce(function (m, s) { return Math.max(m, s.sort_order || 0); }, 100);
    var svc = {
      slug: 'nuevo-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: '', kind: kind, description: '', visible: true,
      price: null, price_prefix: '', price_suffix: '', image_url: null, sort_order: max + 1, isNew: true
    };
    services.push(svc);
    renderServices();
    var row = $('[data-slug="' + svc.slug + '"]');
    markDirty(svc.slug, row);
    row.scrollIntoView({ block: 'center' });
    $('.svc-name', row).focus();
  }
  function mergeDemoServices(saved) {
    var bySlug = {};
    saved.forEach(function (x) { bySlug[x.slug] = x; });
    return demoServices.map(function (d) { return bySlug[d.slug] ? Object.assign(clone(d), bySlug[d.slug]) : clone(d); })
      .concat(saved.filter(isAdded));
  }
  function loadServices() {
    var p = DEMO ? Promise.resolve({ data: mergeDemoServices(lsGet('ivn_demo_services') || []) }) : sb.from('services').select('*').order('sort_order');
    p.then(function (res) {
      if (res.error) throw res.error;
      services = res.data || [];
      renderServices();
    }).catch(function (err) { showError('#prices-error', 'No se pudieron cargar los servicios. ' + (err.message || '')); });
  }
  function previewText(svc) {
    if (svc.price === null || svc.price === undefined) return [el('b', { text: svc.kind === 'plan' || svc.kind === 'extra' ? 'Consultar' : 'Precio según cotización' })];
    return [(svc.price_prefix ? svc.price_prefix + ' ' : ''), el('b', { text: CLP.format(svc.price) }), (svc.price_suffix ? ' ' + svc.price_suffix : '')];
  }
  function markDirty(slug, row) {
    dirty[slug] = true;
    row.classList.add('is-dirty');
    $('#save-prices').disabled = false;
    $('#prices-status').textContent = 'Cambios sin guardar';
  }
  function serviceRow(svc) {
    var row = el('div', { class: 'svc-row', 'data-slug': svc.slug });
    var photo = el('div', { class: 'svc-photo' });
    var preview = el('p', { class: 'svc-preview' });
    function paintPhoto() {
      photo.textContent = '';
      if (svc.image_url) photo.appendChild(el('img', { src: svc.image_url, alt: 'Foto de ' + svc.name }));
      else photo.appendChild(el('span', { text: 'Sin foto' }));
      removeBtn.disabled = !svc.image_url;
    }
    function paintPreview() { preview.textContent = ''; append(preview, ['Se verá así: ', previewText(svc)]); }

    var prefix = el('input', { type: 'text', value: svc.price_prefix || '', placeholder: svc.kind === 'plan' || svc.kind === 'extra' ? '(opcional)' : 'Desde', maxlength: '20' });
    var price = el('input', { type: 'text', inputmode: 'numeric', value: svc.price === null || svc.price === undefined ? '' : fmt(svc.price), placeholder: 'Sin precio', 'aria-label': 'Precio de ' + svc.name + ' en pesos chilenos' });
    var suffix = el('input', { type: 'text', value: svc.price_suffix || '', placeholder: 'Ej: por m²', maxlength: '30' });
    prefix.addEventListener('input', function () { svc.price_prefix = prefix.value.trim(); paintPreview(); markDirty(svc.slug, row); });
    suffix.addEventListener('input', function () { svc.price_suffix = suffix.value.trim(); paintPreview(); markDirty(svc.slug, row); });
    price.addEventListener('input', function () {
      var d = digits(price.value);
      svc.price = d ? Math.min(parseInt(d, 10), 100000000) : null;
      paintPreview(); markDirty(svc.slug, row);
    });
    price.addEventListener('blur', function () { price.value = svc.price === null ? '' : fmt(svc.price); });

    var file = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', 'aria-label': 'Subir foto de ' + svc.name });
    var removeBtn = el('button', { type: 'button', class: 'btn-ghost', text: 'Quitar foto' });
    file.addEventListener('change', function () {
      var f = file.files && file.files[0];
      file.value = '';
      if (!f) return;
      if (svc.isNew) { toast('Primero guarda el servicio nuevo y después sube su foto.', true); return; }
      toast('Subiendo foto…');
      uploadImage(f, svc.slug, 1600).then(function (url) {
        return updateService(svc.slug, { image_url: url }).then(function () {
          svc.image_url = url; paintPhoto(); toast('Foto de ' + svc.name + ' actualizada. Ya se ve en el sitio.');
        });
      }).catch(function (err) { toast('No se pudo subir la foto: ' + (err.message || err), true); });
    });
    removeBtn.addEventListener('click', function () {
      updateService(svc.slug, { image_url: null }).then(function () {
        svc.image_url = null; paintPhoto(); toast('Foto quitada');
      }).catch(function () { toast('No se pudo quitar la foto.', true); });
    });

    var withPhoto = svc.kind === 'principal' || svc.kind === 'area' || !svc.kind;
    var fixed = svc.slug === 'recargo-full'; // recargo de limpieza full: en la página solo cambia el monto
    var title = el('strong', { text: svc.name || 'Nuevo ítem' });
    var name = el('input', { type: 'text', class: 'svc-name', value: svc.name || '', maxlength: '120', placeholder: { plan: 'Ej: 2 baños, cocina, 3 dormitorios', extra: 'Ej: Limpieza de refrigerador', area: 'Ej: Escaleras' }[svc.kind] || '' });
    name.addEventListener('input', function () { svc.name = name.value.trim(); title.textContent = svc.name || 'Nuevo ítem'; markDirty(svc.slug, row); });
    var desc = el('textarea', { maxlength: '400', placeholder: 'Qué incluye este servicio' });
    desc.value = svc.description || '';
    desc.addEventListener('input', function () { svc.description = desc.value.trim(); markDirty(svc.slug, row); });
    var show = el('input', { type: 'checkbox' });
    show.checked = svc.visible !== false;
    row.classList.toggle('is-off', !show.checked);
    show.addEventListener('change', function () { svc.visible = show.checked; row.classList.toggle('is-off', !show.checked); markDirty(svc.slug, row); });
    var del = isAdded(svc) ? el('button', { type: 'button', class: 'btn-ghost svc-del', text: 'Eliminar', onclick: function () {
      if (!svc.isNew && !window.confirm('¿Eliminar «' + svc.name + '»? No se puede deshacer. Si solo quieres dejar de mostrarlo, desmarca «Mostrar en el sitio».')) return;
      deleteService(svc).then(function () { row.parentNode.removeChild(row); refreshSave(); toast('Ítem eliminado.'); })
        .catch(function (err) { toast('No se pudo eliminar: ' + (err.message || err), true); });
    } }) : null;
    append(row, [
      withPhoto ? photo : null,
      el('div', { class: 'svc-main' },
        el('div', { class: 'svc-title' }, title, el('span', { class: 'pill', text: { area: 'Limpieza por área', plan: 'Plan', extra: 'Extra' }[svc.kind] || 'Servicio principal' }), fixed ? null : el('label', { class: 'svc-show' }, show, 'Mostrar en el sitio'), del),
        fixed ? null : el('label', { class: 'field svc-text' }, 'Nombre', name, svc.kind === 'plan' ? el('small', { text: 'Separa con comas: primero el título y después lo que incluye.' }) : null),
        withPhoto ? el('label', { class: 'field svc-text' }, 'Descripción', desc) : null,
        el('div', { class: 'svc-fields' },
          el('label', { class: 'field' }, 'Texto antes', prefix),
          el('label', { class: 'field' }, 'Precio (CLP)', el('span', { class: 'money' }, el('span', { text: '$', 'aria-hidden': 'true' }), price)),
          el('label', { class: 'field' }, 'Texto después', suffix)
        ),
        preview
      ),
      withPhoto ? el('div', { class: 'svc-actions' }, el('label', { class: 'btn btn-glass btn-sm file-btn' }, 'Subir foto', file), removeBtn) : null
    ]);
    paintPhoto(); paintPreview();
    return row;
  }
  function renderServices() {
    var list = $('#services-list');
    list.textContent = '';
    [['plan', 'Planes para el hogar (incluyen cocina)'], ['extra', 'Extras y recargos'], ['principal', 'Servicios principales'], ['area', 'Limpieza profunda por área']].forEach(function (g) {
      var items = services.filter(function (s) { return (s.kind || 'principal') === g[0]; });
      if (!items.length) return;
      var add = { plan: '+ Agregar plan', extra: '+ Agregar extra', area: '+ Agregar área' }[g[0]];
      list.appendChild(el('div', { class: 'svc-group' }, el('p', { class: 'svc-group-title', text: g[1] }),
        add ? el('button', { type: 'button', class: 'btn-ghost', text: add, onclick: function () { addService(g[0]); } }) : null));
      items.forEach(function (s) {
        var row = serviceRow(s);
        if (dirty[s.slug]) row.classList.add('is-dirty');
        list.appendChild(row);
      });
    });
  }
  function refreshSave() {
    var pending = Object.keys(dirty).length > 0;
    $('#save-prices').disabled = !pending;
    $('#prices-status').textContent = pending ? 'Cambios sin guardar' : '';
  }
  $('#save-prices').addEventListener('click', function () {
    var slugs = Object.keys(dirty);
    if (!slugs.length) return;
    var noName = services.filter(function (x) { return dirty[x.slug] && !String(x.name || '').trim(); })[0];
    if (noName) {
      showError('#prices-error', 'Hay un ítem sin nombre. Escríbelo antes de guardar.');
      $('[data-slug="' + noName.slug + '"] .svc-name').focus();
      return;
    }
    var btn = $('#save-prices');
    btn.disabled = true;
    $('#prices-status').textContent = 'Guardando…';
    showError('#prices-error', '');
    slugs.reduce(function (prev, slug) {
      return prev.then(function () {
        var s = services.filter(function (x) { return x.slug === slug; })[0];
        if (s.isNew) return createService(s);
        return updateService(slug, {
          name: s.name, description: s.description || '', visible: s.visible !== false,
          price: s.price, price_prefix: s.price_prefix || '', price_suffix: s.price_suffix || ''
        });
      });
    }, Promise.resolve()).then(function () {
      dirty = {};
      $$('.svc-row.is-dirty').forEach(function (r) { r.classList.remove('is-dirty'); });
      $('#prices-status').textContent = 'Guardado ✓';
      toast('Cambios guardados. Ya se ven en el sitio.');
    }).catch(function (err) {
      btn.disabled = false;
      $('#prices-status').textContent = '';
      showError('#prices-error', 'No se pudieron guardar los cambios: ' + (err.message || err));
    });
  });
  window.addEventListener('beforeunload', function (e) {
    if (Object.keys(dirty).length) { e.preventDefault(); e.returnValue = ''; }
  });

  /* ================= Ajustes, logo e imagen principal ================= */
  var settings = {};
  function waLink(num, msg) { var d = digits(num); return d ? 'https://wa.me/' + d + (msg ? '?text=' + encodeURIComponent(msg) : '') : '#'; }
  function normalizeWA(v) {
    var d = digits(v);
    if (d.length === 9 && d.charAt(0) === '9') d = '56' + d;
    if (d.length === 8) d = '569' + d;
    return d;
  }
  function waDisplay(d) { return d.length === 11 && d.indexOf('569') === 0 ? '+56 9 ' + d.slice(3, 7) + ' ' + d.slice(7) : (d ? '+' + d : ''); }
  function checkWA() {
    var d = normalizeWA($('#f-whatsapp').value);
    var warn = $('#wa-warn');
    if (d && !(d.length === 11 && d.indexOf('569') === 0)) { warn.textContent = 'Revisa el número: en Chile un celular es +56 9 y 8 dígitos.'; warn.hidden = false; }
    else warn.hidden = true;
    var test = $('#wa-test');
    test.href = waLink(d, $('#f-message').value.trim());
    test.setAttribute('aria-disabled', d ? 'false' : 'true');
  }
  function paintSettings() {
    $('#f-whatsapp').value = waDisplay(digits(settings.whatsapp));
    $('#f-city').value = settings.city || '';
    $('#f-comunas').value = settings.comunas || '';
    $('#f-message').value = settings.whatsapp_message || '';
    $('#f-email').value = settings.email || '';
    $('#prev-logo').src = settings.logo_url || 'logo-ivn.png';
    $('#prev-hero').src = settings.hero_image_url || 'casa-ivn-3d-720.webp';
    checkWA();
  }
  function loadSettings() {
    var p = DEMO ? Promise.resolve({ data: Object.assign(clone(demoSettings), lsGet('ivn_demo_settings') || {}) }) : sb.from('settings').select('*').eq('id', 1).maybeSingle();
    p.then(function (res) {
      if (res.error) throw res.error;
      settings = res.data || {};
      paintSettings();
      paintTexts();
    }).catch(function (err) { showError('#settings-error', 'No se pudieron cargar los datos. ' + (err.message || '')); });
    var nt = $('#no-track');
    try { nt.checked = localStorage.getItem('ivn_no_track') === '1'; } catch (e) {}
    nt.addEventListener('change', function () {
      try { if (nt.checked) localStorage.setItem('ivn_no_track', '1'); else localStorage.removeItem('ivn_no_track'); } catch (e) {}
      toast(nt.checked ? 'Listo: tus visitas desde este navegador no se contarán.' : 'Tus visitas desde este navegador se volverán a contar.');
    });
  }
  function saveSettings(patch) {
    if (DEMO) {
      var next = Object.assign({}, settings, patch);
      if (!lsSet('ivn_demo_settings', next)) return Promise.reject(new Error(QUOTA_MSG));
      settings = next;
      return Promise.resolve(settings);
    }
    return sb.from('settings').update(patch).eq('id', 1).select('*').then(function (res) {
      if (res.error) throw res.error;
      if (!res.data || !res.data.length) throw new Error('Tu usuario no tiene permiso para guardar.');
      settings = res.data[0];
      return settings;
    });
  }
  var TEXTS = { '#f-about': 'about', '#f-mission': 'mission', '#f-vision': 'vision' };
  function paintTexts() { Object.keys(TEXTS).forEach(function (id) { $(id).value = settings[TEXTS[id]] || ''; }); }
  $('#save-texts').addEventListener('click', function () {
    var patch = {};
    Object.keys(TEXTS).forEach(function (id) { patch[TEXTS[id]] = $(id).value.trim(); });
    showError('#texts-error', '');
    $('#texts-status').textContent = 'Guardando…';
    saveSettings(patch).then(function () {
      $('#texts-status').textContent = 'Guardado ✓';
      toast('Textos guardados. Ya se ven en el sitio.');
    }).catch(function (err) {
      $('#texts-status').textContent = '';
      showError('#texts-error', 'No se pudo guardar: ' + (err.message || err));
    });
  });
  ['#f-whatsapp', '#f-message'].forEach(function (id) { $(id).addEventListener('input', checkWA); });
  $('#save-settings').addEventListener('click', function () {
    var d = normalizeWA($('#f-whatsapp').value);
    if (d && (d.length < 8 || d.length > 15)) { showError('#settings-error', 'El número de WhatsApp no parece válido.'); return; }
    var mail = $('#f-email').value.trim();
    if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { showError('#settings-error', 'El correo no parece válido.'); return; }
    showError('#settings-error', '');
    $('#settings-status').textContent = 'Guardando…';
    saveSettings({
      whatsapp: d,
      email: mail,
      city: $('#f-city').value.trim(),
      comunas: $('#f-comunas').value.split(',').map(function (c) { return c.trim(); }).filter(Boolean).join(', '),
      whatsapp_message: $('#f-message').value.trim() || 'Hola IVN Limpieza, quiero cotizar un servicio de aseo.'
    }).then(function () {
      paintSettings();
      $('#settings-status').textContent = 'Guardado ✓';
      toast('Datos de contacto guardados.');
    }).catch(function (err) {
      $('#settings-status').textContent = '';
      if (err && err.message !== 'demo') showError('#settings-error', 'No se pudo guardar: ' + (err.message || err));
    });
  });
  $$('[data-setting-upload]').forEach(function (input) {
    input.addEventListener('change', function () {
      var key = input.getAttribute('data-setting-upload');
      var f = input.files && input.files[0];
      input.value = '';
      if (!f) return;
      toast('Subiendo imagen…');
      uploadImage(f, key === 'logo_url' ? 'logo' : 'portada', key === 'logo_url' ? 600 : 1800).then(function (url) {
        var patch = {}; patch[key] = url;
        return saveSettings(patch);
      }).then(function () { paintSettings(); toast('Imagen actualizada. Ya se ve en el sitio.'); })
        .catch(function (err) { if (err && err.message !== 'demo') toast('No se pudo subir: ' + (err.message || err), true); });
    });
  });
  $$('[data-setting-reset]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var patch = {}; patch[btn.getAttribute('data-setting-reset')] = null;
      saveSettings(patch).then(function () { paintSettings(); toast('Listo, se restauró la original.'); })
        .catch(function (err) { if (err && err.message !== 'demo') toast('No se pudo restaurar: ' + (err.message || err), true); });
    });
  });

  /* ================= Reseñas ================= */
  var reviews = [];
  var DF_FULL = new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'long', year: 'numeric' });
  function loadReviews() {
    var p = DEMO ? Promise.resolve({ data: lsGet('ivn_demo_reviews') || [] })
      : sb.from('reviews').select('id,created_at,name,rating,comment,visible').order('created_at', { ascending: false });
    return p.then(function (res) {
      if (res.error) throw res.error;
      reviews = res.data || [];
      showError('#reviews-error', '');
      renderReviews();
    }).catch(function (err) {
      var missing = err && (err.code === 'PGRST205' || err.code === '42P01');
      showError('#reviews-error', missing ? 'Falta activar las reseñas: ejecuta el archivo supabase-resenas.sql en Supabase → SQL Editor.' : 'No se pudieron cargar las reseñas. ' + (err.message || ''));
    });
  }
  function changeReview(r, patch) { // patch = null elimina
    if (DEMO) {
      var next = patch ? reviews.map(function (x) { return x === r ? Object.assign({}, x, patch) : x; }) : reviews.filter(function (x) { return x !== r; });
      return lsSet('ivn_demo_reviews', next) ? Promise.resolve() : Promise.reject(new Error(QUOTA_MSG));
    }
    var t = sb.from('reviews');
    return (patch ? t.update(patch) : t.delete()).eq('id', r.id).select('id').then(function (res) {
      if (res.error) throw res.error;
      if (!res.data || !res.data.length) throw new Error('Tu usuario no tiene permiso para cambiar reseñas.');
    });
  }
  function renderReviews() {
    var box = $('#reviews-list');
    box.textContent = '';
    if (!reviews.length) { box.appendChild(el('p', { class: 'muted', text: 'Todavía no hay reseñas.' })); return; }
    reviews.forEach(function (r) {
      var check = el('input', { type: 'checkbox', checked: r.visible !== false, onchange: function () {
        var on = check.checked;
        check.disabled = true;
        changeReview(r, { visible: on }).then(function () { toast(on ? 'La reseña ya se ve en el sitio.' : 'Reseña oculta.'); return loadReviews(); })
          .catch(function (err) { check.checked = !on; check.disabled = false; toast('No se pudo guardar: ' + (err.message || err), true); });
      } });
      var del = el('button', { type: 'button', class: 'btn-ghost svc-del', text: 'Eliminar', onclick: function () {
        if (!window.confirm('¿Eliminar la reseña de «' + r.name + '»? No se puede deshacer y esa persona podrá escribir otra. Si solo quieres que no se vea, desmarca «Mostrar en el sitio».')) return;
        del.disabled = true;
        changeReview(r, null).then(function () { toast('Reseña eliminada.'); return loadReviews(); })
          .catch(function (err) { del.disabled = false; toast('No se pudo eliminar: ' + (err.message || err), true); });
      } });
      box.appendChild(el('article', { class: 'svc-row' + (r.visible === false ? ' is-off' : '') },
        el('div', { class: 'svc-main' },
          el('div', { class: 'svc-title' }, el('strong', { text: r.name }),
            el('span', { class: 'rv-stars', role: 'img', 'aria-label': r.rating + ' de 5 estrellas', text: '★★★★★'.slice(0, r.rating) + '☆☆☆☆☆'.slice(0, 5 - r.rating) }),
            el('label', { class: 'svc-show' }, check, 'Mostrar en el sitio')),
          el('p', { class: 'rv-text', text: r.comment }),
          el('p', { class: 'svc-preview', text: DF_FULL.format(new Date(r.created_at)) })),
        el('div', { class: 'svc-actions' }, del)));
    });
  }
  $('#reload-reviews').addEventListener('click', loadReviews);

  /* ================= Inicio ================= */
  if (DEMO) {
    $('#demo-banner').hidden = false;
    $('#demo-reset').addEventListener('click', function () {
      ['ivn_demo_events', 'ivn_demo_settings', 'ivn_demo_services', 'ivn_demo_reviews', 'ivn_my_review', 'ivn_visitor'].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
      dirty = {};
      location.reload();
    });
    showApp('Modo demostración');
  } else {
    sb.auth.getSession().then(function (res) {
      if (res.data && res.data.session) return enter(res.data.session);
      showLogin();
    }).catch(function () { showLogin('No se pudo conectar con Supabase. Revisa config.js.'); });
    sb.auth.onAuthStateChange(function (evt) { if (evt === 'SIGNED_OUT') showLogin(); });
  }
})();
