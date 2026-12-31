// Falling snow: a small 2D canvas on top of the page. Each flake drifts down and sways a little.
(function () {
  var canvas = document.getElementById("snow");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var phone = window.matchMedia && (matchMedia("(pointer: coarse)").matches || window.innerWidth < 700);
  var dpr = Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2);
  var W = 0, H = 0, flakes = [];

  function size() {
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var count = Math.round(W * H / (phone ? 7500 : 11000));   // about 45 on a phone, 85 on a laptop
    if (calm) count = Math.round(count / 3);
    while (flakes.length < count) flakes.push(make(true));
    flakes.length = count;
  }
  function make(anywhere) {
    var near = Math.random() < 0.25;                          // some flakes are bigger, closer and faster
    return {
      x: Math.random() * W, y: anywhere ? Math.random() * H : -10,
      r: near ? 2.4 + Math.random() * 1.8 : 0.8 + Math.random() * 1.6,
      v: near ? 38 + Math.random() * 30 : 16 + Math.random() * 24,   // fall speed, pixels per second
      sway: 8 + Math.random() * 22, ph: Math.random() * 6.28, sp: 0.4 + Math.random() * 0.9,
      a: near ? 0.9 : 0.55 + Math.random() * 0.3
    };
  }
  var last = 0;
  function frame(t) {
    var dt = Math.min((t - last) / 1000 || 0, 0.05); last = t;
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.y += f.v * dt; f.ph += f.sp * dt;
      var x = f.x + Math.sin(f.ph) * f.sway;
      if (f.y > H + 10) { flakes[i] = make(false); continue; }
      ctx.globalAlpha = f.a;
      ctx.beginPath(); ctx.arc(x, f.y, f.r, 0, 6.2832);
      ctx.fillStyle = f.r > 2.4 ? "#ffffff" : "#eaf1ff"; ctx.fill();
    }
    requestAnimationFrame(frame);
  }
  size();
  window.addEventListener("resize", size);
  requestAnimationFrame(frame);
})();
