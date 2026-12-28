/* ============================================================
   WIKI ARQUITECTURA DE MICROSERVICIOS
   Motor 3D (CSS 3D puro) + laboratorio de fallos + tarjetas que
   giran + retos. Sin dependencias: solo transform y perspective.
   ============================================================ */
(function () {
  'use strict';

  var qs = function (s, r) { return (r || document).querySelector(s); };
  var qsa = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  /* ==========================================================
     1. MOTOR DE ESCENA ISOMÉTRICA
     Las cajas se construyen a partir de data-* del HTML:
       data-id data-kind data-x data-y data-z data-w data-h data-d data-label
     Los enlaces: data-a data-b data-id (+ data-async)
     ========================================================== */
  function Iso(root) {
    this.root = root;
    this.viewport = qs('.iso-viewport', root);
    this.world = qs('.iso-world', root);
    this.tilt = parseFloat(root.getAttribute('data-tilt') || '55');
    this.spin = parseFloat(root.getAttribute('data-spin') || '35');
    this.spin0 = this.spin;
    this.tilt0 = this.tilt;
    this.scale = 1;
    this.auto = false;
    this.userMoved = false;
    this.offsetX = 0;
    this.offsetY = 0;
    this.nodes = {};
    this.links = {};
    this.packets = [];
    this.build();
    this.bind();
    this.layout();
    this.render();
  }

  Iso.prototype.face = function (n, name, w, h, tf) {
    var f = document.createElement('div');
    f.className = 'iso-face ' + name;
    f.style.width = w + 'px';
    f.style.height = h + 'px';
    f.style.transform = tf;
    n.el.appendChild(f);
    return f;
  };

  Iso.prototype.place = function (n) {
    n.el.style.transform =
      'translate3d(' + n.x + 'px,' + (-(n.y + n.h / 2)) + 'px,' + n.z + 'px)';
  };

  Iso.prototype.build = function () {
    var self = this;

    if (!qs('.iso-ground', this.world)) {
      var g = document.createElement('div');
      g.className = 'iso-ground';
      this.world.appendChild(g);
    }

    qsa('.iso-node', this.world).forEach(function (el) {
      var n = {
        id: el.getAttribute('data-id'),
        el: el,
        kind: el.getAttribute('data-kind') || 'service',
        x: parseFloat(el.getAttribute('data-x') || '0'),
        y: parseFloat(el.getAttribute('data-y') || '0'),
        z: parseFloat(el.getAttribute('data-z') || '0'),
        w: parseFloat(el.getAttribute('data-w') || '120'),
        h: parseFloat(el.getAttribute('data-h') || '56'),
        d: parseFloat(el.getAttribute('data-d') || '90'),
        tagx: parseFloat(el.getAttribute('data-tagx') || '0'),
        label: el.getAttribute('data-label') || '',
        state: 'ok',
        faces: {}
      };
      n.faces.top = self.face(n, 'top', n.w, n.d,
        'translate(-50%,-50%) rotateX(90deg) translateZ(' + (n.h / 2) + 'px)');
      n.faces.front = self.face(n, 'front', n.w, n.h,
        'translate(-50%,-50%) translateZ(' + (n.d / 2) + 'px)');
      n.faces.right = self.face(n, 'right', n.d, n.h,
        'translate(-50%,-50%) rotateY(90deg) translateZ(' + (n.w / 2) + 'px)');
      n.faces.back = self.face(n, 'back', n.w, n.h,
        'translate(-50%,-50%) rotateY(180deg) translateZ(' + (n.d / 2) + 'px)');
      n.faces.left = self.face(n, 'left', n.d, n.h,
        'translate(-50%,-50%) rotateY(-90deg) translateZ(' + (n.w / 2) + 'px)');

      var tag = document.createElement('div');
      tag.className = 'iso-tag';
      tag.setAttribute('data-nogloss', '1');
      var nm = document.createElement('span');
      nm.className = 'nm';
      nm.textContent = n.label;
      var st = document.createElement('span');
      st.className = 'st';
      tag.appendChild(nm);
      tag.appendChild(st);
      el.appendChild(tag);
      n.tag = tag;
      n.tagSt = st;

      self.nodes[n.id] = n;
      self.place(n);
    });

    qsa('.iso-link', this.world).forEach(function (el) {
      var a = self.nodes[el.getAttribute('data-a')];
      var b = self.nodes[el.getAttribute('data-b')];
      if (!a || !b) { return; }
      var y = parseFloat(el.getAttribute('data-y') || '3');
      var dx = b.x - a.x, dz = b.z - a.z;
      var len = Math.sqrt(dx * dx + dz * dz);
      var ang = Math.atan2(-dz, dx) * 180 / Math.PI;
      var isAsync = el.getAttribute('data-async') === '1';
      el.style.width = len + 'px';
      el.style.transform = 'translate(-50%,-50%) translate3d(' + ((a.x + b.x) / 2) +
        'px,' + (-y) + 'px,' + ((a.z + b.z) / 2) + 'px) rotateY(' + ang + 'deg) rotateX(90deg)';
      var id = el.getAttribute('data-id') || (a.id + '-' + b.id);
      self.links[id] = { id: id, el: el, a: a, b: b, len: len, y: y, async: isAsync, state: 'ok' };
    });
  };

  /* Encuadre empírico: se renderiza la escena, se mide el rectángulo real
     de lo dibujado (caras, etiquetas, enlaces) y se ajusta escala y
     desplazamiento hasta que todo cabe con margen. Es más fiable que
     predecir la proyección, porque la perspectiva del navegador interactúa
     con el orden de las transformaciones. */
  Iso.prototype.measure = function () {
    var vp = this.viewport.getBoundingClientRect();
    var els = this.world.querySelectorAll('.iso-face, .iso-tag, .iso-link');
    var minL = 1e9, minT = 1e9, maxR = -1e9, maxB = -1e9;
    for (var i = 0; i < els.length; i++) {
      var r = els[i].getBoundingClientRect();
      if (!r.width && !r.height) { continue; }
      if (r.left < minL) { minL = r.left; }
      if (r.top < minT) { minT = r.top; }
      if (r.right > maxR) { maxR = r.right; }
      if (r.bottom > maxB) { maxB = r.bottom; }
    }
    if (minL > maxR) { return null; }
    return {
      w: maxR - minL, h: maxB - minT,
      cx: (minL + maxR) / 2, cy: (minT + maxB) / 2,
      vx: vp.left, vy: vp.top, vw: vp.width, vh: vp.height
    };
  };

  /* En pantallas estrechas la escena se encoge con una escala fija: el ajuste
     por medición no converge en móvil (la perspectiva hace que los
     rectángulos medidos no escalen de forma lineal). La orientación se
     mantiene: girada en vertical, las etiquetas quedan tapadas por las cajas
     de delante. */
  Iso.prototype.layoutNarrow = function () {
    var vw = this.viewport.clientWidth || 360;
    var vh = this.viewport.clientHeight || 520;
    var i, r, minL, minT, maxR, maxB, spread;
    this.scale = clamp(Math.min(vw / 780, vh / 620), 0.36, 1.0);
    for (i = 0; i < 3; i++) {
      this.render();
      var vp = this.viewport.getBoundingClientRect();
      var els = this.world.querySelectorAll('.iso-node');
      minL = 1e9; minT = 1e9; maxR = -1e9; maxB = -1e9;
      for (var j = 0; j < els.length; j++) {
        r = els[j].getBoundingClientRect();
        if (r.left < minL) { minL = r.left; }
        if (r.right > maxR) { maxR = r.right; }
        if (r.top < minT) { minT = r.top; }
        if (r.bottom > maxB) { maxB = r.bottom; }
      }
      if (minL > maxR) { break; }
      /* +100: las etiquetas sobresalen de las cajas por ambos lados */
      spread = (maxR - minL) + 100;
      if (spread > (vw - 16)) {
        this.scale = clamp(this.scale * (vw - 16) / spread, 0.35, 1.0);
        continue;   /* la escala cambió: vuelve a medir */
      }
      this.offsetX += (vp.left + vp.width / 2) - (minL + maxR) / 2;
      this.offsetY += (vp.top + vp.height / 2) - (minT + maxB) / 2;
      this.world.style.marginLeft = this.offsetX + 'px';
      this.world.style.marginTop = this.offsetY + 'px';
    }
    /* sesgo a la derecha: la etiqueta más ancha ("API Gateway") queda en el
       extremo izquierdo y se recorta */
    this.offsetX += 16;
    this.world.style.marginLeft = this.offsetX + 'px';
    this.render();
  };

  Iso.prototype.layout = function () {
    var i, m, nk, ratio;
    if (this.viewport.clientWidth < 560) { this.layoutNarrow(); return; }
    for (i = 0; i < 10; i++) {
      this.render();
      m = this.measure();
      if (!m) { break; }
      ratio = Math.min((m.vw - 24) / m.w, (m.vh - 24) / m.h);
      /* actualización amortiguada: el factor directo oscila cuando las
         etiquetas se contraescalan (la escala y el tamaño del texto se
         realimentan) */
      nk = clamp(this.scale * (1 + 0.55 * (ratio - 1)), 0.28, 1.15);
      this.offsetX += (m.vx + m.vw / 2) - m.cx;
      this.offsetY += (m.vy + m.vh / 2) - m.cy;
      this.world.style.marginLeft = this.offsetX + 'px';
      this.world.style.marginTop = this.offsetY + 'px';
      this.scale = nk;
    }
    this.render();
  };

  Iso.prototype.render = function () {
    var t = this.tilt, s = this.spin;
    this.world.style.transform = 'rotateX(' + (-t) + 'deg) rotateY(' + s +
      'deg) scale(' + this.scale + ')';
    var inv = 'rotateY(' + (-s) + 'deg) rotateX(' + t + 'deg)';
    /* En móvil la escena se encoge mucho y el texto se volvía ilegible: ahí
       la etiqueta se contra-escala para no bajar de 9 px de alto. En
       escritorio no hace falta y estorba al ajuste por medición. */
    var cs = this.viewport.clientWidth < 560 ? clamp(9 / (11.5 * this.scale), 1, 2.2) : 1;
    for (var id in this.nodes) {
      var n = this.nodes[id];
      n.tag.style.transform = 'translate3d(' + n.tagx + 'px,' + (-(n.h / 2 + 12)) + 'px,0) ' +
        inv + ' scale(' + cs + ') translate(-50%,-100%)';
    }
    for (var i = 0; i < this.packets.length; i++) {
      var p = this.packets[i];
      p.el.style.transform = 'translate3d(' + p.x + 'px,' + (-p.y) + 'px,' + p.z + 'px) ' + inv;
    }
  };

  Iso.prototype.smooth = function (on) {
    this.world.style.transition = on ? 'transform .5s cubic-bezier(.2,.8,.2,1)' : 'none';
  };

  Iso.prototype.bind = function () {
    var self = this, vp = this.viewport;
    var drag = false, sx = 0, sy = 0, st = 0, ss = 0;

    vp.setAttribute('tabindex', '0');
    vp.setAttribute('role', 'img');

    vp.addEventListener('pointerdown', function (ev) {
      drag = true; sx = ev.clientX; sy = ev.clientY;
      st = self.tilt; ss = self.spin;
      self.userMoved = true;
      vp.classList.add('is-drag');
      self.smooth(false);
      try { vp.setPointerCapture(ev.pointerId); } catch (e) { /* sin captura */ }
    });
    vp.addEventListener('pointermove', function (ev) {
      if (!drag) { return; }
      self.spin = ss + (ev.clientX - sx) * 0.4;
      self.tilt = clamp(st + (ev.clientY - sy) * 0.25, 22, 78);
      self.render();
    });
    var end = function () { drag = false; vp.classList.remove('is-drag'); self.smooth(true); };
    vp.addEventListener('pointerup', end);
    vp.addEventListener('pointercancel', end);

    vp.addEventListener('keydown', function (ev) {
      var k = ev.key;
      if (k === 'ArrowLeft') { self.spin -= 15; }
      else if (k === 'ArrowRight') { self.spin += 15; }
      else if (k === 'ArrowUp') { self.tilt = clamp(self.tilt - 6, 22, 78); }
      else if (k === 'ArrowDown') { self.tilt = clamp(self.tilt + 6, 22, 78); }
      else { return; }
      ev.preventDefault();
      ev.stopPropagation();
      self.render();
    });

    qsa('.iso-tools button', this.root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var act = btn.getAttribute('data-iso-act');
        self.smooth(true);
        if (act === 'left') { self.spin -= 45; }
        else if (act === 'right') { self.spin += 45; }
        else if (act === 'reset') { self.spin = self.spin0; self.tilt = self.tilt0; }
        else if (act === 'auto') {
          self.auto = !self.auto;
          btn.classList.toggle('is-on', self.auto);
          if (self.auto) { self.smooth(false); self.tickAuto(); }
        }
        self.userMoved = true;
        self.render();
      });
    });

    window.addEventListener('resize', function () {
      self.layout();
      self.render();
    });
  };

  Iso.prototype.tickAuto = function () {
    var self = this;
    if (!this.auto) { this.smooth(true); return; }
    this.spin += 0.25;
    this.render();
    requestAnimationFrame(function () { self.tickAuto(); });
  };

  /* ==========================================================
     2. LABORATORIO DE FALLOS (sección 8)
     ========================================================== */
  var SCENARIOS = {
    'pagos-caido': {
      label: 'Pagos se cae',
      root: 'pay', mode: 'down', downLabel: '503',
      what: 'El pod de Pagos desaparece: el balanceador se queda sin instancias sanas y la conexión se rechaza al instante. Cada petición de Pedidos que llega a Pagos falla en milisegundos, pero Pedidos no lo sabe: reintenta.',
      error: '<span class="dim">$ curl -sS -o /dev/null -w "%{http_code}" http://pagos/cobrar</span>\n<span class="err">connect ECONNREFUSED 10.0.3.17:8080</span>\n<span class="dim">gateway → </span><span class="err">503 Service Unavailable</span><span class="dim"> · no healthy upstream</span>',
      detect: 'Tasa de 503 del gateway por encima de 0 durante 1 minuto: <code>sum(rate(http_requests_total{status="503"}[1m])) &gt; 0</code> y <code>up{job="pagos"} == 0</code>.',
      pattern: '<a href="#s15">Circuit Breaker</a> + <a href="#s15">Retry con backoff</a>',
      sin: 'Cada petición fallida se reintenta 3 veces y bloquea un hilo de Pedidos. En segundos Pedidos se queda sin hilos, el Gateway empieza a devolver 504 y cae todo el sistema por un servicio que no es crítico.',
      con: 'Tras 4 fallos seguidos el circuit breaker abre: Pedidos deja de llamar a Pagos, responde con el plan alternativo (pago asíncrono) y el Gateway ni se entera. El fallo queda contenido en una caja.'
    },
    'inv-lento': {
      label: 'Inventario se vuelve lento',
      root: 'inv', mode: 'slow', downLabel: 'timeout', slowLabel: 'timeout',
      what: 'Inventario no cae: tarda 3 segundos en responder. Es el peor caso, porque no hay error que detectar. Los hilos de Pedidos se quedan esperando y la cola crece sin que nadie grite.',
      error: '<span class="dim">pedidos → inventario · 3000 ms</span>\n<span class="err">java.net.SocketTimeoutException: Read timed out</span>\n<span class="dim">gateway → </span><span class="err">504 Gateway Timeout</span>',
      detect: 'p95 de la llamada por encima del timeout: <code>histogram_quantile(0.95, rate(http_client_duration_seconds_bucket{target="inventario"}[5m])) &gt; 1.5</code> durante 3 minutos.',
      pattern: '<a href="#s15">Timeout</a> + <a href="#s15">Bulkhead</a>',
      sin: 'Sin timeout, un hilo espera para siempre. Sin bulkhead, todos los hilos de Pedidos se van a Inventario y ninguna otra ruta puede entrar: el servicio entero se cuelga por una dependencia lenta.',
      con: 'El timeout corta la espera a los 800 ms y el bulkhead limita a 10 las llamadas en vuelo a Inventario. Las demás rutas de Pedidos siguen respondiendo mientras Inventario se recupera.'
    },
    'tormenta': {
      label: 'Tormenta de reintentos',
      root: 'pay', mode: 'flaky', downLabel: '500', slowLabel: '500',
      what: 'Pagos devuelve 500 en el 40% de las peticiones (una degradación parcial). Con reintentos inmediatos y sin límite, cada fallo se multiplica por tres: el servicio que estaba degradado recibe tres veces más carga y termina de caer.',
      error: '<span class="dim">pedidos → pagos · reintento 3/3</span>\n<span class="err">500 Internal Server Error · upstream connect error or disconnect/reset before headers</span>\n<span class="dim">peticiones a pagos: 1 → 3 → 9 → 27</span>',
      detect: 'La tasa de peticiones al servicio caído crece mientras su tasa de éxito baja: <code>rate(http_client_requests_total{target="pagos"}[1m])</code> sube y <code>rate(http_client_errors_total{target="pagos"}[1m])</code> también.',
      pattern: '<a href="#s15">Retry con backoff</a> + <a href="#s15">Circuit Breaker</a> + <a href="#s7">idempotencia</a>',
      sin: 'El reintento sin backoff ni jitter convierte una degradación del 40% en una caída total: el servicio recibe cada vez más tráfico justo cuando menos puede atenderlo.',
      con: 'Con backoff exponencial y jitter los reintentos se reparten en el tiempo, y el circuit breaker corta la llamada cuando el servicio no se recupera. El reintento solo se hace si la operación es idempotente.'
    },
    'deadlock': {
      label: 'Deadlock en la base de datos',
      root: 'db', mode: 'deadlock', downLabel: 'deadlock', slowLabel: 'deadlock',
      what: 'Dos transacciones toman las mismas filas en distinto orden. Una de las dos se aborta y hay que reintentarla. El fallo es intermitente y parece aleatorio: por eso es tan difícil de diagnosticar.',
      error: '<span class="dim">pedidos → postgres · transacción abortada</span>\n<span class="err">ERROR: deadlock detected</span>\n<span class="dim">SQLSTATE 40P01 · detail: Process 2841 waits for ShareLock on transaction 991</span>',
      detect: 'Contador de deadlocks por minuto: <code>rate(pg_stat_database_deadlocks[5m]) &gt; 0</code> y latencia p99 de escritura disparada.',
      pattern: 'Orden fijo de bloqueo + <a href="#s15">Retry con backoff</a> + <a href="#s7">idempotencia</a>',
      sin: 'Si el reintento de la transacción no es idempotente, el mismo pedido se cobra dos veces. Si nadie mira el contador de deadlocks, el problema se atribuye a "la base de datos va lenta".',
      con: 'Bloquear siempre en el mismo orden (por id de fila) elimina la mayoría de los deadlocks; el reintento con backoff cubre el resto, y la clave de idempotencia evita el doble cobro.'
    },
    'particion': {
      label: 'Partición de red',
      root: 'inv', mode: 'cut', downLabel: 'sin ruta', slowLabel: 'sin ruta',
      what: 'Se corta el enlace entre Pedidos e Inventario. Los paquetes se pierden a mitad de camino: no hay respuesta ni error. Pedidos no puede distinguir entre "tardará mucho" y "no existe".',
      error: '<span class="dim">pedidos → inventario · sin respuesta</span>\n<span class="err">context deadline exceeded</span>\n<span class="dim">inventario responde a otros clientes con datos de hace 40 s</span>',
      detect: 'Errores de timeout en un solo destino mientras el resto del sistema está sano: <code>rate(http_client_errors_total{target="inventario"}[5m])</code> sube y <code>up{job="inventario"} == 1</code> sigue en 1.',
      pattern: '<a href="#s15">Timeout</a> + <a href="#s15">Circuit Breaker</a> + <a href="#s7">consistencia eventual</a>',
      sin: 'Sin timeout, Pedidos espera para siempre y arrastra a todo el sistema. Si además Inventario sigue aceptando escrituras de otros, aparecen dos versiones de la misma existencia.',
      con: 'El timeout convierte el silencio en un error conocido, el breaker deja de reintentar y la lectura pasa a la caché con una marca de antigüedad. El negocio sigue con datos algo viejos en vez de caerse.'
    },
    'lag': {
      label: 'Broker sin consumidores',
      root: 'not', mode: 'down', downLabel: 'OOMKilled',
      what: 'Notificaciones deja de consumir. El broker empieza a acumular mensajes y el lag crece sin parar, pero Pedidos sigue creando pedidos sin enterarse: esa es la ventaja del asíncrono, y también su riesgo.',
      error: '<span class="dim">$ kubectl get pod notificaciones-7d9f</span>\n<span class="err">STATUS: CrashLoopBackOff · lastState: OOMKilled (exit code 137)</span>\n<span class="dim">kafka_consumergroup_lag{group="notificaciones"} = 48210 y subiendo</span>',
      detect: 'Lag del grupo de consumidores por encima del umbral y con pendiente positiva: <code>kafka_consumergroup_lag{group="notificaciones"} &gt; 10000</code> y <code>deriv(...[10m]) &gt; 0</code>.',
      pattern: '<a href="#s15">PubSub</a> + <a href="#s7">dead letter queue</a> + <a href="#s9">alerta de lag</a>',
      sin: 'Nadie mira el lag porque "no hay errores". Cuando el consumidor vuelve, procesa mensajes de hace horas con datos que ya no son válidos y el usuario recibe un correo que ya no corresponde.',
      con: 'La alerta de lag avisa antes de que el retraso sea visible. El mensaje lleva la fecha del hecho y el consumidor descarta lo que ya no aplica, en vez de enviarlo tarde.'
    },
    'poison': {
      label: 'Poison pill en la cola',
      root: 'not', mode: 'poison', downLabel: 'poison pill',
      what: 'Un mensaje con un formato que el consumidor no entiende entra en la cola. El consumidor lo reintenta, falla otra vez, y así hasta bloquear la partición entera: todos los mensajes válidos que vienen detrás dejan de procesarse.',
      error: '<span class="dim">notificaciones ← broker · offset 918273</span>\n<span class="err">org.apache.kafka.common.errors.SerializationException: Unknown magic byte</span>\n<span class="dim">reintento 3/3 → enviado a la cola de mensajes muertos</span>',
      detect: 'Reintentos del mismo mensaje por encima de 3 y lag que crece en una sola partición: <code>kafka_consumergroup_lag{partition="3"}</code> sube mientras las demás particiones están a cero.',
      pattern: '<a href="#s7">dead letter queue</a> + <a href="#s15">Retry con backoff</a>',
      sin: 'Sin cola de mensajes muertos, un solo mensaje malformado detiene el consumidor para siempre. El equipo ve el lag crecer y no encuentra ningún error reciente en los logs.',
      con: 'Tras 3 reintentos el mensaje va a la cola de mensajes muertos y la partición sigue. El mensaje malo se puede inspeccionar después sin haber parado el negocio.'
    },
    'oom': {
      label: 'Fuga de memoria en Notificaciones',
      root: 'not', mode: 'oom', downLabel: 'OOMKilled',
      what: 'Notificaciones acumula conexiones sin cerrarlas. El consumo de memoria crece hasta el límite del contenedor, el kernel mata el proceso y el orquestador lo reinicia. El ciclo se repite cada pocos minutos: el servicio "funciona" pero nunca está sano.',
      error: '<span class="dim">$ kubectl describe pod notificaciones-7d9f</span>\n<span class="err">Last State: Terminated · Reason: OOMKilled · Exit Code: 137</span>\n<span class="dim">container_memory_working_set_bytes 3,9 GiB / 4 GiB</span>',
      detect: 'Memoria con pendiente positiva y reinicios: <code>deriv(container_memory_working_set_bytes[30m]) &gt; 0</code> y <code>increase(kube_pod_container_status_restarts_total[1h]) &gt; 0</code>.',
      pattern: 'Límite de memoria + <a href="#s9">métricas de saturación</a> + <a href="#s10">despliegue gradual</a>',
      sin: 'Se sube el límite de memoria en cada incidente y el problema reaparece dos semanas después. Sin reinicio controlado, cada arranque pierde los mensajes que estaban en vuelo.',
      con: 'El límite de memoria y la alerta de pendiente detectan la fuga antes del kill. El reinicio controlado y el drenaje de conexiones dejan el servicio listo en segundos.'
    }
  };

  var STATE_LABEL = { ok: 'OK', slow: 'SATURADO', down: 'CAÍDO' };

  function Lab(root) {
    var self = this;
    this.root = root;
    this.iso = new Iso(qs('.iso', root));
    this.nodes = this.iso.nodes;
    this.links = this.iso.links;
    this.packets = this.iso.packets;
    this.stats = {};
    this.scenario = null;
    this.scenarioId = null;
    this.prot = false;
    this.clock = 0;
    this.acc = 0;
    this.last = 0;
    this.frames = 0;
    this.visible = true;

    this.ui = {
      faults: qsa('.lab-faults button', root),
      prot: qs('#lab-prot', root),
      status: qs('#lab-status', root),
      explain: qs('#lab-explain', root)
    };

    this.ui.faults.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-fault');
        self.setScenario(self.scenarioId === id ? null : id);
      });
    });
    if (this.ui.prot) {
      this.ui.prot.addEventListener('change', function () {
        self.prot = !!self.ui.prot.checked;
        self.setScenario(self.scenarioId);
      });
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        self.visible = entries[0].isIntersecting;
      }, { threshold: 0.05 }).observe(root);
    }

    this.setScenario(null);
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
    window.__lab3d = this;   /* gancho de depuración */
  }

  Lab.prototype.reset = function () {
    this.packets.forEach(function (p) {
      if (p.el && p.el.parentNode) { p.el.parentNode.removeChild(p.el); }
    });
    this.packets.length = 0;
    for (var id in this.nodes) {
      var n = this.nodes[id];
      n.state = 'ok';
      n.el.classList.remove('is-slow', 'is-down');
      this.stats[id] = { sent: 0, err: 0, queue: 0, lag: 0, fails: 0, restarts: 0 };
    }
    for (var lid in this.links) {
      var l = this.links[lid];
      l.state = 'ok';
      l.el.className = 'iso-link' + (l.async ? ' is-async' : '');
    }
    this.clock = 0;
    this.iso.render();
  };

  Lab.prototype.setScenario = function (id) {
    this.scenarioId = id;
    this.scenario = id ? SCENARIOS[id] : null;
    this.reset();
    if (this.scenario) {
      var rn = this.nodes[this.scenario.root];
      if (rn) {
        if (this.scenario.mode === 'down') { this.setState(rn, 'down'); }
        else if (this.scenario.mode !== 'poison' && this.scenario.mode !== 'oom') { this.setState(rn, 'slow'); }
      }
    }
    this.ui.faults.forEach(function (b) {
      b.classList.toggle('is-on', b.getAttribute('data-fault') === id);
    });
    this.renderExplain();
    this.refreshTags();
    this.renderStatus();
  };

  Lab.prototype.setState = function (node, state) {
    node.state = state;
    node.el.classList.toggle('is-slow', state === 'slow');
    node.el.classList.toggle('is-down', state === 'down');
  };

  Lab.prototype.spawn = function (linkId, kind, opts) {
    var l = this.links[linkId];
    opts = opts || {};
    if (!l || l.state === 'open' || this.packets.length >= 90) { return null; }
    var el = document.createElement('div');
    el.className = 'iso-pkt' + (kind === 'bad' ? ' is-bad' : kind === 'warn' ? ' is-warn' : '');
    this.iso.world.appendChild(el);
    var p = {
      el: el, link: l, t: opts.t || 0, speed: opts.speed || 0.085,
      kind: kind || 'ok', y: 14, x: l.a.x, z: l.a.z,
      drop: !!opts.drop, poison: !!opts.poison, retries: 0
    };
    this.packets.push(p);
    return p;
  };

  Lab.prototype.remove = function (p) {
    var i = this.packets.indexOf(p);
    if (i !== -1) { this.packets.splice(i, 1); }
    if (p.el && p.el.parentNode) { p.el.parentNode.removeChild(p.el); }
  };

  Lab.prototype.fail = function (p, l, node) {
    var caller = l.a, cs = this.stats[caller.id];
    this.stats[node.id].err++;
    this.remove(p);
    if (l.async) { this.stats[caller.id].lag++; return; }
    if (this.prot) {
      cs.fails++;
      if (cs.fails >= 4 && l.state !== 'open') {
        l.state = 'open';
        l.el.className = 'iso-link is-open';
        this.spawn('ord-mq', 'ok', { speed: 0.07 });
      }
      return;
    }
    cs.queue += (p.kind === 'bad') ? 1 : 2;
    if (p.kind !== 'bad') {
      for (var i = 0; i < 3; i++) { this.spawn(l.id, 'bad', { speed: 0.06 }); }
    }
    if (cs.queue >= 24) { this.setState(caller, 'down'); }
    else if (cs.queue >= 12) { this.setState(caller, 'slow'); }
  };

  Lab.prototype.arrive = function (p) {
    var l = p.link, node = l.b, sc = this.scenario, st = this.stats[node.id];
    st.sent++;

    if (p.poison) {
      st.err++;
      if (p.retries < 3) {
        p.retries++;
        p.t = 0; p.kind = 'bad'; p.speed = 0.05;
        p.el.className = 'iso-pkt is-bad';
        return;
      }
      /* a la cola de mensajes muertos: los mensajes de detrás se acumulan */
      this.stats[l.a.id].lag += 3;
      this.stats[l.a.id].poison = 1;   /* la partición queda atascada */
      this.remove(p);
      return;
    }

    if (node.state === 'down') { this.fail(p, l, node); return; }

    if (sc && sc.root === node.id) {
      if (sc.mode === 'slow' && p.kind !== 'bad' && Math.random() < 0.55) {
        this.fail(p, l, node); return;
      }
      if ((sc.mode === 'flaky' || sc.mode === 'deadlock') && p.kind !== 'bad' && Math.random() < 0.45) {
        this.fail(p, l, node); return;
      }
    }

    this.forward(node);
    this.remove(p);
  };

  Lab.prototype.forward = function (node) {
    for (var id in this.links) {
      var l = this.links[id];
      if (l.a !== node || l.state === 'open') { continue; }
      this.spawn(id, 'ok');
    }
  };

  Lab.prototype.step = function () {
    var sc = this.scenario;
    this.clock++;
    if (!sc) { this.spawn('gw-ord', 'ok'); return; }

    if (sc.mode === 'oom') {
      /* ciclo de ~6 s: el proceso se kill-ea y el orquestador lo reinicia */
      var n = this.nodes[sc.root];
      var down = (this.clock % 24) >= 10;
      if (down && n.state !== 'down') { this.stats[sc.root].restarts++; }
      this.setState(n, down ? 'down' : 'ok');
    }
    if (sc.mode === 'cut') {
      var l = this.links['ord-inv'];
      if (l && l.state === 'ok') { l.state = 'cut'; l.el.className = 'iso-link is-cut'; }
    }
    if (sc.mode === 'poison' && this.clock % 9 === 1) {
      this.spawn('mq-not', 'ok', { poison: true, speed: 0.05 });
    }

    this.spawn('gw-ord', 'ok');

    for (var id in this.stats) {
      var s = this.stats[id];
      if (id !== 'mq' && s.queue > 0 && this.clock % 5 === 0) { s.queue = Math.max(0, s.queue - 1); }
      if (id === 'mq' && s.lag > 0 && !s.poison && this.nodes.not.state === 'ok' && this.clock % 2 === 0) {
        s.lag = Math.max(0, s.lag - 2);
      }
    }
  };

  Lab.prototype.loop = function (now) {
    requestAnimationFrame(this.loop);
    if (!this.visible) { return; }
    if (document.body.classList.contains('anim-paused')) { return; }
    var dt = Math.min(60, now - (this.last || now));
    this.last = now;

    for (var i = this.packets.length - 1; i >= 0; i--) {
      var p = this.packets[i], l = p.link;
      var slow = (l.state === 'slow' || l.b.state === 'slow');
      p.t += p.speed * (slow ? 0.35 : 1) * dt / 16;
      if (p.drop && p.t >= 0.16) { this.remove(p); continue; }
      if (l.state === 'cut' && p.t >= 0.5) { this.fail(p, l, l.b); continue; }
      if (p.t >= 1) { this.arrive(p); continue; }
      p.x = l.a.x + (l.b.x - l.a.x) * p.t;
      p.z = l.a.z + (l.b.z - l.a.z) * p.t;
    }

    this.acc += dt;
    if (this.acc >= 240) { this.acc = 0; this.step(); }
    this.iso.render();

    if (++this.frames % 20 === 0) { this.refreshTags(); this.renderStatus(); }
  };

  Lab.prototype.refreshTags = function () {
    var sc = this.scenario;
    for (var id in this.nodes) {
      var n = this.nodes[id], s = this.stats[id];
      var txt = STATE_LABEL[n.state];
      var cls = n.state;
      if (n.state === 'down' && sc && sc.root === id) { txt = sc.downLabel || 'CAÍDO'; }
      else if (n.state === 'slow' && sc && sc.root === id) { txt = sc.slowLabel || 'SATURADO'; }
      if (id === 'mq' && s.lag > 0) { txt = 'lag ' + s.lag; cls = 'slow'; }
      else if (s.queue > 0) { txt = txt + ' · cola ' + s.queue; }
      else if (n.state === 'ok' && s.err > 0) {
        /* el nodo responde, pero está fallando: hay que verlo */
        txt = s.err + (s.err === 1 ? ' error' : ' errores');
        cls = 'slow';
      }
      n.tagSt.textContent = txt;
      n.tag.classList.toggle('is-slow', cls === 'slow');
      n.tag.classList.toggle('is-down', cls === 'down');
    }
  };

  Lab.prototype.renderStatus = function () {
    if (!this.ui.status) { return; }
    var html = '';
    for (var id in this.nodes) {
      var n = this.nodes[id], s = this.stats[id];
      var err = s.sent ? Math.round(100 * s.err / s.sent) : 0;
      var p95 = n.state === 'down' ? '—' : (n.state === 'slow' ? '2,4 s' : '120 ms');
      var extra = (id === 'mq') ? ('lag ' + s.lag) : ('cola ' + s.queue);
      if (s.restarts > 0) { extra += ' · reinicios ' + s.restarts; }
      html += '<div class="lab-cell' + (n.state === 'down' ? ' is-down' : n.state === 'slow' ? ' is-slow' : '') + '">' +
        '<div class="n">' + n.label + '</div>' +
        '<div class="v">' + STATE_LABEL[n.state] + ' · p95 ' + p95 +
        '<br>errores ' + err + '% · ' + extra + '</div></div>';
    }
    this.ui.status.innerHTML = html;
  };

  Lab.prototype.renderExplain = function () {
    if (!this.ui.explain) { return; }
    var sc = this.scenario;
    if (!sc) {
      this.ui.explain.innerHTML =
        '<h5>Sin fallo inyectado</h5>' +
        '<p>El sistema está sano: el Gateway reparte tráfico, Pedidos llama a Pagos, Inventario y su base de datos, ' +
        'y publica un evento en el broker que Notificaciones consume. Pulsa un fallo para ver cómo se propaga.</p>' +
        '<p><strong>Prueba las dos columnas:</strong> activa y desactiva la casilla de protecciones con el mismo fallo ' +
        'y compara cuánto del sistema se cae en cada caso.</p>';
      return;
    }
    this.ui.explain.innerHTML =
      '<h5>Qué está pasando</h5><p>' + sc.what + '</p>' +
      '<h5>Lo que ves en producción</h5><pre class="term"><code>' + sc.error + '</code></pre>' +
      '<h5>Cómo se detecta</h5><p>' + sc.detect + '</p>' +
      '<h5>Patrón que lo arregla</h5><p>' + sc.pattern + '</p>' +
      '<h5>El mismo fallo, con y sin protecciones</h5>' +
      '<div class="lab-outcome">' +
      '<div class="bad"><strong>Sin protecciones</strong>' + sc.sin + '</div>' +
      '<div class="good"><strong>Con timeout + circuit breaker + bulkhead</strong>' + sc.con + '</div>' +
      '</div>';
  };

  /* ==========================================================
     3. ANATOMÍA EXPLOSIONADA (sección 2)
     ========================================================== */
  function initAnat3d() {
    var root = qs('#anat3d');
    if (!root) { return; }
    var iso = new Iso(qs('.iso', root));
    var sel = document.getElementById('anat-select');
    var range = qs('#anat3d-sep', root);
    var order = ['adapter', 'app', 'domain', 'infra', 'db', 'obs'];
    var gap = parseFloat(root.getAttribute('data-gap') || '34');

    function apply(v) {
      order.forEach(function (id, i) {
        var n = iso.nodes[id];
        if (!n) { return; }
        n.y = i * gap * v;
        iso.place(n);
      });
      iso.layout();
      iso.render();
    }

    function select(id) {
      order.forEach(function (k) {
        if (iso.nodes[k]) { iso.nodes[k].el.classList.toggle('is-dim', k !== id); }
      });
      if (sel && sel.value !== id) {
        sel.value = id;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }

    order.forEach(function (id) {
      var n = iso.nodes[id];
      if (!n) { return; }
      n.el.style.cursor = 'pointer';
      n.el.addEventListener('click', function () { select(id); });
      n.tag.style.pointerEvents = 'auto';
      n.tag.style.cursor = 'pointer';
      n.tag.addEventListener('click', function () { select(id); });
    });

    if (range) {
      range.addEventListener('input', function () { apply(parseFloat(range.value)); });
    }
    qsa('[data-anat-act]', root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var v = btn.getAttribute('data-anat-act') === 'open' ? 1 : 0;
        if (range) { range.value = v; }
        apply(v);
      });
    });

    apply(1);
  }

  /* ==========================================================
     4. TORRE DE LA SAGA (sección 5)
     ========================================================== */
  function initSaga3d() {
    var root = qs('#saga3d');
    if (!root) { return; }
    var iso = new Iso(qs('.iso', root));
    var readout = qs('#saga3d-readout', root);
    var order = ['s1', 's2', 's3', 's4'];
    var labels = { s1: '1 · Pedido', s2: '2 · Pago', s3: '3 · Inventario', s4: '4 · Envío' };
    var timers = [];

    function setTag(id, text, cls) {
      var n = iso.nodes[id];
      if (!n) { return; }
      n.tagSt.textContent = text;
      n.tag.classList.toggle('is-slow', cls === 'warn');
      n.tag.classList.toggle('is-down', cls === 'bad');
      n.el.classList.toggle('is-slow', cls === 'warn');
      n.el.classList.toggle('is-down', cls === 'bad');
    }

    function clear() {
      timers.forEach(function (t) { clearTimeout(t); });
      timers = [];
      order.forEach(function (id) { setTag(id, 'OK', ''); });
    }

    function ok() {
      clear();
      if (readout) {
        readout.innerHTML = '<strong>Camino feliz.</strong> Los cuatro pasos se ejecutan en orden y cada uno ' +
          'confirma su parte. Como no hay transacción distribuida, cada paso es una transacción local que ' +
          'confía en el siguiente.';
      }
    }

    function fail() {
      clear();
      setTag('s3', 'FALLA', 'bad');
      if (readout) {
        readout.innerHTML = '<strong>Falla el paso 3.</strong> El paso 4 ya se ejecutó, así que no se puede ' +
          'simplemente "deshacer": hay que compensar en orden inverso. Mira cómo la torre se vacía de arriba ' +
          'hacia abajo.';
      }
      var undo = ['s4', 's2', 's1'];
      undo.forEach(function (id, i) {
        timers.push(setTimeout(function () {
          setTag(id, 'COMPENSADO', 'warn');
          if (i === undo.length - 1 && readout) {
            readout.innerHTML += ' <strong>Estado final:</strong> el pedido quedó anulado, el pago devuelto y ' +
              'el inventario liberado. La compensación no es un rollback: es una operación de negocio nueva.';
          }
        }, 900 * (i + 1)));
      });
    }

    qsa('[data-saga-act]', root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var act = btn.getAttribute('data-saga-act');
        qsa('[data-saga-act]', root).forEach(function (b) { b.classList.toggle('is-on', b === btn); });
        if (act === 'fail') { fail(); } else { ok(); }
      });
    });

    ok();
  }

  /* ==========================================================
     5. TARJETAS QUE GIRAN (sección 15)
     ========================================================== */
  function initFlips() {
    var cards = qsa('.flip');
    if (!cards.length) { return; }

    function toggle(card) {
      var on = card.classList.toggle('is-flipped');
      card.setAttribute('aria-pressed', on ? 'true' : 'false');
    }

    cards.forEach(function (card) {
      card.addEventListener('click', function () { toggle(card); });
      card.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          ev.stopPropagation();
          toggle(card);
        }
      });
    });

    var all = document.getElementById('flip-all');
    if (all) {
      all.addEventListener('click', function () {
        var anyOff = cards.some(function (c) { return !c.classList.contains('is-flipped'); });
        cards.forEach(function (c) {
          c.classList.toggle('is-flipped', anyOff);
          c.setAttribute('aria-pressed', anyOff ? 'true' : 'false');
        });
      });
    }
  }

  /* ==========================================================
     6. RETOS (sección 18)
     ========================================================== */
  function initQuiz() {
    var items = qsa('.quiz');
    if (!items.length) { return; }
    var score = document.getElementById('quiz-score');
    var reset = document.getElementById('quiz-reset');
    var right = 0;

    function upd() {
      if (score) { score.textContent = 'Aciertos: ' + right + ' de ' + items.length; }
    }

    items.forEach(function (item) {
      var ok = item.getAttribute('data-ok');
      var ans = qs('.quiz-ans', item);
      var opts = qsa('.quiz-opt', item);
      opts.forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (item.getAttribute('data-done')) { return; }
          item.setAttribute('data-done', '1');
          var good = btn.getAttribute('data-opt') === ok;
          btn.classList.add(good ? 'is-ok' : 'is-bad');
          if (!good) {
            opts.forEach(function (o) {
              if (o.getAttribute('data-opt') === ok) { o.classList.add('is-ok'); }
            });
          }
          if (ans) {
            var v = document.createElement('p');
            v.className = 'quiz-verdict ' + (good ? 'is-ok' : 'is-bad');
            v.innerHTML = good ? '<strong>Correcto.</strong>' : '<strong>No es esa.</strong>';
            ans.hidden = false;
            ans.insertBefore(v, ans.firstChild);
          }
          if (good) { right++; }
          upd();
        });
      });
    });

    if (reset) {
      reset.addEventListener('click', function () {
        right = 0;
        items.forEach(function (item) {
          item.removeAttribute('data-done');
          qsa('.quiz-opt', item).forEach(function (o) { o.classList.remove('is-ok', 'is-bad'); });
          var ans = qs('.quiz-ans', item);
          if (ans) {
            ans.hidden = true;
            var v = qs('.quiz-verdict', ans);
            if (v) { ans.removeChild(v); }
          }
        });
        upd();
      });
    }

    upd();
  }

  /* ==========================================================
     7. ARRANQUE
     ========================================================== */
  function init() {
    var lab = qs('#lab3d');
    if (lab) { new Lab(lab); }
    initAnat3d();
    initSaga3d();
    initFlips();
    initQuiz();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
