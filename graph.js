function graphValue(real, imaginary) {
  const denominator = real * real + imaginary * imaginary;
  if (denominator === 0) return null;

  const baseReal = denominator + real;
  // The signed zero selects GeoGebra's lower-side value on the logarithm's cut.
  const baseImaginary = -imaginary;
  const magnitude = Math.hypot(baseReal, baseImaginary) / denominator;
  if (magnitude === 0) return null;

  const logMagnitude = Math.log(magnitude);
  const argument = Math.atan2(baseImaginary, baseReal);
  const exponentReal = -Math.PI * (imaginary * logMagnitude + real * argument);
  const exponentImaginary = Math.PI * (real * logMagnitude - imaginary * argument);
  const radius = Math.exp(exponentReal);
  const x = radius * Math.cos(exponentImaginary);
  const y = radius * Math.sin(exponentImaginary);
  return Number.isFinite(x) && Number.isFinite(y) ? [x, y] : null;
}

function graphCurves() {
  const curves = [];
  const samples = 1200;

  for (let direction = 0; direction < 2; direction++) {
    for (let line = -10; line <= 10; line++) {
      let previous = null;
      let curve = [];
      for (let i = 0; i <= samples; i++) {
        const parameter = -10 + 20 * i / samples;
        const point = direction === 0
          ? graphValue(line, parameter)
          : graphValue(parameter, line);
        if (!point || (previous && Math.hypot(point[0] - previous[0], point[1] - previous[1]) >= 1.5)) {
          if (curve.length > 1) curves.push(curve);
          curve = [];
        }
        if (point) curve.push(point);
        previous = point;
      }
      if (curve.length > 1) curves.push(curve);
    }
  }
  return curves;
}

if (typeof document !== "undefined") {
  const canvas = document.querySelector("#complex-graph");
  const context = canvas.getContext("2d");
  const path = new Path2D();
  for (const curve of graphCurves()) {
    path.moveTo(curve[0][0], -curve[0][1]);
    for (const point of curve.slice(1)) path.lineTo(point[0], -point[1]);
  }

  let centerX = -1;
  let centerY = 0;
  let zoom = 1;
  let width = 0;
  let height = 0;
  let scale = 1;
  let pointer = null;

  function draw() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    scale = Math.max(width / 10, height / 8) * zoom;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.translate(width / 2, height / 2);
    context.scale(scale, scale);
    context.translate(-centerX, -centerY);
    context.lineWidth = 0.8 / scale;
    context.strokeStyle = getComputedStyle(canvas).color;
    context.stroke(path);
  }

  function changeZoom(factor, x = width / 2, y = height / 2) {
    const nextZoom = Math.max(0.5, Math.min(8, zoom * factor));
    const nextScale = scale * nextZoom / zoom;
    centerX += (x - width / 2) * (1 / scale - 1 / nextScale);
    centerY += (y - height / 2) * (1 / scale - 1 / nextScale);
    zoom = nextZoom;
    draw();
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
    canvas.focus();
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!pointer || event.pointerId !== pointer.id) return;
    centerX -= (event.clientX - pointer.x) / scale;
    centerY -= (event.clientY - pointer.y) / scale;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    draw();
  });
  canvas.addEventListener("lostpointercapture", () => { pointer = null; });
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    const bounds = canvas.getBoundingClientRect();
    changeZoom(event.deltaY < 0 ? 1.2 : 1 / 1.2, event.clientX - bounds.left, event.clientY - bounds.top);
  }, { passive: false });
  canvas.addEventListener("keydown", (event) => {
    const distance = 40 / scale;
    switch (event.key) {
      case "ArrowLeft": centerX -= distance; break;
      case "ArrowRight": centerX += distance; break;
      case "ArrowUp": centerY -= distance; break;
      case "ArrowDown": centerY += distance; break;
      case "+":
      case "=": changeZoom(1.2); event.preventDefault(); return;
      case "-": changeZoom(1 / 1.2); event.preventDefault(); return;
      default: return;
    }
    event.preventDefault();
    draw();
  });

  document.querySelector("#graph-zoom-in").addEventListener("click", () => changeZoom(1.2));
  document.querySelector("#graph-zoom-out").addEventListener("click", () => changeZoom(1 / 1.2));
  document.querySelector("#graph-reset").addEventListener("click", () => {
    centerX = -1;
    centerY = 0;
    zoom = 1;
    draw();
  });
  new ResizeObserver(draw).observe(canvas);
  draw();
}

if (typeof module !== "undefined") {
  module.exports = { graphValue, graphCurves };
}
