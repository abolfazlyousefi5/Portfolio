/* Lightweight connected-particle background for the home hero only. */
(function () {
  "use strict";

  var CONFIG = {
    dotColor: "#FF914D",
    lineColor: "255,255,255",
    maxLineAlpha: 0.17,
    dotMinRadius: 1.5,
    dotMaxRadius: 2.35,
    connectDistance: 118,
    maxDpr: 2,
    mobileBreakpoint: 640,
    maxParticlesDesktop: 78,
    maxParticlesMobile: 32,
    minParticles: 18,
    areaPerParticleDesktop: 14500,
    areaPerParticleMobile: 17000,
    maxSpeed: 12,
    driftAcceleration: 0.42,
    waveDurationMs: 900,
    waveSpeed: 215,
    waveBandWidth: 48,
    waveForce: 31,
    waveLimit: 3,
    pointerFollowRadius: 210,
    pointerFollowForce: 44,
    touchFollowRadius: 165,
    touchFollowForce: 34,
    desktopFps: 50,
    mobileFps: 30
  };

  var root = document.querySelector("section#home.home-redesign") || document.getElementById("home");
  if (!root || root.querySelector("[data-particle-background]")) return;
  if (!window.requestAnimationFrame || !window.cancelAnimationFrame) return;

  var canvas = document.createElement("canvas");
  canvas.setAttribute("data-particle-background", "");
  canvas.setAttribute("aria-hidden", "true");
  canvas.setAttribute("role", "presentation");
  canvas.setAttribute("tabindex", "-1");
  canvas.style.position = "absolute";
  canvas.style.inset = "0";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.display = "block";
  canvas.style.pointerEvents = "none";
  canvas.style.zIndex = "0";

  var context;
  try { context = canvas.getContext("2d", { alpha: true }); } catch (e) { context = null; }
  if (!context) return;

  var oldRootPosition = root.style.position;
  var oldRootIsolation = root.style.isolation;
  if (window.getComputedStyle(root).position === "static") root.style.position = "relative";
  if (window.getComputedStyle(root).isolation !== "isolate") root.style.isolation = "isolate";

  root.insertBefore(canvas, root.firstChild);
  var layeredChildren = [];
  Array.prototype.forEach.call(root.children, function (child) {
    if (child === canvas) return;
    var computed = window.getComputedStyle(child);
    var saved = { node: child, position: child.style.position, zIndex: child.style.zIndex };
    if (computed.position === "static") child.style.position = "relative";
    if (computed.zIndex === "auto") child.style.zIndex = "1";
    layeredChildren.push(saved);
  });

  var media = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var reducedMotion = !!(media && media.matches);
  var isMobile = window.innerWidth <= CONFIG.mobileBreakpoint;
  var isVisible = document.visibilityState !== "hidden";
  var isInViewport = true;
  var particles = [];
  var waves = [];
  var width = 0;
  var height = 0;
  var pixelRatio = 1;
  var frameId = 0;
  var running = false;
  var destroyed = false;
  var lastFrameTime = 0;
  // Active pointer attracts nearby particles; touch is active only while pressed.
  var pointer = { x: 0, y: 0, active: false, touch: false };
  var pathBuckets = [[], [], [], [], [], [], []];
  var frameInterval = 1000 / CONFIG.desktopFps;
  var resizeObserver = null;
  var intersectionObserver = null;

  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function makeParticle() {
    var angle = Math.random() * Math.PI * 2;
    var speed = reducedMotion ? 0 : randomBetween(2.5, 8.5);
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: randomBetween(CONFIG.dotMinRadius, CONFIG.dotMaxRadius),
      phase: Math.random() * Math.PI * 2
    };
  }

  function syncParticleCount() {
    var areaPerParticle = isMobile ? CONFIG.areaPerParticleMobile : CONFIG.areaPerParticleDesktop;
    var cap = isMobile ? CONFIG.maxParticlesMobile : CONFIG.maxParticlesDesktop;
    var target = Math.max(CONFIG.minParticles, Math.min(cap, Math.round(width * height / areaPerParticle)));
    while (particles.length < target) particles.push(makeParticle());
    if (particles.length > target) particles.length = target;
  }

  function resizeCanvas() {
    if (destroyed) return;
    var rect = root.getBoundingClientRect();
    var nextWidth = Math.max(1, rect.width);
    var nextHeight = Math.max(1, rect.height);
    var oldWidth = width;
    var oldHeight = height;
    var nextMobile = nextWidth <= CONFIG.mobileBreakpoint;
    var nextRatio = Math.min(window.devicePixelRatio || 1, CONFIG.maxDpr);

    if (oldWidth && oldHeight) {
      var scaleX = nextWidth / oldWidth;
      var scaleY = nextHeight / oldHeight;
      particles.forEach(function (particle) {
        particle.x *= scaleX;
        particle.y *= scaleY;
      });
    }

    width = nextWidth;
    height = nextHeight;
    isMobile = nextMobile;
    pixelRatio = nextRatio;
    frameInterval = 1000 / (isMobile ? CONFIG.mobileFps : CONFIG.desktopFps);

    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.lineCap = "round";
    syncParticleCount();
    drawFrame(performance.now());
  }

  function addWave(x, y, now) {
    if (reducedMotion || destroyed) return;
    waves.push({ x: x, y: y, start: now });
    if (waves.length > CONFIG.waveLimit) waves.shift();
  }

  function pointFromEvent(event) {
    var rect = root.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function updatePointer(event) {
    if (reducedMotion || !event || typeof event.clientX !== "number") return null;
    var point = pointFromEvent(event);
    if (point.x < 0 || point.y < 0 || point.x > width || point.y > height) return null;
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.active = true;
    pointer.touch = event.pointerType === "touch";
    return point;
  }

  function onPointerMove(event) {
    // Mouse hover follows continuously; touch follows while the finger is down.
    updatePointer(event);
  }

  function onPointerDown(event) {
    var point = updatePointer(event);
    if (!point) return;
    // Keep a single soft ripple for a click/tap; movement itself no longer
    // creates repeated outward waves that can make particles look like they vanish.
    addWave(point.x, point.y, performance.now());
  }

  function onPointerEnd(event) {
    if (event && event.pointerType === "touch") {
      pointer.active = false;
      pointer.touch = false;
    }
  }

  function applyWaveForces(particle, dt, now) {
    var kept = [];
    for (var i = 0; i < waves.length; i++) {
      var wave = waves[i];
      var age = now - wave.start;
      if (age >= CONFIG.waveDurationMs) continue;
      kept.push(wave);
      var seconds = age / 1000;
      var radius = seconds * CONFIG.waveSpeed;
      var dx = particle.x - wave.x;
      var dy = particle.y - wave.y;
      var distance = Math.sqrt(dx * dx + dy * dy);
      if (distance < 0.001) continue;
      var band = 1 - Math.abs(distance - radius) / CONFIG.waveBandWidth;
      if (band <= 0) continue;
      var fade = 1 - age / CONFIG.waveDurationMs;
      var impulse = CONFIG.waveForce * band * band * fade * dt;
      particle.vx += dx / distance * impulse;
      particle.vy += dy / distance * impulse;
    }
    waves = kept;
  }

  function applyPointerForce(particle, dt) {
    if (!pointer.active) return;
    var dx = pointer.x - particle.x;
    var dy = pointer.y - particle.y;
    var distance = Math.sqrt(dx * dx + dy * dy);
    if (distance < 0.001) return;

    var radius = pointer.touch ? CONFIG.touchFollowRadius : CONFIG.pointerFollowRadius;
    if (distance >= radius) return;
    var falloff = 1 - distance / radius;
    var strength = pointer.touch ? CONFIG.touchFollowForce : CONFIG.pointerFollowForce;
    var impulse = strength * falloff * dt;
    particle.vx += dx / distance * impulse;
    particle.vy += dy / distance * impulse;
  }

  function updateParticles(dt, now) {
    var seconds = now / 1000;
    particles.forEach(function (particle) {
      if (reducedMotion) return;
      particle.vx += Math.sin(seconds * 0.42 + particle.phase) * CONFIG.driftAcceleration * dt;
      particle.vy += Math.cos(seconds * 0.38 + particle.phase * 1.31) * CONFIG.driftAcceleration * dt;
      applyWaveForces(particle, dt, now);
      applyPointerForce(particle, dt);

      var speed = Math.sqrt(particle.vx * particle.vx + particle.vy * particle.vy);
      if (speed > CONFIG.maxSpeed) {
        particle.vx = particle.vx / speed * CONFIG.maxSpeed;
        particle.vy = particle.vy / speed * CONFIG.maxSpeed;
      }
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;

      var margin = 4;
      if (particle.x < -margin) particle.x = width + margin;
      else if (particle.x > width + margin) particle.x = -margin;
      if (particle.y < -margin) particle.y = height + margin;
      else if (particle.y > height + margin) particle.y = -margin;
    });
  }

  function drawLinks() {
    var i, j, k;
    for (i = 0; i < pathBuckets.length; i++) pathBuckets[i].length = 0;
    var maxDistance = CONFIG.connectDistance;
    var maxDistanceSq = maxDistance * maxDistance;

    for (i = 0; i < particles.length; i++) {
      var a = particles[i];
      for (j = i + 1; j < particles.length; j++) {
        var b = particles[j];
        var dx = a.x - b.x;
        var dy = a.y - b.y;
        var distanceSq = dx * dx + dy * dy;
        if (distanceSq >= maxDistanceSq) continue;
        var distance = Math.sqrt(distanceSq);
        var strength = 1 - distance / maxDistance;
        var bucket = Math.min(pathBuckets.length - 1, Math.floor(strength * pathBuckets.length));
        var path = pathBuckets[bucket];
        path.push(a.x, a.y, b.x, b.y);
      }
    }

    for (i = 0; i < pathBuckets.length; i++) {
      var segments = pathBuckets[i];
      if (!segments.length) continue;
      context.beginPath();
      for (k = 0; k < segments.length; k += 4) {
        context.moveTo(segments[k], segments[k + 1]);
        context.lineTo(segments[k + 2], segments[k + 3]);
      }
      var alpha = CONFIG.maxLineAlpha * ((i + 1) / pathBuckets.length);
      context.strokeStyle = "rgba(" + CONFIG.lineColor + "," + alpha.toFixed(3) + ")";
      context.lineWidth = 0.65;
      context.stroke();
    }
  }

  function drawWaves(now) {
    for (var i = 0; i < waves.length; i++) {
      var wave = waves[i];
      var age = now - wave.start;
      var fade = Math.max(0, 1 - age / CONFIG.waveDurationMs);
      var radius = age / 1000 * CONFIG.waveSpeed;
      if (fade <= 0 || radius > Math.sqrt(width * width + height * height)) continue;
      context.beginPath();
      context.arc(wave.x, wave.y, radius, 0, Math.PI * 2);
      context.strokeStyle = "rgba(255,145,77," + (0.085 * fade).toFixed(3) + ")";
      context.lineWidth = 1;
      context.stroke();
    }
  }

  function drawParticles() {
    context.fillStyle = CONFIG.dotColor;
    for (var i = 0; i < particles.length; i++) {
      var particle = particles[i];
      context.globalAlpha = 0.76;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawFrame(now) {
    if (!context || !width || !height) return;
    context.clearRect(0, 0, width, height);
    drawLinks();
    if (!reducedMotion) drawWaves(now);
    drawParticles();
  }

  function frame(now) {
    if (!running || destroyed) return;
    if (!lastFrameTime) lastFrameTime = now;
    if (now - lastFrameTime >= frameInterval) {
      var dt = Math.min((now - lastFrameTime) / 1000, 0.04);
      lastFrameTime = now;
      updateParticles(dt, now);
      drawFrame(now);
    }
    frameId = window.requestAnimationFrame(frame);
  }

  function shouldRun() {
    return !destroyed && !reducedMotion && isVisible && isInViewport;
  }

  function start() {
    if (running || !shouldRun()) return;
    running = true;
    lastFrameTime = 0;
    frameId = window.requestAnimationFrame(frame);
  }

  function stop() {
    if (!running) return;
    running = false;
    if (frameId) window.cancelAnimationFrame(frameId);
    frameId = 0;
  }

  function onVisibilityChange() {
    isVisible = document.visibilityState !== "hidden";
    if (shouldRun()) start();
    else stop();
  }

  function onMotionChange(event) {
    reducedMotion = !!event.matches;
    if (reducedMotion) {
      waves.length = 0;
      particles.forEach(function (particle) { particle.vx = 0; particle.vy = 0; });
      stop();
      drawFrame(performance.now());
    } else {
      particles.forEach(function (particle) {
        var angle = Math.random() * Math.PI * 2;
        var speed = randomBetween(2.5, 8.5);
        particle.vx = Math.cos(angle) * speed;
        particle.vy = Math.sin(angle) * speed;
      });
      start();
    }
  }

  function onIntersection(entries) {
    isInViewport = entries[0].isIntersecting;
    if (shouldRun()) start();
    else stop();
  }

  function teardown() {
    if (destroyed) return;
    destroyed = true;
    stop();
    if (resizeObserver) resizeObserver.disconnect();
    if (intersectionObserver) intersectionObserver.disconnect();
    window.removeEventListener("resize", resizeCanvas);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    root.removeEventListener("pointermove", onPointerMove);
    root.removeEventListener("pointerdown", onPointerDown);
    root.removeEventListener("pointerleave", onPointerLeave);
    window.removeEventListener("pointerup", onPointerEnd);
    window.removeEventListener("pointercancel", onPointerEnd);
    if (media) {
      if (media.removeEventListener) media.removeEventListener("change", onMotionChange);
      else if (media.removeListener) media.removeListener(onMotionChange);
    }
    if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    layeredChildren.forEach(function (saved) {
      saved.node.style.position = saved.position;
      saved.node.style.zIndex = saved.zIndex;
    });
    root.style.position = oldRootPosition;
    root.style.isolation = oldRootIsolation;
    window.removeEventListener("pagehide", teardown);
  }

  function onPointerLeave(event) {
    // Do not cancel a finger drag if it temporarily leaves the hero bounds.
    if (!pointer.touch && (!event || event.pointerType !== "touch")) pointer.active = false;
  }

  root.addEventListener("pointermove", onPointerMove, { passive: true });
  root.addEventListener("pointerdown", onPointerDown, { passive: true });
  root.addEventListener("pointerleave", onPointerLeave, { passive: true });
  window.addEventListener("pointerup", onPointerEnd, { passive: true });
  window.addEventListener("pointercancel", onPointerEnd, { passive: true });
  window.addEventListener("resize", resizeCanvas, { passive: true });
  document.addEventListener("visibilitychange", onVisibilityChange);
  window.addEventListener("pagehide", teardown, { once: true });

  if (media) {
    if (media.addEventListener) media.addEventListener("change", onMotionChange);
    else if (media.addListener) media.addListener(onMotionChange);
  }
  if (window.ResizeObserver) {
    resizeObserver = new window.ResizeObserver(resizeCanvas);
    resizeObserver.observe(root);
  }
  if (window.IntersectionObserver) {
    isInViewport = false;
    intersectionObserver = new window.IntersectionObserver(onIntersection, { threshold: 0.01 });
    intersectionObserver.observe(root);
  }

  resizeCanvas();
  if (reducedMotion) drawFrame(performance.now());
  else start();
})();
