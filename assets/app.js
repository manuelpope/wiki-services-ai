/* ============================================================
   WIKI ARQUITECTURA DE MICROSERVICIOS
   Comportamiento: tema, scroll-spy, exploradores, diagramas
   ============================================================ */
(function () {
  'use strict';

  var $  = function (id) { return document.getElementById(id); };
  var qs = function (sel, root) { return (root || document).querySelector(sel); };
  var qsa = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ==========================================================
     1. TEMA CLARO / OSCURO  (default = claro, oscuro opt-in)
     ========================================================== */
  var THEME_KEY = 'wiki-ms-theme';

  function isDark() {
    return document.documentElement.getAttribute('data-theme') === 'dark';
  }

  function applyTheme(dark) {
    var root = document.documentElement;
    if (dark) { root.setAttribute('data-theme', 'dark'); }
    else { root.removeAttribute('data-theme'); }
    var iconL = $('theme-icon-light');
    var iconD = $('theme-icon-dark');
    if (iconL) { iconL.style.display = dark ? 'none' : ''; }
    if (iconD) { iconD.style.display = dark ? '' : 'none'; }
  }

  function toggleTheme() {
    var next = !isDark();
    applyTheme(next);
    try {
      if (next) { localStorage.setItem(THEME_KEY, 'dark'); }
      else { localStorage.removeItem(THEME_KEY); }
    } catch (e) { /* almacenamiento no disponible */ }
  }

  var saved = null;
  try { saved = localStorage.getItem(THEME_KEY); } catch (e) { saved = null; }
  applyTheme(saved === 'dark');

  var themeBtn = $('theme-toggle');
  if (themeBtn) { themeBtn.addEventListener('click', toggleTheme); }

  /* ==========================================================
     2. SCROLL-SPY DEL SIDEBAR
     Recalcula contra el DOM vivo en cada llamada (nunca cachear).
     ========================================================== */
  var navLinks = qsa('#nav a, aside ul a');
  var rafId = null;
  var fallbackId = null;

  function spy() {
    var line = 140;
    var current = null;
    for (var i = 0; i < navLinks.length; i++) {
      var href = navLinks[i].getAttribute('href');
      if (!href || href.charAt(0) !== '#') { continue; }
      var target = document.getElementById(href.slice(1));
      if (target && target.getBoundingClientRect().top <= line) {
        current = navLinks[i];
      }
    }
    for (var j = 0; j < navLinks.length; j++) {
      navLinks[j].classList.toggle('active', navLinks[j] === current);
    }
  }

  /* Patrón canónico del skill: rAF con "null-out" del id (nunca un booleano
     ticking, que puede deadlockear). Además hay un respaldo con setTimeout:
     un rAF puede quedar congelado (pestaña en segundo plano, renderizador
     headless sin compositor) y entonces el scroll-spy se moriría en silencio.

     REGLA CRÍTICA: el respaldo NO puede devolver sin hacer nada. Si el rAF no
     llegó, el fallback cancela el rAF pendiente y ejecuta spy() él mismo.
     Si el rAF llegó primero, es el que cancela al fallback. */
  function scheduleSpy() {
    if (rafId !== null || fallbackId !== null) { return; }

    rafId = window.requestAnimationFrame(function () {
      rafId = null;
      if (fallbackId !== null) { clearTimeout(fallbackId); fallbackId = null; }
      spy();
    });

    fallbackId = window.setTimeout(function () {
      fallbackId = null;
      /* Si el rAF ya corrió, no hay nada que hacer. Si sigue pendiente,
         el rAF está congelado: se cancela y se actualiza igualmente. */
      if (rafId !== null) { window.cancelAnimationFrame(rafId); rafId = null; }
      spy();
    }, 100);
  }

  window.addEventListener('scroll', scheduleSpy, { passive: true });
  window.addEventListener('resize', scheduleSpy, { passive: true });
  window.addEventListener('load', scheduleSpy, { passive: true });
  spy();          // primer render inmediato
  scheduleSpy();  // y de nuevo por si cambió el layout tras cargar las fuentes
  /* Si el navegador ha restaurado una posición de scroll (back/forward cache),
     el primer spy puede haber calculado con la posición antigua. */
  window.addEventListener('pageshow', function () { spy(); }, { passive: true });

  /* ==========================================================
     3. FILTRO DEL SIDEBAR
     ========================================================== */
  var navFilter = $('nav-filter');
  if (navFilter) {
    navFilter.addEventListener('input', function () {
      var term = navFilter.value.trim().toLowerCase();
      var items = qsa('aside li');
      for (var i = 0; i < items.length; i++) {
        var link = items[i].querySelector('a');
        var text = link ? link.textContent.toLowerCase() : '';
        items[i].style.display = (!term || text.indexOf(term) !== -1) ? '' : 'none';
      }
      var groups = qsa('aside .nav-group');
      for (var g = 0; g < groups.length; g++) {
        var ul = groups[g].nextElementSibling;
        var visible = false;
        if (ul) {
          var lis = qsa('li', ul);
          for (var k = 0; k < lis.length; k++) {
            if (lis[k].style.display !== 'none') { visible = true; break; }
          }
        }
        groups[g].style.display = visible ? '' : 'none';
      }
    });
  }

  /* ==========================================================
     4. PROGRESO DE LECTURA + BOTÓN VOLVER ARRIBA
     ========================================================== */
  var bar = $('progress-bar');
  var toTop = $('to-top');

  function updateProgress() {
    var doc = document.documentElement;
    var scrollTop = window.pageYOffset || doc.scrollTop;
    var height = doc.scrollHeight - doc.clientHeight;
    var pct = height > 0 ? (scrollTop / height) * 100 : 0;
    if (bar) { bar.style.width = Math.min(100, Math.max(0, pct)) + '%'; }
    if (toTop) { toTop.classList.toggle('show', scrollTop > 500); }
  }

  window.addEventListener('scroll', updateProgress, { passive: true });
  window.addEventListener('resize', updateProgress, { passive: true });
  updateProgress();

  if (toTop) {
    toTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* ==========================================================
     5. PAUSA GLOBAL DE ANIMACIONES
     ========================================================== */
  function setPaused(paused) {
    document.body.classList.toggle('anim-paused', paused);
    var labels = qsa('.btn-pause');
    for (var i = 0; i < labels.length; i++) {
      labels[i].textContent = paused ? 'Reanudar animación' : 'Pausar animación';
      labels[i].classList.toggle('active', paused);
    }
  }

  var pauseBtns = qsa('.btn-pause');
  for (var p = 0; p < pauseBtns.length; p++) {
    pauseBtns[p].addEventListener('click', function () {
      setPaused(!document.body.classList.contains('anim-paused'));
    });
  }

  /* ==========================================================
     6. GRUPOS DE BOTONES (switchers de diagrama)
     Cada grupo: [data-attr] + manejadores declarados abajo.
     ========================================================== */
  function bindSwitch(attr, handler) {
    var buttons = qsa('[data-' + attr + ']');
    for (var i = 0; i < buttons.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          for (var j = 0; j < buttons.length; j++) { buttons[j].classList.remove('active'); }
          btn.classList.add('active');
          handler(btn.getAttribute('data-' + attr), btn);
        });
      })(buttons[i]);
    }
  }

  /* ---------- 6.1 Figura 1: escala (monolito → microservicios) ---------- */
  var col1 = $('s1-col1'), col2 = $('s1-col2'), col3 = $('s1-col3');
  var a12 = $('s1-arrow-12'), a23 = $('s1-arrow-23');

  function setScale(n) {
    if (!col1) { return; }
    var cols = [col1, col2, col3];
    var arrows = [a12, a23];
    var max = n - 1;
    for (var i = 0; i < cols.length; i++) {
      var visible = i <= max;
      cols[i].setAttribute('opacity', visible ? '1' : '0');
      cols[i].style.transition = 'opacity .5s ease';
      if (i < arrows.length) {
        arrows[i].setAttribute('opacity', i < max ? '1' : '0');
      }
    }
  }

  bindSwitch('scale', function (v) { setScale(parseInt(v, 10)); });

  /* ---------- 6.2 Figura 2: tipo de límite ---------- */
  function setBoundary(kind) {
    var good = $('s3-good'), bad1 = $('s3-bad1'), bad2 = $('s3-bad2');
    if (!good) { return; }
    var states = {
      1: [good, bad1, bad2],
      2: [bad1, good, bad2],
      3: [bad2, bad1, good]
    };
    var arr = states[kind] || states[1];
    for (var i = 0; i < arr.length; i++) {
      arr[i].setAttribute('opacity', i === kind - 1 ? '1' : '0.3');
      arr[i].style.transition = 'opacity .45s ease';
    }
  }

  bindSwitch('bound', function (v) { setBoundary(parseInt(v, 10)); });

  /* ---------- 6.3 Figura 3: síncrono vs asíncrono ---------- */
  function setComm(kind) {
    var sync = $('s4-sync'), asyncG = $('s4-async');
    if (!sync) { return; }
    sync.setAttribute('opacity', kind === 'sync' ? '1' : '0');
    asyncG.setAttribute('opacity', kind === 'async' ? '1' : '0');
    sync.style.transition = 'opacity .4s ease';
    asyncG.style.transition = 'opacity .4s ease';
  }

  bindSwitch('comm', function (v) { setComm(v); });

  /* ---------- 6.4 Figura 5: saga coreografada vs orquestada ---------- */
  function setSaga(kind) {
    var ch = $('s5-choreo'), or = $('s5-orch');
    if (!ch) { return; }
    ch.setAttribute('opacity', kind === 'choreo' ? '1' : '0');
    or.setAttribute('opacity', kind === 'orch' ? '1' : '0');
    ch.style.transition = 'opacity .4s ease';
    or.style.transition = 'opacity .4s ease';
    var readout = $('saga-readout');
    if (readout) {
      readout.textContent = kind === 'choreo' ? 'Coreografada' : 'Orquestada';
    }
    var explain = $('saga-explain');
    if (explain) {
      explain.innerHTML = kind === 'choreo'
        ? '<strong>Coreografada:</strong> cada servicio reacciona a los eventos de los demás. ' +
          'Menos infraestructura, pero el flujo se vuelve invisible y es difícil de depurar.'
        : '<strong>Orquestada:</strong> un coordinador conoce el flujo completo y decide las ' +
          'compensaciones. Más fácil de ver y de depurar, a costa de un componente más que mantener.';
    }
  }

  bindSwitch('saga', function (v) { setSaga(v); });

  /* ---------- 6.5 Figura 5b: CQRS simple vs completa ---------- */
  function setCqrs(kind) {
    var simple = $('s6-simple'), full = $('s6-full');
    if (!simple) { return; }
    simple.setAttribute('opacity', kind === 'simple' ? '1' : '0');
    full.setAttribute('opacity', kind === 'full' ? '1' : '0');
    simple.style.transition = 'opacity .4s ease';
    full.style.transition = 'opacity .4s ease';
  }

  bindSwitch('cqrs', function (v) { setCqrs(v); });

  /* ---------- 6.6 Figura 7: partición de red ---------- */
  function setCap(kind) {
    var bolt = $('s7-bolt');
    var valB = $('s7-val-b'), valC = $('s7-val-c');
    var title = $('s7-title'), l1 = $('s7-line1'), l2 = $('s7-line2');
    var linkAB = $('s7-link-ab'), linkAC = $('s7-link-ac'), linkBC = $('s7-link-bc');
    if (!bolt) { return; }

    if (kind === 'split') {
      bolt.setAttribute('opacity', '1');
      if (valB) { valB.textContent = 'v = 42'; valB.setAttribute('fill', 'var(--muted, #59636e)'); }
      if (valC) { valC.textContent = 'v = 41'; valC.setAttribute('fill', 'var(--d-flow-warn, #9a6700)'); }
      if (linkAB) { linkAB.setAttribute('stroke', 'var(--d-flow-bad, #cf222e)'); linkAB.setAttribute('stroke-dasharray', '4 6'); }
      if (linkAC) { linkAC.setAttribute('stroke', 'var(--d-flow, #57606a)'); }
      if (linkBC) { linkBC.setAttribute('stroke', 'var(--d-flow, #57606a)'); }
      if (title) { title.textContent = 'CON PARTICIÓN · A y C ya no se ven'; title.setAttribute('fill', 'var(--d-flow-bad, #cf222e)'); }
      if (l1) { l1.textContent = 'El nodo A sirve una lectura vieja (v=42). El nodo C sirve la actual (v=41).'; }
      if (l2) { l2.textContent = 'Elegir consistencia → el nodo A deja de responder. Elegir disponibilidad → responde con datos viejos.'; }
    } else {
      bolt.setAttribute('opacity', '0');
      if (valB) { valB.textContent = 'v = 42'; valB.setAttribute('fill', 'var(--muted, #59636e)'); }
      if (valC) { valC.textContent = 'v = 42'; valC.setAttribute('fill', 'var(--muted, #59636e)'); }
      if (linkAB) { linkAB.setAttribute('stroke', 'var(--d-flow, #57606a)'); linkAB.removeAttribute('stroke-dasharray'); }
      if (linkAC) { linkAC.setAttribute('stroke', 'var(--d-flow, #57606a)'); }
      if (linkBC) { linkBC.setAttribute('stroke', 'var(--d-flow, #57606a)'); }
      if (title) { title.textContent = 'SIN PARTICIÓN · todo disponible'; title.setAttribute('fill', 'var(--success, #1a7f37)'); }
      if (l1) { l1.textContent = 'Los tres nodos se ven entre sí. Puedes elegir C o A: no hay conflicto.'; }
      if (l2) { l2.textContent = 'Estrategia típica: consistencia fuerte con reintentos y quorum.'; }
    }
  }

  bindSwitch('cap', function (v) { setCap(v); });


  /* ---------- 6.7 Figura: vista de contexto vs contenedores ---------- */
  function setCtx(kind) {
    var ctx = $('ctx-context');
    var cont = $('ctx-container');
    if (!ctx) { return; }
    ctx.setAttribute('opacity', kind === 'context' ? '1' : '0');
    cont.setAttribute('opacity', kind === 'container' ? '1' : '0');
    ctx.style.transition = 'opacity .4s ease';
    cont.style.transition = 'opacity .4s ease';
  }

  bindSwitch('ctx', function (v) { setCtx(v); });

  /* ---------- 6.8 Figura: topología lineal vs fan-out ---------- */
  function setTopo(kind) {
    var lin = $('topo-linear');
    var hub = $('topo-hub');
    if (!lin) { return; }
    lin.setAttribute('opacity', kind === 'linear' ? '1' : '0');
    hub.setAttribute('opacity', kind === 'hub' ? '1' : '0');
    lin.style.transition = 'opacity .4s ease';
    hub.style.transition = 'opacity .4s ease';
  }

  bindSwitch('topo', function (v) { setTopo(v); });

  /* ---------- 6.9 Figura: flujo de Saga, feliz vs error ---------- */
  function setSagaFlow(kind) {
    var okG = $('sf-ok');
    var failG = $('sf-fail');
    if (!okG) { return; }
    okG.setAttribute('opacity', kind === 'ok' ? '1' : '0');
    failG.setAttribute('opacity', kind === 'fail' ? '1' : '0');
    okG.style.transition = 'opacity .4s ease';
    failG.style.transition = 'opacity .4s ease';
  }

  bindSwitch('sagaflow', function (v) { setSagaFlow(v); });

  /* ---------- 6.10 Figura: monolito distribuido vs microservicios reales ---------- */
  function setArch(kind) {
    var bad = $('arch-bad');
    var good = $('arch-good');
    if (!bad) { return; }
    bad.setAttribute('opacity', kind === 'bad' ? '1' : '0');
    good.setAttribute('opacity', kind === 'good' ? '1' : '0');
    bad.style.transition = 'opacity .4s ease';
    good.style.transition = 'opacity .4s ease';
  }

  bindSwitch('arch', function (v) { setArch(v); });

  /* ==========================================================
     7. EXPLORADOR: ANATOMÍA DEL SERVICIO
     ========================================================== */
  var ANAT = {
    adapter: {
      name: 'Adaptador de entrada',
      what: 'Recibe peticiones HTTP, mensajes del broker o llamadas de un cron, y las traduce a una llamada de caso de uso. Valida la FORMA de la petición (tipos, campos obligatorios, formato) y nada más.',
      fail: 'La validación de negocio se cuela en los controladores. El mismo caso de uso deja de ser reutilizable desde otro canal (API, cola, CLI) porque vive atado al framework web.',
      color: 'var(--d-gateway, #8250df)'
    },
    app: {
      name: 'Capa de aplicación',
      what: 'Orquesta un caso de uso: carga el agregado, coordina los repositorios, decide qué transacción abrir, publica los eventos y devuelve el resultado. Es donde vive la lógica de orquestación, NO la de negocio.',
      fail: 'Los casos de uso se entremezclan con SQL, HTTP y mensajes. El test unitario necesita una base de datos, y acaba en un base de datos de test compartida que nadie sabe rezar.',
      color: 'var(--d-service, #1a7f37)'
    },
    domain: {
      name: 'Dominio',
      what: 'Entidades, value objects e invariantes. Aquí viven las reglas de negocio que son verdaderas del negocio, no de la tecnología. No importa ningún framework: ni ORM, ni HTTP, ni broker.',
      fail: 'La lógica se pierde: se reimplementa en el endpoint, en el consumer y en el job. Y las invariantes solo se comprueban en el camino feliz.',
      color: 'var(--d-async, #bf3989)'
    },
    infra: {
      name: 'Infraestructura',
      what: 'Implementa los puertos definidos hacia fuera: repositorios, clientes de servicios remotos, publicadores de eventos, envío de correos. Es la única capa que sabe qué tecnología hay debajo.',
      fail: 'El dominio queda atado a un ORM o a un SDK concreto. Cambiar de Postgres a Mongo, o de un cliente HTTP a un SDK, se convierte en una refactorización total.',
      color: 'var(--d-data, #0550ae)'
    },
    db: {
      name: 'Base de datos propia',
      what: 'Almacenamiento privado del servicio. Ningún otro servicio lee ni escribe sus tablas directamente. Se accede solo a través de los repositorios que implementan los puertos del dominio.',
      fail: 'Vuelves al monolito distribuido. Un ALTER TABLE bloquea a tres equipos, un cambio de esquema rompe servicios que ni sabían que existían esa tabla.',
      color: 'var(--d-data, #0550ae)'
    },
    obs: {
      name: 'Observabilidad',
      what: 'Emite trazas (OpenTelemetry), métricas RED y logs estructurados, siempre con trace_id, span_id y correlation_id. Expone /health/live, /health/ready y /metrics para el orquestador.',
      fail: 'Entras en producción ciego. Un error en una llamada entre servicios no se puede localizar: solo ves "algo falló" en el servicio que se rompió, sin contexto de la petición.',
      color: 'var(--d-infra, #57606a)'
    }
  };

  var anatOrder = ['adapter', 'app', 'domain', 'infra', 'db', 'obs'];
  var anatSelect = $('anat-select');
  var anatParts = qsa('.anat-part');

  function highlightAnat(key) {
    for (var i = 0; i < anatParts.length; i++) {
      var part = anatParts[i].getAttribute('data-part');
      var isTarget = part === key;
      anatParts[i].setAttribute('stroke-width', isTarget ? '4' : '2.5');
      anatParts[i].setAttribute('opacity', isTarget ? '1' : '0.35');
      anatParts[i].style.transition = 'opacity .3s ease, stroke-width .3s ease';
    }
  }

  function showAnat(key) {
    var data = ANAT[key];
    if (!data) { return; }
    if (anatSelect && anatSelect.value !== key) { anatSelect.value = key; }
    highlightAnat(key);

    var readout = $('anat-readout');
    if (readout) {
      var idx = anatOrder.indexOf(key) + 1;
      readout.textContent = idx + ' de ' + anatOrder.length + ' · ' + data.name;
    }

    var explain = $('anat-explain');
    if (explain) {
      explain.innerHTML =
        '<strong>' + data.name + '.</strong> ' + data.what +
        '<br><br><strong>Si falta:</strong> ' + data.fail;
    }
  }

  if (anatSelect) {
    anatSelect.addEventListener('change', function () { showAnat(anatSelect.value); });
  }

  for (var a = 0; a < anatParts.length; a++) {
    (function (el) {
      el.addEventListener('click', function () {
        showAnat(el.getAttribute('data-part'));
      });
    })(anatParts[a]);
  }

  if (anatSelect && anatSelect.value) { showAnat(anatSelect.value); }

  /* ==========================================================
     8. EXPLORADOR: COMPATIBILIDAD DE CONTRATOS
     ========================================================== */
  var CONTRACT = {
    additive: {
      verdict: 'COMPATIBLE', tone: 'success',
      body: 'El consumidor sigue funcionando: ignora el campo nuevo.',
      body2: 'Despliegue transparente, sin coordinación.',
      action: 'desplegar',
      prod: '{"id": 1, "email": "a@b.com"}',
      cons: '{"id": 1}',
      version: 'v1 → v1'
    },
    required: {
      verdict: 'INCOMPATIBLE', tone: 'danger',
      body: 'El consumidor antiguo revienta al recibir el payload.',
      body2: 'Requiere despliegue coordinado: primero consumidores, luego productor.',
      action: 'coordinar',
      prod: '{"id": 1, "email": "a@b.com"}',
      cons: '{"id": 1, "email": null}',
      version: 'v1 → v2'
    },
    rename: {
      verdict: 'INCOMPATIBLE', tone: 'danger',
      body: 'El consumidor busca el campo viejo y no lo encuentra.',
      body2: 'Renombra, pero publica ambos campos durante un tiempo de transición.',
      action: 'duplicar campo',
      prod: '{"id": 1, "nombre": "Ana"}',
      cons: '{"id": 1, "name": null}',
      version: 'v1 → v2'
    },
    remove: {
      verdict: 'INCOMPATIBLE', tone: 'danger',
      body: 'El consumidor lee un campo que ya no existe.',
      body2: 'Marca el campo como obsoleto y_retíralo en la siguiente versión mayor.',
      action: 'deprecar primero',
      prod: '{"id": 1}',
      cons: '{"id": 1, "legacy": "..."}',
      version: 'v1 → v2'
    },
    type: {
      verdict: 'INCOMPATIBLE', tone: 'danger',
      body: 'El deserializador falla: espera string, recibe número.',
      body2: 'Publica un campo nuevo con el tipo correcto y migra por etapas.',
      action: 'campo nuevo',
      prod: '{"id": 1, "total": 42}',
      cons: '{"id": 1, "total": "42"}',
      version: 'v1 → v2'
    }
  };

  var contractSelect = $('contract-change');
  var contractReadout = $('contract-readout');
  var contractExplain = $('contract-explain');

  function toneColor(tone) {
    if (tone === 'success') { return 'var(--success, #1a7f37)'; }
    if (tone === 'danger') { return 'var(--danger, #cf222e)'; }
    return 'var(--muted, #59636e)';
  }

  function showContract(key) {
    var data = CONTRACT[key];
    if (!data) { return; }

    var box = $('ctr-result-box');
    var title = $('ctr-result-title');
    var body = $('ctr-result-body');
    var body2 = $('ctr-result-body2');
    var action = $('ctr-result-action');
    var prodJson = $('ctr-prod-json');
    var consJson = $('ctr-cons-json');
    var arrowLabel = $('ctr-arrow-label');

    var color = toneColor(data.tone);

    if (box) { box.setAttribute('stroke', color); box.setAttribute('fill', data.tone === 'success' ? 'var(--success-bg, #dafbe1)' : 'var(--danger-bg, #ffebe9)'); }
    if (title) { title.textContent = data.verdict; title.setAttribute('fill', color); }
    if (body) { body.textContent = data.body; }
    if (body2) { body2.textContent = data.body2; }
    if (action) { action.textContent = data.action; action.setAttribute('fill', color); }
    if (prodJson) { prodJson.textContent = data.prod; }
    if (consJson) { consJson.textContent = data.cons; }
    if (arrowLabel) { arrowLabel.textContent = data.version; }

    if (contractReadout) {
      contractReadout.textContent = data.verdict;
      contractReadout.style.color = color;
    }

    if (contractExplain) {
      contractExplain.innerHTML = data.tone === 'success'
        ? '<strong>Compatible.</strong> ' + data.body + ' ' + data.body2 +
          ' La regla: solo lo que el productor puede cambiar sin que el consumidor se entere ' +
          'se despliega de forma inmediata.'
        : '<strong>Incompatible.</strong> ' + data.body + ' ' + data.body2 +
          ' Necesitas una ventana de transición: despliega primero a los consumidores, ' +
          'luego al productor, y retira el campo viejo más tarde.';
    }
  }

  if (contractSelect) {
    contractSelect.addEventListener('change', function () { showContract(contractSelect.value); });
    showContract(contractSelect.value);
  }

  /* ==========================================================
     9. SIMULADOR DE RESILIENCIA
     ========================================================== */
  var simLatency = $('sim-latency');
  var simErrors  = $('sim-errors');
  var simProt    = $('sim-protection');
  var simReadout = $('sim-readout');
  var simExplain = $('sim-explain');

  function simUpdate() {
    if (!simLatency) { return; }

    var latency = parseInt(simLatency.value, 10);
    var errors  = simErrors ? parseInt(simErrors.value, 10) : 0;
    var prot    = simProt ? simProt.value : 'none';

    var aState = $('sim-a-state');
    var bState = $('sim-b-state');
    var cState = $('sim-c-state');
    var boxB   = $('sim-box-b');
    var protG  = $('sim-prot');
    var linkAB = $('sim-link-ab');
    var linkBC = $('sim-link-bc');
    var labAB  = $('sim-link-ab-label');
    var labBC  = $('sim-link-bc-label');
    var latOut = $('sim-latency-out');
    var avOut  = $('sim-avail-out');

    var healthy = latency <= 800 && errors < 20;
    var degraded = !healthy && errors < 60;
    var broken = errors >= 60 || (latency >= 2500 && prot === 'none');

    /* --- latencias --- */
    var latAB = latency;
    var latBC = latency;
    if (prot === 'timeout' || prot === 'full') {
      /* el timeout corta la llamada, pero añade reintentos */
      latAB = latency <= 800 ? latency : 800;
      latBC = latency <= 800 ? latency : 800;
      if (latency > 800) {
        latAB = 800 + 120; /* reintento con backoff */
        latBC = 800 + 120;
      }
    }
    if (prot === 'breaker' || prot === 'full') {
      /* el breaker corta: falla rápido en vez de esperar */
      latAB = latency <= 800 ? latency : 40;
      latBC = latency <= 800 ? latency : 40;
    }

    var total = latAB + latBC;

    /* --- disponibilidad observada --- */
    var avail;
    if (prot === 'none' || prot === 'timeout') {
      avail = 100 - errors;
      if (latency >= 2000) { avail = Math.min(avail, 45); }
    } else {
      /* breaker + bulkhead: el sistema sobrevive, se degrada */
      avail = errors >= 60 ? 70 : Math.max(90, 100 - errors);
    }
    if (avail < 0) { avail = 0; }

    /* --- textos --- */
    var tone = healthy ? 'success' : (degraded ? 'warn' : 'danger');
    var toneHex = tone === 'success' ? 'var(--success, #1a7f37)'
                : tone === 'warn' ? 'var(--warn, #9a6700)'
                : 'var(--danger, #cf222e)';

    if (aState) { aState.textContent = broken ? 'DEGRADADO' : 'OK'; aState.setAttribute('fill', toneHex); }
    if (bState) {
      bState.textContent = broken ? 'CAÍDO' : (degraded ? 'DEGRADADO' : 'OK');
      bState.setAttribute('fill', broken ? 'var(--danger, #cf222e)' : (degraded ? 'var(--warn, #9a6700)' : 'var(--success, #1a7f37)'));
    }
    if (cState) { cState.textContent = broken ? 'SIN RESPUESTA' : 'OK'; cState.setAttribute('fill', toneHex); }

    if (boxB) {
      boxB.setAttribute('stroke', broken ? 'var(--danger, #cf222e)' : (degraded ? 'var(--warn, #9a6700)' : 'var(--d-service, #1a7f37)'));
    }
    if (protG) {
      protG.setAttribute('opacity', (prot === 'breaker' || prot === 'full') ? '1' : '0.25');
    }
    if (linkAB) {
      linkAB.setAttribute('stroke', broken ? 'var(--d-flow-bad, #cf222e)' : 'var(--d-flow, #57606a)');
      linkAB.setAttribute('stroke-dasharray', broken ? '3 5' : '');
      linkAB.classList.toggle('fast', latency < 800);
      linkAB.classList.toggle('slow', latency >= 800);
    }
    if (linkBC) {
      linkBC.setAttribute('stroke', broken ? 'var(--d-flow-bad, #cf222e)' : 'var(--d-flow, #57606a)');
      linkBC.classList.toggle('fast', latency < 800);
      linkBC.classList.toggle('slow', latency >= 800);
    }
    if (labAB) { labAB.textContent = latAB + ' ms'; }
    if (labBC) { labBC.textContent = latBC + ' ms'; }

    if (latOut) {
      latOut.textContent = total + ' ms';
      latOut.setAttribute('fill', total > 1200 ? 'var(--danger, #cf222e)' : (total > 600 ? 'var(--warn, #9a6700)' : 'var(--text, #1f2328)'));
    }
    if (avOut) {
      avOut.textContent = avail.toFixed(1) + ' %';
      avOut.setAttribute('fill', avail >= 99 ? 'var(--success, #1a7f37)' : (avail >= 85 ? 'var(--warn, #9a6700)' : 'var(--danger, #cf222e)'));
    }

    if (simReadout) {
      simReadout.textContent = healthy ? 'Sistema sano' : (degraded ? 'Degradado' : 'Cascada activa');
      simReadout.style.color = toneHex;
    }

    if (simExplain) {
      var txt;
      if (prot === 'none') {
        txt = '<strong>Sin protecciones.</strong> ' +
          (latency >= 2000
            ? 'El servicio lento retiene los hilos del llamante. El pool se agota y el fallo se propaga a quien llama: eso es una cascada.'
            : 'Mientras la latencia y los errores sean bajos no se ve nada. Sube la latencia o los errores y observa cómo el sistema entero se degrada.');
      } else if (prot === 'timeout') {
        txt = '<strong>Timeout + reintentos.</strong> ' +
          'El timeout evita que las llamadas se cuelguen para siempre, pero los reintentos <em>multiplican</em> ' +
          'la carga sobre un servicio que ya está saturado. Sube los errores y verás que la latencia total crece.';
      } else if (prot === 'breaker') {
        txt = '<strong>Circuit breaker + bulkhead.</strong> ' +
          'El breaker corta la llamada tras varios fallos y falla <em>rápido</em>, liberando al llamante. ' +
          'El bulkhead aísla los recursos para que la dependencia lenta no agote todo el proceso. El sistema se degrada en lugar de caer.';
      } else {
        txt = '<strong>Todas las protecciones.</strong> ' +
          'Timeout, reintentos con backoff, circuit breaker y bulkhead trabajando juntos. ' +
          'El sistema sigue disponible con una latencia peor: degradación graciosa en vez de caída total.';
      }
      simExplain.innerHTML = txt;
    }
  }

  if (simLatency) {
    simLatency.addEventListener('input', simUpdate);
    simLatency.addEventListener('change', simUpdate);
  }
  if (simErrors) {
    simErrors.addEventListener('input', simUpdate);
    simErrors.addEventListener('change', simUpdate);
  }
  if (simProt) {
    simProt.addEventListener('change', simUpdate);
  }
  if (simLatency) { simUpdate(); }


  /* ==========================================================
     11. EXPLORADOR: CATÁLOGO DE PATRONES
     Cada patrón con su anatomía: problema -> fuerzas -> solución.
     ========================================================== */
  var PATTERNS = {
    timeout: {
      name: 'Timeout',
      problem: 'Una dependencia lenta retiene los hilos del llamante. Si el servicio B tarda 30 segundos, los 5 hilos de A se quedan esperando: A deja de atender cualquier otra petición.',
      forces: 'Hay que proteger al llamante del peor caso del called, pero abandonar la espera indefinidamente tiene un precio: el error que se devuelve puede ser un falso negativo.',
      solution: 'Toda llamada remota lleva un límite de tiempo. Cuando se agota, la llamada se aborta y se devuelve un error de inmediato.',
      usage: 'Obligatorio en el 100 % de las llamadas entre servicios. Nunca es opcional.',
      group: 'Resiliencia'
    },
    retry: {
      name: 'Retry con backoff',
      problem: 'Un fallo transitorio — la red se cayó un segundo, una réplica estaba reiniciándose — hace fallar la petición aunque el servicio esté sano. Con varias instancias detrás de un balanceador, el siguiente intento puede alcanzar una sana.',
      forces: 'Reintentar aumenta la probabilidad de éxito, pero multiplica la carga sobre un servicio que puede estar saturado. Hay que decidir qué fallos son transitorios y cuáles son definitivos.',
      solution: 'Se reintenta solo ante errores transitorios (timeout, 502, 503, 504), con espera creciente y aleatoria entre intentos, y con un tope máximo de intentos.',
      usage: 'Solo sobre operaciones idempotentes. Nunca sobre un error de validación 4xx.',
      group: 'Resiliencia'
    },
    breaker: {
      name: 'Circuit Breaker',
      problem: 'Cuando el destino está caído, cada llamada espera el timeout completo antes de fallar. Multiplicado por el número de llamantes, eso es una cascada: el sistema entero se vuelve lento aunque solo un servicio esté muerto.',
      forces: 'Dejar de llamar protege al llamante, pero.rejecting peticiones que podrían haber funcionado convierte un problema parcial en una caída total.',
      solution: 'Tras N fallos consecutivos el breaker se abre y falla de inmediato sin llamar. Pasado un tiempo de espera, pasa a semi-abierto y deja pasar unas pocas llamadas de prueba.',
      usage: 'Siempre combinado con retry, y colocado antes: el breaker corta, el retry reintenta.',
      group: 'Resiliencia'
    },
    bulkhead: {
      name: 'Bulkhead',
      problem: 'Un servicio con 5 hilos que atiende dos endpoints, uno rápido y otro lento. Si 5 peticiones lentas ocupan los 5 hilos, el endpoint rápido deja de responder: la lentitud de una dependencia se contagia a funcionalidades que no la usan.',
      forces: 'Aislar recursos evita el arrastre cruzado, pero reduce el throughput total: los pools quedan ociosos mientras unas peticiones esperan.',
      solution: 'Cada dependencia tiene su propio pool de recursos, dimensionado según lo que puede soportar. La saturación de un pool no afecta a los demás.',
      usage: 'Cuando un proceso llama a dependencias con perfiles de latencia muy distintos. Un pool por dependencia, no un pool global.',
      group: 'Resiliencia'
    },
    ratelimit: {
      name: 'Rate Limiter',
      problem: 'Un pico de tráfico mantiene la carga por encima de lo que el servicio puede procesar. El servicio no se cae de golpe: se degrada, responde cada vez más lento y acaba por caer, arrastrando a todo lo que depende de él.',
      forces: 'Limitar protege al servidor, pero rechaza peticiones que eran legítimas. El límite debe estar bien puesto o se convierte en un denial of service autoinfligido.',
      solution: 'Se controla el número de llamadas aceptadas en una ventana de tiempo. Las que exceden se rechazan con 429 y una cabecera Retry-After.',
      usage: 'En el borde, por cliente o por plan. Necesita un Retry-After para que el cliente no entre en un retry storm.',
      group: 'Resiliencia'
    },
    aggregator: {
      name: 'API Composition (Aggregator)',
      problem: 'La ficha de un producto necesita el detalle del producto, las promociones y las reseñas, que viven en tres servicios. Si el frontend hace las tres llamadas, conoce la topología del sistema y la latencia total es la suma.',
      forces: 'Componer en el servidor reduce llamadas y oculta la complejidad, pero añade un servicio nuevo que puede convertirse en el nuevo punto de fallo y en un cuello de botella.',
      solution: 'Un servicio agregador recibe la petición del cliente, llama a los servicios independientes en paralelo, combina las respuestas y devuelve una sola. Cada llamada tiene su propio fallback: si las reseñas fallan, la respuesta se entrega sin reseñas.',
      usage: 'Cuando varios datos de la misma pantalla vienen de servicios distintos y el número de clientes es manejable.',
      group: 'Integración'
    },
    scatter: {
      name: 'Scatter-Gather',
      problem: 'Un flujo necesita tres tareas que no dependen entre sí. Ejecutadas en serie, el resultado tarda la suma: 800 + 300 + 500 = 1600 ms, de los cuales 1200 son espera pura.',
      forces: 'Ejecutar en paralelo reduce la latencia al máximo, pero el tiempo total pasa a depender de la tarea más lenta. Una tarea mala retrasa todo el conjunto.',
      solution: 'El agregador lanza todas las tareas a la vez (scatter) y espera a que terminen (gather), combinando los resultados. Las tareas que fallan se sustituyen por un valor por defecto.',
      usage: 'Solo con tareas independientes. Si una necesita el resultado de otra, no es scatter-gather.',
      group: 'Integración'
    },
    pubsub: {
      name: 'PubSub',
      problem: 'El servicio de pedidos no debería saber que existen notificaciones, auditoría y analítica. Si los conoce, cada nuevo consumidor obliga a tocar y redesplegar al productor.',
      forces: 'El desacoplamiento permite añadir consumidores libremente, pero el productor pierde el control sobre quién recibe y sobre qué se puede reprocesar.',
      solution: 'El productor publica en un topic o canal sin saber quién escucha. Cada consumidor se suscribe por su cuenta a lo que le interesa.',
      usage: 'Como patrón completo, con broker con log y offsets. Redis PubSub sirve para notificaciones descartables, no para eventos que deban reprocesarse.',
      group: 'Integración'
    },
    ecst: {
      name: 'Event Carried State Transfer',
      problem: 'El servicio de pedidos necesita saber el nombre del usuario en cada consulta. Si pide ese dato al servicio de usuarios en cada petición, crea una dependencia directa y una cascada de latencia.',
      forces: 'Copiar el dato elimina la llamada remota, pero crea copias del mismo dato en varios sitios, que pueden desincronizarse.',
      solution: 'El servicio propietario publica el estado en el bus de eventos. Los demás servicios lo consumen y mantienen una copia local de solo lectura.',
      usage: 'Para datos pequeños que se leen mucho y cambian poco. Necesita un proceso de reconciliación para las divergencias.',
      group: 'Integración'
    },
    sidecar: {
      name: 'Sidecar (Kubernetes)',
      problem: 'Implementar mTLS, reintentos, timeouts y trazas distribuidas en cada microservicio significa repetirlo en cada lenguaje y mantenerlo sincronizado. En una malla de diez servicios, es diez implementaciones.',
      forces: 'Centralizar esas políticas simplifica el código de negocio, pero añade un salto de red en cada llamada y una plataforma entera que hay que operar.',
      solution: 'Un contenedor auxiliar (sidecar) se ejecuta junto a la aplicación en el mismo pod. Intercepta el tráfico de red y aplica las políticas transversales de forma transparente.',
      usage: 'Cuando tienes suficientes servicios y equipos para justificar la complejidad. Con menos de ~5 servicios, una librería es más honesta.',
      group: 'Plataforma'
    }
  };

  var patSelect = $('pat-select');

  function showPattern(key) {
    var data = PATTERNS[key];
    if (!data) { return; }

    var groups = {
      timeout: 'pat-timeout', retry: 'pat-retry', breaker: 'pat-breaker',
      bulkhead: 'pat-bulkhead', ratelimit: 'pat-ratelimit',
      aggregator: 'pat-aggregator', scatter: 'pat-scatter',
      pubsub: 'pat-pubsub', ecst: 'pat-ecst', sidecar: 'pat-sidecar'
    };

    var ids = Object.keys(groups);
    for (var i = 0; i < ids.length; i++) {
      var el = $(groups[ids[i]]);
      if (!el) { continue; }
      var on = (ids[i] === key);
      el.setAttribute('opacity', on ? '1' : '0');
      el.style.transition = 'opacity .35s ease';
    }

    var readout = $('pat-readout');
    if (readout) { readout.textContent = data.group + ' · ' + data.name; }

    var explain = $('pat-explain');
    if (explain) {
      explain.innerHTML =
        '<strong>Problema.</strong> ' + data.problem +
        '<br><br><strong>Fuerzas en conflicto.</strong> ' + data.forces +
        '<br><br><strong>Solución.</strong> ' + data.solution +
        '<br><br><strong>Cuándo usarlo.</strong> ' + data.usage;
    }
  }

  if (patSelect) {
    patSelect.addEventListener('change', function () { showPattern(patSelect.value); });
    showPattern(patSelect.value);
  }

  /* ==========================================================
     9b. BANCO DE PREGUNTAS DE ENTREVISTA (sección 16)
     Filtros por nivel/eje/búsqueda, acordeón y autoevaluación.
     ========================================================== */
  var qLevel = $('q-level');
  var qTopic = $('q-topic');
  var qSearch = $('q-search');
  var qCount = $('q-count');
  var qItems = qsa('#qbank article.q');

  /* --- Poblar el selector de búsqueda con las claves de cada pregunta --- */
  if (qSearch && qItems.length) {
    var seen = {};
    var labels = [];
    for (var qi = 0; qi < qItems.length; qi++) {
      var key = qItems[qi].getAttribute('data-key') || '';
      var titleEl = qItems[qi].querySelector('.q-title');
      var title = titleEl ? titleEl.textContent : '';
      var short = title.length > 46 ? title.slice(0, 46) + '…' : title;
      var label = key + ' — ' + short;
      if (!seen[key]) {
        seen[key] = true;
        labels.push({ v: key, t: label });
      }
    }
    labels.sort(function (a, b) { return a.t.localeCompare(b.t, 'es'); });
    for (var lb = 0; lb < labels.length; lb++) {
      var opt = document.createElement('option');
      opt.value = labels[lb].v;
      opt.textContent = labels[lb].t;
      qSearch.appendChild(opt);
    }
  }

  /* --- Filtrado --- */
  function applyFilters() {
    var lv = qLevel ? qLevel.value : 'all';
    var tp = qTopic ? qTopic.value : 'all';
    var sk = qSearch ? qSearch.value : 'all';
    var visible = 0;

    for (var i = 0; i < qItems.length; i++) {
      var el = qItems[i];
      var okL = lv === 'all' || el.getAttribute('data-level') === lv;
      var okT = tp === 'all' || el.getAttribute('data-topic') === tp;
      var okS = sk === 'all' || el.getAttribute('data-key') === sk;
      var show = okL && okT && okS;
      if (show) { visible++; }
      if (show) { el.removeAttribute('hidden'); }
      else { el.setAttribute('hidden', ''); }
    }

    if (qCount) {
      qCount.textContent = visible === 1 ? '1 pregunta' : visible + ' preguntas';
    }
  }

  if (qLevel) { qLevel.addEventListener('change', applyFilters); }
  if (qTopic) { qTopic.addEventListener('change', applyFilters); }
  if (qSearch) { qSearch.addEventListener('change', applyFilters); }
  if (qItems.length) { applyFilters(); }

  /* --- Acordeón: la cabecera alterna la respuesta --- */
  for (var qh = 0; qh < qItems.length; qh++) {
    (function (item) {
      var head = item.querySelector('.q-head');
      var body = item.querySelector('.q-body');
      if (!head || !body) { return; }
      body.setAttribute('hidden', '');
      head.setAttribute('aria-expanded', 'false');
      head.addEventListener('click', function () {
        var open = item.classList.toggle('open');
        if (open) { body.removeAttribute('hidden'); }
        else { body.setAttribute('hidden', ''); }
        head.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    })(qItems[qh]);
  }

  /* --- Autoevaluación: contador de dominios defendidos --- */
  var saList = $('sa-list');
  var saScore = $('sa-score');
  if (saList && saScore) {
    var boxes = qsa('input[type="checkbox"]', saList);
    var total = boxes.length;
    function updateScore() {
      var n = 0;
      for (var i = 0; i < boxes.length; i++) {
        if (boxes[i].checked) { n++; }
      }
      saScore.textContent = n + ' de ' + total;
    }
    for (var b = 0; b < boxes.length; b++) {
      boxes[b].addEventListener('change', updateScore);
    }
    updateScore();
  }

  /* ==========================================================
     10. ATAJOS DE TECLADO
     ========================================================== */
  document.addEventListener('keydown', function (ev) {
    var tag = (ev.target && ev.target.tagName) ? ev.target.tagName.toLowerCase() : '';
    var typing = (tag === 'input' || tag === 'textarea' || tag === 'select' || ev.target.isContentEditable);

    if (ev.key === 'Escape') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (typing) { ev.target.blur(); }
      return;
    }

    if (typing || ev.metaKey || ev.ctrlKey || ev.altKey) { return; }

    if (ev.key === '/') {
      ev.preventDefault();
      if (navFilter) { navFilter.focus(); navFilter.select(); }
      return;
    }
    if (ev.key === 't' || ev.key === 'T') {
      ev.preventDefault();
      toggleTheme();
      return;
    }
    if (ev.key === 'p' || ev.key === 'P') {
      ev.preventDefault();
      setPaused(!document.body.classList.contains('anim-paused'));
      return;
    }
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      /* navegación suave entre secciones con las flechas */
      var ids = navLinks.map(function (l) { return l.getAttribute('href'); });
      var idx = -1;
      for (var i = 0; i < ids.length; i++) {
        if (ids[i] && ids[i].charAt(0) === '#') {
          var el = document.getElementById(ids[i].slice(1));
          if (el && el.getBoundingClientRect().top <= 140) { idx = i; }
        }
      }
      var next = ev.key === 'ArrowDown' ? idx + 1 : idx - 1;
      if (next >= 0 && next < ids.length && ids[next] && ids[next].charAt(0) === '#') {
        var target = document.getElementById(ids[next].slice(1));
        if (target) {
          ev.preventDefault();
          window.scrollTo({ top: target.offsetTop - 90, behavior: 'smooth' });
        }
      }
    }
  });

  /* ==========================================================
     11. GLOSARIO CON TOOLTIP (términos marcados con .gloss)
     ========================================================== */
  var GLOSS = {
    'idempotencia': 'Repetir la misma operación produce el mismo efecto que la primera vez.',
    'outbox': 'Tabla donde se registran los eventos en la misma transacción que el cambio de estado.',
    'circuit breaker': 'Tras varios fallos, deja de llamar a la dependencia y falla rápido.',
    'bulkhead': 'Aislamiento de recursos por dependencia para que una degrade solo su pool.',
    'backoff': 'Espera creciente entre reintentos, con jitter aleatorio.',
    'trace_id': 'Identificador de la petición completa a través de todos los servicios.',
    'correlation_id': 'Identificador de negocio que sobrevive a los cambios de contexto técnico.',
    'saga': 'Transacción distribuida compuesta por transacciones locales con compensación.',
    'consumer lag': 'Número de mensajes pendientes de consumir. La métrica clave de un sistema asíncrono.',
    'dead letter queue': 'Cola donde acaban los mensajes que agotaron sus reintentos.',
    'canary': 'Despliegue de una versión nueva a un pequeño porcentaje del tráfico.',
    'expand': 'Primera fase de una migración: añadir la columna nueva sin quitar la vieja.',
    'contract': 'Última fase de una migración: eliminar la columna vieja.',
    'service mesh': 'Capa que gestiona mTLS, reintentos y telemetría fuera del código de aplicación.'
  };

  function glossTip(term) {
    var el = document.createElement('span');
    el.className = 'gloss-tip';
    el.setAttribute('aria-hidden', 'true');
    el.textContent = GLOSS[term];
    return el;
  }

  function decorateGlossary() {
    var skip = Object.keys(GLOSS);
    var walker = document.createTreeWalker(
      document.querySelector('main'),
      NodeFilter.SHOW_TEXT,
      null,
      false
    );

    var texts = [];
    var node;
    while ((node = walker.nextNode())) {
      if (node.nodeValue && node.nodeValue.trim().length > 0) {
        var parent = node.parentNode;
        if (!parent) { continue; }
        var tag = parent.nodeName ? parent.nodeName.toLowerCase() : '';
        if (tag === 'script' || tag === 'style' || tag === 'code' || tag === 'tspan') { continue; }
        /* NUNCA tocar contenido dentro de un <svg>: el SVG es XML y un <span>
           dentro de un <text> rompe el XML válido (y el verificador lo detecta). */
        if (parent.namespaceURI === 'http://www.w3.org/2000/svg') { continue; }
        if (parent.closest && parent.closest('svg')) { continue; }
        /* Contenido generado o literal (escenas 3D, tarjetas que giran, retos):
           el tooltip del glosario se recortaría dentro de las caras 3D. */
        if (parent.closest && parent.closest('[data-nogloss]')) { continue; }
        texts.push(node);
      }
    }

    for (var t = 0; t < texts.length; t++) {
      var txtNode = texts[t];
      var value = txtNode.nodeValue;
      var lower = value.toLowerCase();

      for (var k = 0; k < skip.length; k++) {
        var term = skip[k];
        var pos = lower.indexOf(term);
        while (pos !== -1) {
          var before = value.charAt(pos - 1);
          var after = value.charAt(pos + term.length);
          var isWord = !before || !/[a-záéíóúñ]/i.test(before);
          var isWordEnd = !after || !/[a-záéíóúñ]/i.test(after);
          if (isWord && isWordEnd) { break; }
          pos = lower.indexOf(term, pos + 1);
        }
        if (pos === -1) { continue; }

        var parent = txtNode.parentNode;
        if (!parent) { continue; }

        var frag = document.createDocumentFragment();
        var pre = value.slice(0, pos);
        var mid = value.slice(pos, pos + term.length);
        var post = value.slice(pos + term.length);

        if (pre) { frag.appendChild(document.createTextNode(pre)); }
        var mark = document.createElement('span');
        mark.className = 'gloss';
        mark.appendChild(document.createTextNode(mid));
        mark.appendChild(glossTip(term));
        frag.appendChild(mark);

        parent.replaceChild(frag, txtNode);
        if (post) {
          var rest = document.createTextNode(post);
          parent.insertBefore(rest, mark.nextSibling);
        }
        txtNode = rest;
        value = post;
        lower = value.toLowerCase();
      }
    }
  }

  try {
    decorateGlossary();
  } catch (e) {
    /* si falla, la página sigue funcionando sin tooltips */
  }

  /* ==========================================================
     12. TOOLTIP DE GLOSARIO (delegado, para elementos añadidos)
     ========================================================== */
  document.addEventListener('mouseover', function (ev) {
    var t = ev.target;
    if (t && t.classList && t.classList.contains('gloss')) {
      var tip = t.querySelector('.gloss-tip');
      if (tip) { tip.setAttribute('aria-hidden', 'false'); }
    }
  });

  /* ==========================================================
     13. INICIALIZACIÓN DE LA FIGURA 1 (estado inicial)
     ========================================================== */
  setScale(1);
  setComm('sync');
  setCqrs('simple');
  setCtx('context');
  setTopo('linear');
  setSagaFlow('ok');
  setArch('bad');

  /* ==========================================================
     14. SIMULADORES DE IA (roundtrip y coste de tokens)
     ========================================================== */
  var fmt = function (n) {
    if (!isFinite(n)) { return '—'; }
    return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };
  var eur = function (n) {
    if (!isFinite(n)) { return '—'; }
    return (n < 0.01 ? n.toFixed(4) : n.toFixed(2)).replace('.', ',') + ' $';
  };

  /* ---- 14.1 Simulador de roundtrip (sección 23) ---- */
  var RT_MODELS = {
    mini:  { name: 'Mini',   in: 0.25, out: 1.25 },
    mid:   { name: 'Medio',  in: 3,    out: 15   },
    large: { name: 'Grande', in: 15,   out: 75   }
  };

  function rtCompute(opts) {
    var m = RT_MODELS[opts.model] || RT_MODELS.mid;
    var turns = opts.turnos, tools = opts.tools;
    var ctx = opts.base;              /* tokens de contexto inicial */
    var inTotal = 0, outTotal = 0, trips = 0, ms = 0;
    var perTurn = [];
    var ctxSmall = opts.base;         /* contexto con compactación */
    for (var t = 0; t < turns; t++) {
      var inTok = opts.base + opts.system + ctx + tools * opts.toolres;
      inTotal += inTok;
      outTotal += opts.out;
      trips += 1 + tools;
      ms += 800 + opts.out * 12 + tools * 450;
      perTurn.push(inTok);
      ctx += tools * opts.toolres;
      ctxSmall += tools * opts.toolres;
      if (opts.compact && (t + 1) % 3 === 0) { ctxSmall = opts.base + 400; }
    }
    var cost = (inTotal / 1e6) * m.in + (outTotal / 1e6) * m.out;
    /* el cálculo compactado usa su propio acumulador */
    var inCompact = 0; ctxSmall = opts.base;
    for (var j = 0; j < turns; j++) {
      inCompact += opts.base + opts.system + ctxSmall + tools * opts.toolres;
      ctxSmall += tools * opts.toolres;
      if (opts.compact && (j + 1) % 3 === 0) { ctxSmall = opts.base + 400; }
    }
    var costCompact = (inCompact / 1e6) * m.in + (outTotal / 1e6) * m.out;
    return {
      inTotal: inTotal, outTotal: outTotal, trips: trips, ms: ms,
      cost: cost, costCompact: costCompact, inCompact: inCompact,
      perTurn: perTurn
    };
  }

  function rtBars(r) {
    var host = $('ai-rt-bars');
    if (!host) { return; }
    var max = Math.max.apply(null, r.perTurn.concat([1]));
    var html = '';
    for (var i = 0; i < r.perTurn.length; i++) {
      var pct = Math.round((r.perTurn[i] / max) * 100);
      html += '<div class="ai-bar-row"><span class="ai-bar-lab">T' + (i + 1) + '</span>' +
              '<span class="ai-bar-track"><span class="ai-bar-fill" style="width:' + pct + '%"></span></span>' +
              '<span class="ai-bar-val">' + fmt(r.perTurn[i]) + '</span></div>';
    }
    host.innerHTML = html;
  }

  function rtUpdate() {
    var turnoEl = $('ai-rt-turnos'), toolEl = $('ai-rt-tools'), baseEl = $('ai-rt-base');
    var resEl = $('ai-rt-toolres'), outEl = $('ai-rt-out'), modelEl = $('ai-rt-model');
    if (!turnoEl) { return; }
    var opts = {
      turnos: +turnoEl.value,
      tools: +toolEl.value,
      base: +baseEl.value,
      system: 1200,
      toolres: +resEl.value,
      out: +outEl.value,
      model: modelEl ? modelEl.value : 'mid',
      compact: true
    };
    var r = rtCompute(opts);
    var set = function (id, val, cls) {
      var el = $(id);
      if (!el) { return; }
      el.textContent = val;
      el.parentNode.className = 'out-cell' + (cls ? ' ' + cls : '');
    };
    set('ai-rt-v-trips', fmt(r.trips) + ' viajes', r.trips > 40 ? 'bad' : 'ok');
    set('ai-rt-v-in', fmt(r.inTotal) + ' in', '');
    set('ai-rt-v-out', fmt(r.outTotal) + ' out', '');
    set('ai-rt-v-cost', eur(r.cost), r.cost > 1 ? 'warn' : 'ok');
    set('ai-rt-v-lat', (r.ms / 1000).toFixed(1).replace('.', ',') + ' s', r.ms > 30000 ? 'bad' : '');
    var cv = $('ai-rt-v-compact');
    if (cv) {
      var save = r.cost > 0 ? Math.round((1 - r.costCompact / r.cost) * 100) : 0;
      cv.textContent = save > 0 ? (save + ' % menos (' + eur(r.costCompact) + ')') : 'sin diferencia';
      cv.parentNode.className = 'out-cell' + (save > 25 ? 'ok' : save > 0 ? 'warn' : '');
    }
    var tv = $('ai-rt-v-turnos'), tw = $('ai-rt-v-tools'), bv = $('ai-rt-v-base'),
        rv = $('ai-rt-v-toolres'), ov = $('ai-rt-v-outt');
    if (tv) { tv.textContent = opts.turnos; }
    if (tw) { tw.textContent = opts.tools; }
    if (bv) { bv.textContent = fmt(opts.base); }
    if (rv) { rv.textContent = fmt(opts.toolres); }
    if (ov) { ov.textContent = fmt(opts.out); }
    rtBars(r);
  }

  /* ---- 14.2 Optimizador de tokens (sección 27) ---- */
  var TOK = {
    turnos: 6, tools: 3, base: 2000, system: 1200, toolres: 400, out: 300,
    inMid: 3, outMid: 15, inSmall: 0.25, outSmall: 1.25
  };

  function tokBaseline() {
    var ctx = TOK.base, inTotal = 0, outTotal = 0;
    for (var t = 0; t < TOK.turnos; t++) {
      inTotal += TOK.base + TOK.system + ctx + TOK.tools * TOK.toolres;
      outTotal += TOK.out;
      ctx += TOK.tools * TOK.toolres;
    }
    return { inTok: inTotal, outTok: outTotal };
  }

  var TOK_STRATS = [
    { key: 'base',    label: 'Sin optimizar' },
    { key: 'cache',   label: 'Prompt caching (prefijo estable)' },
    { key: 'compact', label: 'Compactación del contexto' },
    { key: 'small',   label: 'Enrutado a modelo pequeño' },
    { key: 'short',   label: 'Salida acotada' },
    { key: 'all',     label: 'Las cinco combinadas' }
  ];

  function tokApply(key, b) {
    var res = { inTok: b.inTok, outTok: b.outTok, inRate: TOK.inMid, outRate: TOK.outMid };
    if (key === 'base') { return res; }
    if (key === 'cache' || key === 'all') {
      /* el primer turno se paga entero; el resto se sirve desde caché (10 %) */
      var cached = 0, full = 0, ctx = TOK.base;
      for (var t = 0; t < TOK.turnos; t++) {
        var turn = TOK.base + TOK.system + ctx + TOK.tools * TOK.toolres;
        if (t === 0) { full += turn; } else { cached += turn; }
        ctx += TOK.tools * TOK.toolres;
      }
      res.inTok = Math.round(full + cached * 0.1);
    }
    if (key === 'compact' || key === 'all') {
      var ctx2 = TOK.base, in2 = 0;
      for (var j = 0; j < TOK.turnos; j++) {
        in2 += TOK.base + TOK.system + ctx2 + TOK.tools * TOK.toolres;
        ctx2 += TOK.tools * TOK.toolres;
        if ((j + 1) % 3 === 0) { ctx2 = TOK.base + 400; }
      }
      res.inTok = Math.min(res.inTok, in2);
    }
    if (key === 'small' || key === 'all') {
      /* el 70 % de los turnos se resuelven con el modelo pequeño */
      res.inRate = TOK.inSmall; res.outRate = TOK.outSmall;
      res.mixed = true;
    }
    if (key === 'short' || key === 'all') {
      res.outTok = Math.round(res.outTok * 0.5);
    }
    return res;
  }

  function tokCost(r) {
    if (r.mixed) {
      return (r.inTok * 0.7 / 1e6) * r.inRate + (r.outTok * 0.7 / 1e6) * r.outRate +
             (r.inTok * 0.3 / 1e6) * TOK.inMid  + (r.outTok * 0.3 / 1e6) * TOK.outMid;
    }
    return (r.inTok / 1e6) * r.inRate + (r.outTok / 1e6) * r.outRate;
  }

  function tokUpdate() {
    var sel = $('ai-tok-estrategia');
    if (!sel) { return; }
    var b = tokBaseline();
    var key = sel.value;
    var r = tokApply(key, b);
    var costBase = (b.inTok / 1e6) * TOK.inMid + (b.outTok / 1e6) * TOK.outMid;
    var cost = tokCost(r);
    var save = costBase > 0 ? Math.round((1 - cost / costBase) * 100) : 0;
    var set = function (id, val, cls) {
      var el = $(id);
      if (!el) { return; }
      el.textContent = val;
      el.parentNode.className = 'out-cell' + (cls ? ' ' + cls : '');
    };
    set('ai-tok-v-in', fmt(r.inTok), '');
    set('ai-tok-v-out', fmt(r.outTok), '');
    set('ai-tok-v-cost', eur(cost), save > 40 ? 'ok' : save > 15 ? 'warn' : '');
    set('ai-tok-v-save', save > 0 ? (save + ' % menos') : '0 %', save > 40 ? 'ok' : save > 15 ? 'warn' : 'bad');
    var host = $('ai-tok-bars');
    if (host) {
      var maxIn = b.inTok || 1;
      var rows = TOK_STRATS.map(function (s) {
        var rr = tokApply(s.key, b);
        var cc = tokCost(rr);
        var w = Math.max(2, Math.round((cc / costBase) * 100));
        return '<div class="ai-bar-row"><span class="ai-bar-lab">' + s.label + '</span>' +
               '<span class="ai-bar-track"><span class="ai-bar-fill' + (s.key === key ? ' is-sel' : '') + '" style="width:' + w + '%"></span></span>' +
               '<span class="ai-bar-val">' + eur(cc) + '</span></div>';
      });
      host.innerHTML = rows.join('');
    }
  }

  /* ---- 14.3 Arranque ---- */
  var rtInit = function () {
    var ids = ['ai-rt-turnos', 'ai-rt-tools', 'ai-rt-base', 'ai-rt-toolres', 'ai-rt-out', 'ai-rt-model'];
    for (var i = 0; i < ids.length; i++) {
      var el = $(ids[i]);
      if (el) { el.addEventListener('input', rtUpdate); }
    }
    rtUpdate();
  };
  var tokInit = function () {
    var el = $('ai-tok-estrategia');
    if (el) { el.addEventListener('change', tokUpdate); }
    tokUpdate();
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { rtInit(); tokInit(); });
  } else {
    rtInit(); tokInit();
  }

})();
