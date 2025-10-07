// Emoji Physics Playground using Matter.js

(() => {
    const {
        Engine,
        Render,
        Runner,
        Composite,
        Composites,
        Common,
        Mouse,
        MouseConstraint,
        Bodies,
        Body,
        Events
    } = Matter;

    const canvas = document.getElementById('scene');
    const resetBtn = document.getElementById('resetBtn');

    const devicePixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    const engine = Engine.create();
    const world = engine.world;
    world.gravity.y = 1.2;
    // Enable sleeping to reduce simulation cost for resting bodies
    engine.enableSleeping = true;
    // Lower iterations to reduce CPU cost
    engine.constraintIterations = 2;
    engine.positionIterations = 4;
    engine.velocityIterations = 3;

    // We render manually to a 2D canvas for custom emoji drawing
    const ctx = canvas.getContext('2d');

    const state = {
        emojiBodies: [],
        emojis: [
            '😀','😃','😄','😁','😆','🥹','😂','🤣','🙂','😉','😊','😍','😘','😗','😚','😙','😋','😜','🤪','😎',
            '🤩','🥳','🤯','😱','🤗','🤔','🤤','🥶','🥵','🤒','🤕','🤧','🤠','🤡','👻','💀','☠️','👽','🤖','👾',
            '🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼','🐨','🐯','🦁','🐮','🐷','🐸','🐵','🐣','🐧','🐦','🦆','🦉',
            '🌸','🌼','🌻','🌹','🌷','🌺','🌿','🍀','🍃','🍁','🍂','🍄','🌈','🌟','✨','⚡️','🔥','💧','❄️','💨',
            '🍎','🍊','🍌','🍉','🍇','🍓','🍒','🍑','🍍','🥭','🥝','🍅','🥕','🌽','🥔','🍕','🍔','🍟','🌭','🍿',
            '🎈','🎉','🎊','🎁','🎲','🧩','⚽️','🏀','🏈','⚾️','🎾','🏐','🥏','🎮','🎵','🎶','🔔','💡','💥','💫'
        ],
        bounds: { floor: null, left: null, right: null, ceiling: null },
        particles: [],
        lastBounceSoundAt: 0,
        lastShootSoundAt: 0,
        audio: {
            ctx: null
        },
        input: {
            isPointerDown: false,
            lastSpawnAt: 0,
            spawnIntervalMs: 55,
            pointerX: 0,
            pointerY: 0
        },
        perf: {
            maxEmojis: 120,
            targetFrameMs: 16.7,
            recentFrameMs: 16.7,
            underLoadSince: 0
        },
        offscreen: {
            grid: null,
            gridW: 0,
            gridH: 0
        }
    };

    function resizeCanvas() {
        const width = window.innerWidth;
        const height = window.innerHeight;
        canvas.width = Math.floor(width * devicePixelRatio);
        canvas.height = Math.floor(height * devicePixelRatio);
        canvas.style.width = width + 'px';
        canvas.style.height = height + 'px';
        ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);

        // Update world bounds
        setWorldBounds(width, height);
    }

    function setWorldBounds(width, height) {
        const thickness = 80;
        const options = { isStatic: true, restitution: 0.2, friction: 0.8 };

        // Remove previous bounds if exist
        ['floor','left','right','ceiling'].forEach(key => {
            if (state.bounds[key]) {
                Composite.remove(world, state.bounds[key]);
                state.bounds[key] = null;
            }
        });

        state.bounds.floor = Bodies.rectangle(width/2, height + thickness/2, width + thickness*2, thickness, options);
        state.bounds.ceiling = Bodies.rectangle(width/2, -thickness/2, width + thickness*2, thickness, options);
        state.bounds.left = Bodies.rectangle(-thickness/2, height/2, thickness, height + thickness*2, options);
        state.bounds.right = Bodies.rectangle(width + thickness/2, height/2, thickness, height + thickness*2, options);

        Composite.add(world, [state.bounds.floor, state.bounds.ceiling, state.bounds.left, state.bounds.right]);
    }

    function randomEmoji() {
        return state.emojis[Math.floor(Math.random() * state.emojis.length)];
    }

    function spawnEmoji(x, y) {
        const size = 36 + Math.random() * 26; // 36-62 px
        const radius = size / 2;
        const body = Bodies.circle(x, y, radius, {
            restitution: 0.65,
            friction: 0.1,
            density: 0.0018,
        });
        body.render.visible = false; // we'll draw manually
        body.plugin = { emoji: randomEmoji(), size };
        state.emojiBodies.push(body);
        enforceCap();
        Composite.add(world, body);
        return body;
    }

    function enforceCap() {
        if (state.emojiBodies.length > state.perf.maxEmojis) {
            const excess = state.emojiBodies.length - state.perf.maxEmojis;
            const removed = state.emojiBodies.splice(0, excess);
            removed.forEach(b => Composite.remove(world, b));
        }
    }

    function clearEmojis() {
        state.emojiBodies.forEach(b => Composite.remove(world, b));
        state.emojiBodies = [];
    }

    function shootEmojiAt(x, y) {
        const body = spawnEmoji(x, y);
        // Give a small randomized impulse so it starts moving
        const angle = Math.random() * Math.PI * 2;
        const speed = 6 + Math.random() * 6;
        Body.setVelocity(body, { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed });
        Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.6);
        playShoot();
    }

    // Input
    canvas.addEventListener('pointerdown', (e) => {
        ensureAudio();
        const rect = canvas.getBoundingClientRect();
        state.input.isPointerDown = true;
        state.input.pointerX = e.clientX - rect.left;
        state.input.pointerY = e.clientY - rect.top;
        shootEmojiAt(state.input.pointerX, state.input.pointerY);
    });

    resetBtn.addEventListener('click', () => {
        clearEmojis();
    });

    canvas.addEventListener('pointermove', (e) => {
        const rect = canvas.getBoundingClientRect();
        state.input.pointerX = e.clientX - rect.left;
        state.input.pointerY = e.clientY - rect.top;
    });

    const endPointer = () => { state.input.isPointerDown = false; };
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointerleave', endPointer);

    // Step and render loop
    const runner = Runner.create();

    // Collision detection for same-emoji explosion and bounce sounds
    Events.on(engine, 'collisionStart', (evt) => {
        const pairs = evt.pairs;
        const now = performance.now();

        for (const pair of pairs) {
            const a = pair.bodyA;
            const b = pair.bodyB;

            const isEmojiA = state.emojiBodies.includes(a);
            const isEmojiB = state.emojiBodies.includes(b);

            // Bounce sound, rate limited
            if (now - state.lastBounceSoundAt > 60) {
                const staticHit = (!isEmojiA && isEmojiB) || (isEmojiA && !isEmojiB);
                if (staticHit || (isEmojiA && isEmojiB)) {
                    playBounce();
                    state.lastBounceSoundAt = now;
                }
            }

            // Same-emoji explode
            if (isEmojiA && isEmojiB) {
                const ea = a.plugin?.emoji;
                const eb = b.plugin?.emoji;
                if (ea && eb && ea === eb) {
                    explodePair(a, b);
                }
            }
        }
    });

    function explodePair(a, b) {
        // Remove both from world and internal list (instant disappearance)
        Composite.remove(world, a);
        Composite.remove(world, b);
        state.emojiBodies = state.emojiBodies.filter(x => x !== a && x !== b);
        playExplode();
    }

    function spawnExplosion(x, y, emoji) {
        const count = 16;
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
            const speed = 4 + Math.random() * 8;
            state.particles.push({
                x,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 2,
                life: 1.0,
                emoji,
                size: 18 + Math.random() * 10,
                spin: (Math.random() - 0.5) * 0.6,
                angle: Math.random() * Math.PI * 2
            });
        }
    }

    let lastTs = performance.now();
    function step() {
        const now = performance.now();
        const dt = now - lastTs;
        lastTs = now;
        state.perf.recentFrameMs = state.perf.recentFrameMs * 0.9 + dt * 0.1;

        Engine.update(engine, 1000 / 60);
        maybeAutoSpawn();
        draw();
        requestAnimationFrame(step);
    }

    function maybeAutoSpawn() {
        if (!state.input.isPointerDown) return;
        const now = performance.now();
        if (now - state.input.lastSpawnAt >= state.input.spawnIntervalMs) {
            state.input.lastSpawnAt = now;
            shootEmojiAt(state.input.pointerX, state.input.pointerY);
        }
    }

    function updateParticles() {
        const gravity = 0.6;
        for (const p of state.particles) {
            p.vy += gravity * 0.16;
            p.x += p.vx;
            p.y += p.vy;
            p.angle += p.spin;
            p.life -= 0.02;
        }
        state.particles = state.particles.filter(p => p.life > 0);
    }

    function draw() {
        const width = canvas.width / devicePixelRatio;
        const height = canvas.height / devicePixelRatio;
        ctx.clearRect(0, 0, width, height);

        // Background grid via offscreen canvas
        drawGrid(width, height);

        // Draw emojis
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        for (const body of state.emojiBodies) {
            const { x, y } = body.position;
            const angle = body.angle;
            const emoji = body.plugin?.emoji || '✨';
            const size = body.plugin?.size || 48;

            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(angle);
            ctx.font = `${size}px system-ui, Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji`;
            ctx.fillText(emoji, 0, 0);
            ctx.restore();
        }
        ctx.restore();

        // particles disabled for performance
    }

    // Handle resize
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    Runner.run(runner, engine);
    requestAnimationFrame(step);

    // WebAudio minimal SFX
    function ensureAudio() {
        if (!state.audio.ctx) {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            state.audio.ctx = ctx;
        }
    }

    function playOsc(freq, duration, type = 'sine', gain = 0.04) {
        const ctx = state.audio.ctx;
        if (!ctx) return;
        const t0 = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(gain, t0);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
        osc.connect(g).connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + duration);
    }

    function playNoise(duration = 0.2, gain = 0.06) {
        const ctx = state.audio.ctx;
        if (!ctx) return;
        const bufferSize = 2 * ctx.sampleRate * duration;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        const g = ctx.createGain();
        g.gain.value = gain;
        noise.connect(g).connect(ctx.destination);
        noise.start();
        noise.stop(ctx.currentTime + duration);
    }

    function playShoot() {
        const now = performance.now();
        if (now - state.lastShootSoundAt < 45) return; // throttle
        state.lastShootSoundAt = now;
        playOsc(440, 0.06, 'sine', 0.045);
        playOsc(660, 0.07, 'sine', 0.035);
    }

    function playBounce() {
        if (isUnderLoad()) return;
        playOsc(220, 0.03, 'triangle', 0.03);
    }

    function playExplode() {
        if (isUnderLoad()) return;
        // Satisfying blip (short upward pitch)
        const ctx = state.audio.ctx;
        if (!ctx) return;
        const t0 = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(260, t0);
        osc.frequency.exponentialRampToValueAtTime(520, t0 + 0.08);
        g.gain.setValueAtTime(0.05, t0);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.1);
        osc.connect(g).connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.1);
    }

    // Enhance reset to clear particles and stop sounds
    const originalReset = resetBtn.onclick;
    resetBtn.addEventListener('click', () => {
        state.particles = [];
        // Attempt to stop lingering audio by closing and recreating context
        if (state.audio.ctx) {
            try { state.audio.ctx.close(); } catch (_) {}
            state.audio.ctx = null;
        }
    });

    function isUnderLoad() {
        const ms = state.perf.recentFrameMs;
        return ms > 28; // threshold; if frame slower than ~35fps
    }

    // Adaptive controller: slow spawns and prune extra when under load
    setInterval(() => {
        if (isUnderLoad()) {
            state.input.spawnIntervalMs = Math.min(110, state.input.spawnIntervalMs + 10);
            state.perf.maxEmojis = Math.max(60, state.perf.maxEmojis - 6);
            enforceCap();
        } else {
            state.input.spawnIntervalMs = Math.max(40, state.input.spawnIntervalMs - 2);
            state.perf.maxEmojis = Math.min(160, state.perf.maxEmojis + 2);
        }
    }, 400);

    // Offscreen background grid
    function drawGrid(w, h) {
        if (!state.offscreen.grid || state.offscreen.gridW !== w || state.offscreen.gridH !== h) {
            state.offscreen.gridW = w;
            state.offscreen.gridH = h;
            const off = document.createElement('canvas');
            off.width = w * devicePixelRatio;
            off.height = h * devicePixelRatio;
            off.style.width = w + 'px';
            off.style.height = h + 'px';
            const octx = off.getContext('2d');
            octx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
            octx.globalAlpha = 0.05;
            const gap = 32;
            octx.fillStyle = '#0b1220';
            for (let x = 0; x < w; x += gap) {
                for (let y = 0; y < h; y += gap) {
                    octx.fillRect(x, y, 2, 2);
                }
            }
            state.offscreen.grid = off;
        }
        ctx.drawImage(state.offscreen.grid, 0, 0, w, h);
    }
})();


