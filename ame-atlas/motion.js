(() => {
  'use strict';

  const assetRoot = new URL('assets/', document.currentScript?.src || document.baseURI);
  const modes = ['dry', 'light', 'medium', 'heavy', 'wind-rain', 'wind-cloud', 'wind-clear',
    'snow-light', 'snow-medium', 'snow-blizzard', 'snow-sleet'];

  const vertexShader = `
    attribute vec2 aPosition;
    attribute vec2 aUV;
    varying vec2 uv;
    void main() {
      uv = aUV;
      gl_Position = vec4(aPosition, 0.0, 1.0);
    }`;

  const fragmentShader = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec2 uv;
    uniform sampler2D art;
    uniform float clock;
    uniform bool hasCharacter;
    uniform float mode;
    uniform vec2 viewportSize;

    float hash(float n) { return fract(sin(mod(n, 247.0) * 12.71) * 4375.73); }

    // Different column offsets keep the streaks from repeating in horizontal rows.
    float rainfall(vec2 pos, float columns, float speed, float length, float tilt) {
      float cells = (pos.x + pos.y * tilt) * columns;
      float id = floor(cells);
      float seed = hash(id + columns);
      float dx = abs(fract(cells) - (0.14 + 0.72 * seed));
      float y = fract(pos.y * 1.5 - clock * speed * (0.75 + seed * 0.45)
                    + hash(id + 17.0));
      float tail = smoothstep(1.0 - length, 1.0, y);
      float width = max(0.007, columns * 0.54 / viewportSize.y);
      return (1.0 - smoothstep(width * 0.24, width * 1.6, dx)) * tail * (0.4 + 0.6 * seed);
    }

    float snowfall(vec2 screen, float density, float speed, float wind, float size, float seed) {
      vec2 field = screen;
      field.x += field.y * wind + clock * speed * wind;
      field.y -= clock * speed;
      field *= density;
      vec2 cell = floor(field);
      float id = mod(cell.x, 247.0) * 17.0 + mod(cell.y, 247.0) * 41.0 + seed;
      float drift = sin(clock * 1.4 + hash(id + 11.0) * 6.28) * 0.12;
      vec2 flake = vec2(0.24 + hash(id) * 0.49 + drift, 0.20 + hash(id + 3.0) * 0.60);
      vec2 delta = fract(field) - flake;
      if (wind > 0.65) delta.x *= 0.62;
      float radius = size * (0.55 + 0.45 * hash(id + 27.0));
      return (1.0 - smoothstep(radius * 0.43, radius, length(delta))) * (0.35 + 0.65 * hash(id + 71.0));
    }

    void main() {
      vec2 p = uv;
      vec2 screen = vec2(gl_FragCoord.x, viewportSize.y - gl_FragCoord.y) / viewportSize.y;
      float rain = 0.0;
      float glass = 0.0;
      float foam = 0.0;
      float snow = 0.0;
      if (mode > 0.5 && mode < 1.5) {
        rain = rainfall(screen, 21.0, 0.49, 0.048, 0.14) * 0.34;
      } else if (mode > 1.5 && mode < 2.5) {
        // The window ends behind the seated figure. Keep the rain outdoors.
        float pane = 1.0 - smoothstep(0.51, 0.60, p.x + max(p.y - 0.28, 0.0) * 0.32);
        pane *= 1.0 - smoothstep(0.88, 0.97, p.y + (p.x - 0.35) * 0.21);
        float lanes = p.x * 76.0;
        float seed = hash(floor(lanes));
        float head = fract(clock * (0.033 + 0.067 * seed) + seed * 2.0) * 1.34 - 0.12;
        float trail = head - p.y;
        float x = fract(lanes) - 0.5 - 0.10 * sin(p.y * 13.0 + seed * 26.0);
        float line = (1.0 - smoothstep(0.004, 0.055, abs(x)))
                   * smoothstep(-0.008, 0.008, trail) * (1.0 - smoothstep(0.03, 0.20, trail));
        float drop = 1.0 - smoothstep(0.5, 1.0, length(vec2(x * 11.0, trail * 100.0)));
        glass = (line * 0.16 + drop * 0.24) * pane * (0.3 + seed * 0.7);
        // Jitter one impact inside each of 8 x 7 cells. The maximum ring fits inside its cell.
        vec2 cells = (uv - vec2(0.06,0.08)) / vec2(0.51,0.73) * vec2(8.0,7.0);
        if (pane>0.0 && cells.x>=0.0 && cells.y>=0.0 && cells.x<8.0 && cells.y<7.0) {
          float id=floor(cells.x)+8.0*floor(cells.y);
          vec2 hit=vec2(0.16,0.22)+vec2(hash(id+8.0),hash(id+42.0))*vec2(0.68,0.56);
          float age=fract(clock*0.85+hash(id+91.0));
          float radius=length((fract(cells)-hit)*vec2(0.159375,0.104286));
          glass+=(1.0-smoothstep(0.0010,0.0025,abs(radius-age*0.018)))*(1.0-age)*pane*0.48;
        }
        p.x += drop * x * 0.012 * pane;
        rain = (rainfall(screen, 56.0, 1.25, 0.14, 0.13) * 0.85
              + rainfall(screen, 31.0, 1.62, 0.08, 0.11) * 0.4) * pane;
      } else if (mode > 2.5 && mode < 4.5) {
        rain = rainfall(screen, 34.0, 1.71, 0.16, 0.31) * 0.78
             + rainfall(screen, 22.0, 2.19, 0.21, 0.33) * 0.62;
        // Refraction crosses the churned flood in the foreground.
        float water = mode > 3.5 ? smoothstep(0.54, 0.95, p.y) : 0.0;
        float swell = sin(p.x * 42.0 + p.y * 9.0 - clock * 2.9);
        p.x += water * swell * 0.0017;
        p.y += water * sin(p.x * 50.0 - p.y * 22.0 - clock * 3.2) * 0.0025;
        float phase = fract(clock / 3.35);
        float spread = clamp((phase - 0.32) * 2.6, 0.0, 1.0);
        vec2 burst = (uv - vec2(0.153, 0.794)) * vec2(2.5, 1.0);
        float radius = length(burst);
        float edge = abs(radius - (0.018 + spread * 0.21));
        float breaks = smoothstep(0.3, 0.9, sin(atan(burst.y, burst.x) * 28.0 + radius * 53.0));
        foam = (1.0 - smoothstep(0.0, 0.009, edge)) * breaks * (1.0 - spread)
             * smoothstep(0.32, 0.345, phase);
      }
      
      // Wind moves the cloud shadows across the sky and drives the sea surface.
      if (mode > 3.5 && mode < 4.5) {
        float sky = 1.0 - smoothstep(0.33, 0.66, p.y);
        float sea = smoothstep(0.52, 0.9, p.y);
        float hero = exp(-9.0 * pow((p.x - 0.72) / 0.2, 2.0));
        p.x += (1.0 - hero) * sky * sin(clock * 0.23 + p.y * 8.0) * 0.003;
        p.y += (1.0 - hero) * sea * sin(p.x * 46.0 - clock * 2.1) * 0.0025;
      }
      vec3 color = texture2D(art, clamp(p, 0.001, 0.999)).rgb;
      if (mode > 3.5 && mode < 4.5) {
        // The advancing army wins ground as the weary hero struggles for breath.
        float exhaustion = 0.12 + 0.09 * (0.5 + 0.5 * sin(clock * 0.36));
        color *= 1.0 - exhaustion;
      }
      if (hasCharacter && mode > 1.5 && mode < 2.5) {
        float blink = max(0.0, 1.0 - abs(mod(clock + 1.7, 5.7) - 2.85) / 0.12);
        // Close the painted eye itself, following its slanted upper eyelid.
        float eyeX = (uv.x - 0.7076) / 0.0076;
        float top = 0.247 - eyeX * 0.008;
        float height = 0.019 * sqrt(max(0.0, 1.0 - eyeX * eyeX));
        float mask = (1.0 - smoothstep(0.90, 1.0, abs(eyeX)))
                   * smoothstep(top - 0.002, top + 0.001, uv.y)
                   * (1.0 - smoothstep(top + height, top + height + 0.002, uv.y));
        float opening = max(0.045, 1.0 - blink);
        float originalY = top + (uv.y - top) / opening;
        vec3 eyelid = texture2D(art, vec2(uv.x, uv.y + 0.026)).rgb;
        vec3 closingEye = originalY < top + height ? texture2D(art, vec2(uv.x, originalY)).rgb : eyelid;
        color = mix(color, closingEye, mask * smoothstep(0.0, 0.18, blink));
      }
      if (mode > 2.5 && mode < 3.5) {
        // A restrained distant sky glow follows the painted lightning, once per cycle.
        float glow = max(0.0, 1.0 - abs(mod(clock, 11.0) - 7.0) / 0.45);
        float sky = (1.0 - smoothstep(0.20, 0.43, uv.y)) * (1.0 - smoothstep(0.25, 0.46, uv.x));
        color += vec3(0.10, 0.09, 0.16) * glow * sky;
      }

      if (mode > 6.5) {
        bool blizzard = mode > 8.5 && mode < 9.5;
        bool sleet = mode > 9.5;
        float wind = blizzard ? 1.24 : sleet ? 0.32 : 0.05;
        float speed = blizzard ? 1.05 : sleet ? 0.34 : 0.15;
        float density = mode < 7.5 ? 5.5 : blizzard ? 23.0 : 11.0;
        snow = snowfall(screen, density, speed, wind, 0.055, 7.0) * 0.65
             + snowfall(screen, density * 0.59, speed * 1.45, wind, 0.043, 128.0) * 0.92;
        if (blizzard) {
          snow += snowfall(screen, 14.0, 1.63, wind, 0.054, 88.0) * 0.86;
          float spindrift = smoothstep(0.65, 1.0, uv.y) * (0.025 + 0.022 * sin(uv.y * 44.0 + uv.x * 7.0 - clock * 1.8));
          color = mix(color, vec3(0.75, 0.83, 0.92), spindrift);
        }
        if (sleet) {
          rain = rainfall(screen, 38.0, 1.55, 0.11, 0.31) * 0.84;
        }
      }

      color = mix(color, vec3(0.78, 0.83, 0.96), min(0.42, rain * 0.50 + glass));
      color = mix(color, vec3(0.85, 0.95, 0.97), foam * 0.5);
      color = mix(color, vec3(0.85, 0.93, 1.0), min(0.89, snow));
      gl_FragColor = vec4(color, 1.0);
    }`;

  function compileProgram(gl) {
    const shaders = [];
    const program = gl.createProgram();
    try {
      for (const [type, source] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, fragmentShader]]) {
        const shader = gl.createShader(type);
        shaders.push(shader);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
      return program;
    } catch (error) {
      gl.deleteProgram(program);
      throw error;
    } finally {
      shaders.forEach(shader => gl.deleteShader(shader));
    }
  }

  // Influence fields follow the silhouettes in each painting, in artwork coordinates.
  const clothContours = {
    light: [[.775,.17],[.813,.205],[.846,.298],[.870,.445],[.845,.421],[.827,.344],[.803,.277]],
    dry: [[.775,.17],[.813,.205],[.846,.298],[.870,.445],[.845,.421],[.827,.344],[.803,.277]],
    heavy: [[.589,.312],[.538,.268],[.490,.195],[.439,.135],[.419,.173],[.397,.204],[.352,.229],[.313,.279],[.349,.263],[.398,.275],[.451,.327],[.516,.357]],
    'wind-cloud': [[.657,.327],[.571,.318],[.480,.301],[.414,.282],[.370,.315],[.290,.360],[.253,.420],[.333,.389],[.387,.420],[.445,.455],[.501,.462],[.556,.422],[.624,.405]],
    'wind-clear': [[.648,.298],[.573,.330],[.518,.313],[.458,.318],[.401,.353],[.370,.407],[.430,.389],[.489,.413],[.433,.466],[.382,.522],[.470,.490],[.415,.571],[.504,.526],[.558,.463],[.604,.391]]
  };
  function fabricMask(mode, x, y) {
    const points=clothContours[mode];
    if (!points) return 0;
    let inside=false, distance=1;
    for (let i=0,j=points.length-1;i<points.length;j=i++) {
      const [ax,ay]=points[j], [bx,by]=points[i];
      if ((ay>y)!==(by>y) && x<(bx-ax)*(y-ay)/(by-ay)+ax) inside=!inside;
      const dx=bx-ax,dy=by-ay;
      const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));
      distance=Math.min(distance,Math.hypot(x-ax-t*dx,y-ay-t*dy));
    }
    return inside ? Math.min(1,distance/.009) : 0;
  }
  function weights(mode, x, y) {
    const ellipse = (cx, cy, rx, ry) => Math.exp(-2 * (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));
    const border = Math.min(1, Math.min(x, y, 1 - x, 1 - y) * 45);
    // Finite, feathered masks keep faces, arms, weapons and architecture anchored.
    const patch = (cx, cy, rx, ry) => {
      const radius = Math.hypot((x - cx) / rx, (y - cy) / ry);
      return Math.max(0, 1 - radius) ** 2;
    };
    if (mode === 'light' || mode === 'dry') {
      return [0, 0, fabricMask(mode,x,y),
        patch(0.805, 0.644, 0.067, 0.163), 0, border];
    }
    if (mode === 'medium' || mode.startsWith('snow-')) return [0, 0, 0, 0, 0, border];
    if (mode === 'wind-cloud' || mode === 'wind-clear') return [0, 0, fabricMask(mode,x,y), 0, 0, border];
    if (mode.startsWith('wind-')) {
      return [
        ellipse(0.71, 0.57, 0.18, 0.52),
        ellipse(0.70, 0.31, 0.09, 0.19),
        ellipse(0.47, 0.48, 0.25, 0.31),
        ellipse(0.86, 0.33, 0.20, 0.35),
        Math.max(0, y - 0.52),
        border
      ];
    }
    if (mode === 'heavy') {
      return [
        patch(0.634, 0.257, 0.041, 0.065) + patch(0.885, 0.051, 0.098, 0.063),
        0,
        fabricMask(mode,x,y),
        0,
        patch(0.157, 0.772, 0.15, 0.20) + patch(0.673, 0.899, 0.11, 0.09),
        border
      ];
    }
    if (mode === 'medium') {
      return [
        ellipse(0.76, 0.26, 0.16, 0.41), // head inclines toward the glass
        ellipse(0.838, 0.65, 0.22, 0.45),
        ellipse(0.576, 0.65, 0.12, 0.39), // forearm under the chin
        ellipse(0.549, 0.39, 0.075, 0.24), // window reflection
        0, border
      ];
    }
    return [
      ellipse(0.753, 0.38, 0.090, 0.51), // head and torso
      ellipse(0.740, 0.83, 0.039, 0.23), // near boot
      ellipse(0.764, 0.81, 0.032, 0.25), // far boot
      ellipse(0.826, 0.53, 0.083, 0.43), // cloak and scarf hems
      ellipse(0.689, 0.53, 0.034, 0.24), // swinging hand
      border
    ];
  }

  function pose(mode, t) {
    if (mode === 'wind-rain') return [Math.sin(t * 1.9), Math.sin(t * 0.7), Math.sin(t * 3.9)];
    if (mode.startsWith('wind-')) return [Math.sin(t * 1.1), Math.sin(t * 0.8), Math.sin(t * 3.3)];
    if (mode === 'heavy') {
      const phase = (t / 3.35) % 1;
      const recoil = Math.exp(-((phase - 0.21) ** 2) / 0.006);
      const strike = Math.exp(-((phase - 0.34) ** 2) / 0.0035);
      return [strike - recoil * 0.58, Math.sin(t * 3.5), Math.sin(t * 1.85)];
    }
    if (mode === 'medium') return [Math.sin(t * 1.37), Math.sin(t * 0.59), Math.sin(t * 1.37 - 0.25)];
    const step = t * (mode === 'dry' ? 2.45 : 3.15);
    return [Math.sin(step), Math.cos(step * 2), Math.sin(step - 0.65)];
  }

  function makeMesh(cols, rows, mode) {
    const uv = [], influence = [], indices = [];
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const x = c / cols, y = r / rows;
        uv.push(x, y);
        influence.push(weights(mode, x, y));
        if (c < cols && r < rows) {
          const a = r * (cols + 1) + c, b = a + cols + 1;
          indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    }
    return {uv: new Float32Array(uv), influence, indices: new Uint16Array(indices), positions: new Float32Array(uv.length)};
  }

  class SceneMotion {
    constructor(canvas, {nature = false, compact = false} = {}) {
      this.canvas = canvas;
      this.nature = nature;
      this.compact = compact;
      this.imageCache = new Map();
      this.clock = 0;
      this.lastFrame = 0;
      this.ticket = 0;
      this.onscreen = true;
      this.paused = false;
      this.mode = '';
      this.redraw = () => this.update();
      this.qualityChange = () => { if (this.image) this.installImage(); };
      window.addEventListener('ame-quality', this.qualityChange);
      window.AmePerformance?.reduced.addEventListener('change', this.redraw);
      this.onLoss = event => { event.preventDefault(); cancelAnimationFrame(this.frame); };
      this.onRestore = () => { this.initGL(); this.installImage(); };
      if (!this.initGL()) this.ctx = canvas.getContext('2d');
      canvas.addEventListener('webglcontextlost', this.onLoss);
      canvas.addEventListener('webglcontextrestored', this.onRestore);
      document.addEventListener('visibilitychange', this.redraw);
      this.resizeWatcher = new ResizeObserver(this.redraw);
      this.resizeWatcher.observe(canvas);
      this.visibilityWatcher = new IntersectionObserver(([entry]) => {
        this.onscreen = entry.isIntersecting;
        this.update();
      });
      this.visibilityWatcher.observe(canvas);
    }

    initGL() {
      const gl = this.canvas.getContext('webgl', {
        alpha: true, premultipliedAlpha: false, antialias: false, depth: false, stencil: false
      });
      if (!gl) return false;
      this.gl = gl;
      this.program = compileProgram(gl);
      gl.useProgram(this.program);
      gl.uniform1i(gl.getUniformLocation(this.program,'hasCharacter'),this.nature?0:1);
      const setup = (key, attribute) => {
        this[key] = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this[key]);
        const loc = gl.getAttribLocation(this.program, attribute);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      };
      setup('uvBuffer', 'aUV');
      setup('positionBuffer', 'aPosition');
      this.indexBuffer = gl.createBuffer();
      this.texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.locations = {};
      for (const name of ['clock', 'mode', 'viewportSize']) this.locations[name] = gl.getUniformLocation(this.program, name);
      return true;
    }

    setScene(mode) {
      if (!modes.includes(mode)) mode = 'dry';
      const file = (this.nature ? 'nature-' : '') + (mode === 'dry' ? 'light' : mode) +
        (this.compact && matchMedia('(max-width:650px)').matches ? '-mobile' : '');
      if (this.requestedMode === file) return;
      this.requestedMode = file;
      const ticket = ++this.ticket;
      if (!this.imageCache.has(file)) {
        const image = new Image();
        const ready = new Promise((resolve, reject) => {
          image.onload = () => resolve(image);
          image.onerror = () => reject(new Error('Sahne görseli yüklenemedi'));
        });
        if(this.imageCache.size>=3)this.imageCache.delete(this.imageCache.keys().next().value);
        this.imageCache.set(file, ready);
        image.src = new URL(this.compact && window.ameSceneFile ? window.ameSceneFile(mode) : file + '.webp', assetRoot).href;
      }
      this.imageCache.get(file).then(image => {
        if (ticket !== this.ticket) return;
        this.mode = mode;
        this.image = image;
        this.clock = 0;
        this.installImage();
      }).catch(() => {
        this.imageCache.delete(file);
        if (ticket === this.ticket) this.requestedMode = null;
      });
    }

    installImage() {
      if (!this.image) return;
      const gl = this.gl;
      this.mesh = (this.nature || this.mode==='medium' || this.mode.startsWith('snow-')) ? makeMesh(1, 1, this.mode) : makeMesh(gl ? (window.AmePerformance?.profile.cols ?? 72) : 40, gl ? (window.AmePerformance?.profile.rows ?? 36) : 20, this.mode);
      if (this.nature) this.mesh.influence = this.mesh.influence.map(weights => [0, 0, 0, 0, 0, weights[5]]);
      if (gl && !gl.isContextLost()) {
        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.image);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.uvBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, this.mesh.uv, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.mesh.indices, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, this.mesh.positions.byteLength, gl.DYNAMIC_DRAW);
      }
      this.update();
    }

    setPaused(paused) { this.paused = Boolean(paused); this.update(); }

    update() {
      cancelAnimationFrame(this.frame);
      this.lastFrame = 0;
      if (!this.image || !this.onscreen || document.hidden || this.gl?.isContextLost()) return;
      const box = this.canvas.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const quality = window.AmePerformance?.profile;
      const pixelRatio = Math.min(window.devicePixelRatio || 1, quality?.ratio ?? 1.4, Math.sqrt((quality?.pixels ?? 1100000) / (box.width * box.height)));
      const width = Math.max(1, Math.round(box.width * pixelRatio));
      const height = Math.max(1, Math.round(box.height * pixelRatio));
      if (this.canvas.width !== width || this.canvas.height !== height) {
        this.canvas.width = width;
        this.canvas.height = height;
      }
      const scale = Math.max(width / this.image.width, height / this.image.height);
      this.scaledWidth = this.image.width * scale;
      this.scaledHeight = this.image.height * scale;
      const focus = ({
        heavy: 0.61, 'snow-light': 0.75, 'snow-medium': 0.84, 'snow-blizzard': 0.79, 'snow-sleet': 0.82
      })[this.mode] ?? 0.76;
      this.offsetX = (width - this.scaledWidth) * focus;
      this.offsetY = this.mode === 'wind-clear' && window.AmeSky
        ? height * AmeSky.coastInset(!this.nature) : (height - this.scaledHeight) * 0.46;
      this.draw();
      if (!this.paused && !window.AmePerformance?.reduced.matches) {
        let slowFrames = 0;
        const tick = now => {
          if (!this.lastFrame) this.lastFrame = now;
          const elapsed = now - this.lastFrame;
          if (elapsed >= Math.max(1000 / (window.AmePerformance?.profile.fps ?? 25), this.gl ? 0 : 50)) {
            slowFrames = elapsed > 85 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
            if (slowFrames >= 18 && window.AmePerformance?.reportSlow()) return;
            this.clock += Math.min(0.10, elapsed / 1000);
            this.lastFrame = now;
            this.draw();
          }
          this.frame = requestAnimationFrame(tick);
        };
        this.frame = requestAnimationFrame(tick);
      }
    }

    draw() {
      const {mesh, mode, clock: t, canvas, gl} = this;
      const [a, b, c] = pose(mode, t);
      const sx = this.scaledWidth, sy = this.scaledHeight;
      for (let i = 0; i < mesh.influence.length; i++) {
        const u = mesh.uv[i * 2], v = mesh.uv[i * 2 + 1];
        const [body, second, third, fourth, fifth, border] = mesh.influence[i];
        let dx, dy;
        if (mode === 'wind-cloud' || mode === 'wind-clear') {
          const free = Math.max(0, Math.min(1, (.65-u)/.30));
          const ripple = Math.sin(u*62+v*12+t*4.8) + .32*Math.sin(u*105-v*18+t*7.1);
          dx = ripple * .003 * third * free;
          dy = ripple * .018 * third * free * free;
        } else if (mode.startsWith('wind-')) {
          const tired = mode === 'wind-rain';
          dx = b * 0.0018 * body + c * 0.020 * third;
          dy = a * (tired ? 0.010 : 0.003) * body + b * 0.004 * second + c * 0.010 * third;
          if (tired) {
            // Head and shoulders sag while mermaid ranks surge forward.
            dy += (0.5 + 0.5 * b) * 0.009 * second;
            dx -= (0.5 + 0.5 * b) * 0.009 * fourth;
          } else if (mode === 'wind-clear') {
            // Distant surfers rise and settle with successive swells.
            dy += Math.sin(t * 1.8 + u * 30) * 0.004 * fourth;
          }
          dx += fifth * Math.sin(u * 21 - t * 2.4) * 0.004;
          dy += fifth * Math.sin(u * 37 - t * 2.2) * 0.006;
        } else if (mode === 'heavy') {
          const free = Math.max(0,Math.min(1,(.59-u)/.28));
          const ripple = Math.sin(u*65+v*15+t*6)+.3*Math.sin(u*110+t*9);
          dx = Math.sin(t*4+v*45)*.003*body + ripple*.003*third*free;
          dy = Math.sin(t*5+u*70)*.004*body + ripple*.014*third*free;
          dx += fifth * Math.sin(u * 19 + v * 4 - t * 2.4) * 0.006;
          dy += fifth * Math.sin(u * 31 + v * 5 - t * 3.1) * 0.015;
        } else if (mode === 'medium') {
          dx = 0;
          dy = 0;
        } else {
          const free = Math.max(0, Math.min(1,(v-.18)/.32));
          const ripple = Math.sin(v*48-u*20-t*2.8)+.25*Math.sin(v*83+t*4);
          dx = ripple * (.004*third*free + .002*fourth);
          dy = ripple * (.0015*third*free + .001*fourth);
        }
        const x = (u + dx * border) * sx + this.offsetX;
        const y = (v + dy * border) * sy + this.offsetY;
        mesh.positions[i * 2] = gl ? x / canvas.width * 2 - 1 : x;
        mesh.positions[i * 2 + 1] = gl ? 1 - y / canvas.height * 2 : y;
      }
      if (!gl) { if (this.ctx) this.draw2D(); return; }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.positions);
      gl.uniform1f(this.locations.clock, t);
      gl.uniform1f(this.locations.mode, modes.indexOf(mode));
      gl.uniform2f(this.locations.viewportSize, canvas.width, canvas.height);
      gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_SHORT, 0);
    }

    draw2D() {
      const {ctx, canvas, mesh, image, mode, clock} = this;
      ctx.drawImage(image, this.offsetX, this.offsetY, this.scaledWidth, this.scaledHeight);
      if (mode.startsWith('snow-')) {
        this.drawWinter2D();
        return;
      }
      // Affine-map small patches of the same rig when a GPU context is unavailable.
      for (let n = 0; !this.nature && mode!=='medium' && n < mesh.indices.length; n += 3) {
        const i = mesh.indices[n] * 2, j = mesh.indices[n + 1] * 2, k = mesh.indices[n + 2] * 2;
        const pos = mesh.positions, tex = mesh.uv;
        const x0 = pos[i], y0 = pos[i + 1], x1 = pos[j], y1 = pos[j + 1], x2 = pos[k], y2 = pos[k + 1];
        if (Math.max(x0, x1, x2) < 0 || Math.min(x0, x1, x2) > canvas.width || Math.max(y0, y1, y2) < 0 || Math.min(y0, y1, y2) > canvas.height) continue;
        const delta = m => Math.abs(pos[m] - (tex[m] * this.scaledWidth + this.offsetX)) + Math.abs(pos[m + 1] - (tex[m + 1] * this.scaledHeight + this.offsetY));
        if (Math.max(delta(i), delta(j), delta(k)) < 0.28) continue;
        const u0 = tex[i] * image.width, v0 = tex[i + 1] * image.height;
        const u1 = tex[j] * image.width - u0, v1 = tex[j + 1] * image.height - v0;
        const u2 = tex[k] * image.width - u0, v2 = tex[k + 1] * image.height - v0;
        const det = u1 * v2 - v1 * u2;
        const a = ((x1 - x0) * v2 - (x2 - x0) * v1) / det;
        const b = ((y1 - y0) * v2 - (y2 - y0) * v1) / det;
        const c = ((x2 - x0) * u1 - (x1 - x0) * u2) / det;
        const d = ((y2 - y0) * u1 - (y1 - y0) * u2) / det;
        ctx.save();
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.closePath(); ctx.clip();
        ctx.setTransform(a, b, c, d, x0 - a * u0 - c * v0, y0 - b * u0 - d * v0);
        const left = Math.max(0, Math.min(tex[i], tex[j], tex[k]) * image.width - 2);
        const top = Math.max(0, Math.min(tex[i + 1], tex[j + 1], tex[k + 1]) * image.height - 2);
        const w = Math.min(image.width - left, image.width / 80 + 4);
        const h = Math.min(image.height - top, image.height / 36 + 4);
        ctx.drawImage(image, left, top, w, h, left, top, w, h);
        ctx.restore();
      }
      if (mode === 'medium' && !this.nature) {
        const blink = Math.max(0, 1 - Math.abs((clock + 1.7) % 5.7 - 2.85) / 0.12);
        const eyeX = this.offsetX + this.scaledWidth * 0.7076;
        const eyeY = this.offsetY + this.scaledHeight * 0.247;
        if (blink > 0) {
          // Compress the original painted iris under its own upper eyelid.
          ctx.save();ctx.globalAlpha = Math.min(1,blink/.18);
          ctx.beginPath();ctx.moveTo(eyeX-this.scaledWidth*.0076,eyeY+this.scaledHeight*.008);
          ctx.lineTo(eyeX+this.scaledWidth*.0076,eyeY-this.scaledHeight*.008);
          ctx.lineTo(eyeX+this.scaledWidth*.005,eyeY+this.scaledHeight*.012);
          ctx.lineTo(eyeX-this.scaledWidth*.006,eyeY+this.scaledHeight*.026);ctx.closePath();ctx.clip();
          ctx.drawImage(image,image.width*.700,image.height*.275,image.width*.0152,image.height*.028,
            eyeX-this.scaledWidth*.0076,eyeY-this.scaledHeight*.008,this.scaledWidth*.0152,this.scaledHeight*.038);
          ctx.drawImage(image,image.width*.700,image.height*.239,image.width*.0152,image.height*.036,
            eyeX-this.scaledWidth*.0076,eyeY-this.scaledHeight*.008,this.scaledWidth*.0152,this.scaledHeight*.036*Math.max(.045,1-blink));
          ctx.restore();
        }
        ctx.save();ctx.strokeStyle = 'rgba(215,225,248,.65)';ctx.lineWidth = 1.2;
        for (let i = 0; i < 52; i++) {
          const age = (clock * 0.85 + i * 0.618) % 1;
          const hitX = 0.06 + (i * 0.371 % 1) * 0.51;
          const hitY = 0.08 + (i * 0.513 % 1) * 0.73;
          if (hitX + Math.max(0,hitY-.28)*.32 > .58) continue;
          const x = this.offsetX + this.scaledWidth * hitX;
          const y = this.offsetY + this.scaledHeight * hitY;
          ctx.globalAlpha = 1 - age;ctx.beginPath();
          ctx.arc(x, y, Math.max(.1, age * this.scaledHeight * 0.018), 0, Math.PI * 2);ctx.stroke();
        }
        ctx.restore();
      }
      if (mode === 'heavy') {
        const glow = Math.max(0, 1 - Math.abs(clock % 11 - 7) / 0.45);
        ctx.save();
        const sky = ctx.createRadialGradient(this.offsetX + this.scaledWidth * 0.24, this.offsetY, 0,
          this.offsetX + this.scaledWidth * 0.24, this.offsetY, this.scaledHeight * 0.48);
        sky.addColorStop(0, 'rgba(173,151,235,' + glow * 0.17 + ')');sky.addColorStop(1, 'rgba(173,151,235,0)');
        ctx.fillStyle = sky;ctx.fillRect(0, 0, canvas.width, canvas.height);ctx.restore();
      }
      if (mode === 'dry' || mode === 'wind-cloud' || mode === 'wind-clear') return;
      const heavy = mode === 'heavy' || mode === 'wind-rain', medium = mode === 'medium';
      const count = Math.round((heavy ? 60 : medium ? 58 : 13) * canvas.width / canvas.height);
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const rate = (heavy ? 1.30 : medium ? 0.47 : 0.60) * (0.73 + (i % 9) * 0.05);
        const y = ((i * 0.31927 + clock * rate) % 1.1 - 0.05) * canvas.height;
        const x = (i * 0.618034 % 1) * canvas.width - (heavy ? 0.28 : 0.09) * (y - canvas.height / 2);
        const u = (x - this.offsetX) / this.scaledWidth, v = (y - this.offsetY) / this.scaledHeight;
        if (medium && u + Math.max(0, v - 0.28) * 0.32 > 0.60) continue;
        const len = canvas.height * (heavy ? 0.055 : medium ? 0.022 : 0.017);
        ctx.moveTo(x, y); ctx.lineTo(x - len * (heavy ? 0.28 : 0.09), y + len);
      }
      ctx.lineWidth = Math.max(0.65, canvas.height * 0.0014);
      ctx.strokeStyle = heavy ? 'rgba(193,217,243,.37)' : 'rgba(193,217,243,.30)';
      ctx.stroke();
    }

    drawWinter2D() {
      const {ctx, canvas: {width, height}, mode, clock} = this;
      const blizzard = mode === 'snow-blizzard';
      const sleet = mode === 'snow-sleet';
      const count = Math.round((blizzard ? 195 : mode === 'snow-light' ? 30 : 80) * width / height);
      const wrap = value => ((value % 1) + 1) % 1;
      const drift = blizzard ? -0.95 : sleet ? -0.2 : 0.024;
      const fall = blizzard ? 0.74 : sleet ? 0.38 : 0.17;
      ctx.save();
      ctx.fillStyle = '#e4f1ff';
      for (let i = 0; i < count; i++) {
        const depth = 0.48 + (i % 9) * 0.075;
        const x = wrap(i * 0.618034 + clock * drift * depth + Math.sin(clock * 1.15 + i) * 0.006) * width;
        const y = wrap(i * 0.42337 + clock * fall * depth) * height;
        const size = Math.max(0.65, height * 0.0035 * depth);
        ctx.globalAlpha = depth * 0.66;
        ctx.beginPath();
        ctx.ellipse(x, y, size * (blizzard ? 2.4 : 1), size, blizzard ? -0.52 : 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (sleet) {
        ctx.globalAlpha = 0.4;
        ctx.strokeStyle = '#bed9ed';
        ctx.beginPath();
        for (let i = 0; i < 80; i++) {
          const x = wrap(i * 0.27313 - clock * 0.22) * width;
          const y = wrap(i * 0.51217 + clock * (1.05 + i % 7 * 0.04)) * height;
          ctx.moveTo(x, y);
          ctx.lineTo(x - height * 0.012, y + height * 0.042);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    destroy() {
      cancelAnimationFrame(this.frame);
      this.ticket++;
      window.removeEventListener('ame-quality', this.qualityChange);
      window.AmePerformance?.reduced.removeEventListener('change', this.redraw);
      this.resizeWatcher.disconnect();
      this.visibilityWatcher.disconnect();
      document.removeEventListener('visibilitychange', this.redraw);
      this.canvas.removeEventListener('webglcontextlost', this.onLoss);
      this.canvas.removeEventListener('webglcontextrestored', this.onRestore);
      const gl = this.gl;
      if (gl && !gl.isContextLost()) {
        [this.uvBuffer, this.positionBuffer, this.indexBuffer].forEach(buffer => gl.deleteBuffer(buffer));
        gl.deleteTexture(this.texture);
        gl.deleteProgram(this.program);
      }
      this.imageCache.clear();
    }
  }

  window.SceneMotion = SceneMotion;
})();
