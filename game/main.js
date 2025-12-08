        /**
         * AUDIO SYSTEM (Simple 8-bit Synth)
         */
        const AudioSys = {
            ctx: null,
            init: function() {
                if (!this.ctx) {
                    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
                }
            },
            playTone: function(freq, type, duration, vol = 0.1) {
                if (!this.ctx) return;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = type;
                osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
                gain.gain.setValueAtTime(vol, this.ctx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start();
                osc.stop(this.ctx.currentTime + duration);
            },
            shoot: function() {
                if (!this.ctx) return;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'square';
                osc.frequency.setValueAtTime(880, this.ctx.currentTime);
                osc.frequency.exponentialRampToValueAtTime(110, this.ctx.currentTime + 0.2);
                gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.2);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start();
                osc.stop(this.ctx.currentTime + 0.2);
            },
            thrust: function() {
                this.playTone(100, 'sawtooth', 0.1, 0.05);
            },
            explode: function() {
                if (!this.ctx) return;
                const bufferSize = this.ctx.sampleRate * 0.3;
                const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
                const data = buffer.getChannelData(0);
                for (let i = 0; i < bufferSize; i++) {
                    data[i] = Math.random() * 2 - 1;
                }
                const noise = this.ctx.createBufferSource();
                noise.buffer = buffer;
                const gain = this.ctx.createGain();
                gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.3);
                noise.connect(gain);
                gain.connect(this.ctx.destination);
                noise.start();
            }
        };

        /**
         * GAME ENGINE & LOGIC
         */
        const canvas = document.getElementById('gameCanvas');
        const ctx = canvas.getContext('2d');
        
        let width, height;
        let animationId;
        let lastTime = 0;

        // Background Music
        const bgmAudio = new Audio('./assets/water_front.mp3');
        const gameOverAudio = new Audio('./assets/gameover.mp3');
        bgmAudio.loop = true;
        bgmAudio.volume = 0.1;
        gameOverAudio.volume = 0.2;

        
        // Game State
        const state = {
            screen: 'START',
            score: 0,
            lives: 3,
            level: 1,
            ship: null,
            asteroids: [],
            bosses: [],
            bullets: [],
            bossProjectiles: [],
            particles: [],
            powerUps: [],
            keys: {
                ArrowUp: false,
                ArrowLeft: false,
                ArrowRight: false,
                Space: false,
                ArrowDown: false
            }
        };

        // Configuration
        const FRICTION = 0.7;
        const SHIP_SIZE = 20;
        const TURN_SPEED = 250;
        let SHIP_THRUST = 5;
        let LASER_MAX = 10;
        const LASER_SPD = 500;
        const LASER_DIST = 1;

        // Resizing
        function resize() {
            width = window.innerWidth;
            height = window.innerHeight;
            canvas.width = width;
            canvas.height = height;
            
            if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
                document.getElementById('mobile-controls').style.display = 'flex';
            }
        }
        window.addEventListener('resize', resize);
        resize();

        // Input Handling
        window.addEventListener('keydown', (e) => {
            if (state.screen !== 'PLAYING') return;
            switch(e.code) {
                case 'ArrowUp':
                case 'KeyW':
                    state.keys.ArrowUp = true;
                    break;
                case 'ArrowLeft':
                case 'KeyA':
                    state.keys.ArrowLeft = true;
                    break;
                case 'ArrowRight':
                case 'KeyD':
                    state.keys.ArrowRight = true;
                    break;
                case 'ArrowDown':
                case 'KeyS':
                    state.keys.ArrowDown = true;
                    break;
                case 'Space':
                    if (!state.keys.Space) shootLaser();
                    state.keys.Space = true;
                    break;
            }
        });

        window.addEventListener('keyup', (e) => {
            switch(e.code) {
                case 'ArrowUp':
                case 'KeyW':
                    state.keys.ArrowUp = false;
                    break;
                case 'ArrowLeft':
                case 'KeyA':
                    state.keys.ArrowLeft = false;
                    break;
                case 'ArrowRight':
                case 'KeyD':
                    state.keys.ArrowRight = false;
                    break;
                    case 'ArrowDown':
                case 'KeyS':
                    state.keys.ArrowDown = false;
                    break;
                case 'Space':
                    state.keys.Space = false;
                    break;
            }
        });

        // Touch Input
        const setupTouchBtn = (id, key) => {
            const btn = document.getElementById(id);
            let fireInterval = null;
            
            btn.addEventListener('touchstart', (e) => {
                e.preventDefault();
                btn.classList.add('active');
                
                if (key === 'Space') {
                    shootLaser();
                    fireInterval = setInterval(() => {
                        shootLaser();
                    }, 150);
                }
                
                state.keys[key] = true;
            });
            
            btn.addEventListener('touchend', (e) => {
                e.preventDefault();
                btn.classList.remove('active');
                
                if (key === 'Space') {
                    clearInterval(fireInterval);
                    fireInterval = null;
                }
                
                state.keys[key] = false;
            });
        };

        setupTouchBtn('btn-left', 'ArrowLeft');
        setupTouchBtn('btn-right', 'ArrowRight');
        setupTouchBtn('btn-thrust', 'ArrowUp');
        setupTouchBtn('btn-fire', 'Space');

        /**
         * CLASSES
         */
    class Ship {
    constructor() {
        this.x = width / 2;
        this.y = height / 2;
        this.a = 90 / 180 * Math.PI;
        this.r = SHIP_SIZE;
        this.blinkNum = 0;
        this.dead = false;
        this.thrusting = false;
        this.thrust = { x: 0, y: 0 };
        this.invulnerable = 3;
        this.rapidFire = false;
        this.spreadShot = false;
        
        // Wing animation
        this.wingAngle = 0;
        this.wingFoldSpeed = 3;
        
        // Turbine rotation
        this.turbineRotation = 0;
        this.turbineSpeed = 0;
        
        // Enhanced visual features
        this.engineHeat = 0;
        this.afterburnerParticles = [];
        this.energyPulse = 0;
        this.wingTrails = { top: [], bottom: [] };
        this.shieldPulse = 0;
        this.velocityGlow = 0;
        this.cockpitGlow = Math.random() * Math.PI * 2;
        
        // ULTRA ENHANCEMENT
        this.warpDistortion = 0; // Screen space distortion at high speed
        this.chromaticAberration = 0; // RGB split effect
        this.ionTrail = []; // Continuous glowing trail behind ship
        this.plasmaRings = []; // Expanding plasma rings from engines
        this.wingLightning = []; // Electric arcs between wings
        this.hullGlitch = 0; // Digital glitch effect
        this.quantumFlicker = []; // Quantum uncertainty particles around ship
        this.engineFlare = { left: 0, right: 0 }; // Random engine flares
        this.hardpointGlow = []; // Glowing weapon hardpoints
        this.nanoSwarm = []; // Nano-particle defensive swarm
        this.velocityStreaks = []; // Speed line particles
        this.shieldHexagons = []; // Procedural shield hexagon grid
        this.thrusterFlames = { main: [], left: [], right: [] }; // Flame particles
        this.cosmicDust = []; // Environmental particles that react to movement
    }

    update(dt) {
    if (this.dead) return;

    if (state.keys.ArrowLeft) this.a += TURN_SPEED / 180 * Math.PI * dt;
    if (state.keys.ArrowRight) this.a -= TURN_SPEED / 180 * Math.PI * dt;

    this.thrusting = state.keys.ArrowUp;
    const braking = state.keys.ArrowDown; // NEW: Detect brake key

    if (this.thrusting) {
        this.thrust.x += SHIP_THRUST * Math.cos(this.a) * dt;
        this.thrust.y -= SHIP_THRUST * Math.sin(this.a) * dt;
        AudioSys.thrust();
        
        this.wingAngle = Math.min(1, this.wingAngle + this.wingFoldSpeed * dt);
        this.turbineSpeed = 15;
        this.engineHeat = Math.min(1, this.engineHeat + dt * 2);
        
        // Afterburner particles (3x more)
        for (let i = 0; i < 3; i++) {
            if (Math.random() < 0.5) {
                const spread = this.r * 0.2;
                this.afterburnerParticles.push({
                    x: this.x - Math.cos(this.a) * this.r * 0.6 + (Math.random() - 0.5) * spread,
                    y: this.y + Math.sin(this.a) * this.r * 0.6 + (Math.random() - 0.5) * spread,
                    vx: -Math.cos(this.a) * (3 + Math.random() * 2) + (Math.random() - 0.5) * 2,
                    vy: Math.sin(this.a) * (3 + Math.random() * 2) + (Math.random() - 0.5) * 2,
                    life: 1,
                    size: Math.random() * this.r * 0.3 + this.r * 0.1,
                    hue: 280 + Math.random() * 40
                });
            }
        }
        
        // Plasma rings
        if (Math.random() < 0.1) {
            this.plasmaRings.push({
                x: this.x - Math.cos(this.a) * this.r * 0.6,
                y: this.y + Math.sin(this.a) * this.r * 0.6,
                radius: this.r * 0.3,
                life: 1,
                speed: 80 + Math.random() * 40
            });
        }
        
        // Thruster flame particles
        const emitFlame = (offsetX, offsetY, target) => {
            for (let i = 0; i < 2; i++) {
                const cos = Math.cos(this.a);
                const sin = Math.sin(this.a);
                const wx = this.x + (offsetX * cos - offsetY * sin);
                const wy = this.y + (offsetX * sin + offsetY * cos);
                
                target.push({
                    x: wx,
                    y: wy,
                    vx: -Math.cos(this.a) * (4 + Math.random() * 2),
                    vy: Math.sin(this.a) * (4 + Math.random() * 2),
                    life: 0.3 + Math.random() * 0.3,
                    size: this.r * (0.2 + Math.random() * 0.2),
                    temp: 1
                });
            }
        };
        
        emitFlame(-this.r * 0.6, 0, this.thrusterFlames.main);
        const wingSpread = this.wingAngle * this.r * 0.8;
        emitFlame(-this.r * 0.45, -this.r * 0.3 - wingSpread * 0.7, this.thrusterFlames.left);
        emitFlame(-this.r * 0.45, this.r * 0.3 + wingSpread * 0.7, this.thrusterFlames.right);
        
        this.engineFlare.left = Math.max(this.engineFlare.left, Math.random());
        this.engineFlare.right = Math.max(this.engineFlare.right, Math.random());
        
    } else if (braking) {
        // NEW: Active braking - apply reverse friction
        const brakePower = FRICTION * 3; // 3x stronger than natural friction
        this.thrust.x -= brakePower * this.thrust.x * dt;
        this.thrust.y -= brakePower * this.thrust.y * dt;
        
        this.wingAngle = Math.min(1, this.wingAngle + this.wingFoldSpeed * dt); // Keep wings deployed
        this.turbineSpeed = 8; // Slow turbine spin
        this.engineHeat = Math.max(0, this.engineHeat - dt * 0.3); // Cool down slowly
        
        // NEW: Brake particles (emit from front of ship)
        if (Math.random() < 0.4) {
            this.afterburnerParticles.push({
                x: this.x + Math.cos(this.a) * this.r * 1.2, // Front of ship
                y: this.y - Math.sin(this.a) * this.r * 1.2,
                vx: Math.cos(this.a) * 2 + (Math.random() - 0.5), // Forward direction
                vy: -Math.sin(this.a) * 2 + (Math.random() - 0.5),
                life: 0.6,
                size: this.r * 0.15,
                hue: 180 + Math.random() * 40 // Cyan/blue brake particles
            });
        }
        
    } else {
        // Natural drift friction
        this.thrust.x -= FRICTION * this.thrust.x * dt;
        this.thrust.y -= FRICTION * this.thrust.y * dt;
        this.wingAngle = Math.max(0, this.wingAngle - this.wingFoldSpeed * dt);
        this.turbineSpeed *= 0.95;
        this.engineHeat = Math.max(0, this.engineHeat - dt * 0.5);
    }

    this.turbineRotation += this.turbineSpeed * dt;
    
    // Engine flare decay
    this.engineFlare.left *= 0.9;
    this.engineFlare.right *= 0.9;

    // Update particle systems
    this.afterburnerParticles = this.afterburnerParticles.filter(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= dt * 1.5;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.size *= 0.98;
        return p.life > 0;
    });
    
    this.plasmaRings = this.plasmaRings.filter(p => {
        p.radius += p.speed * dt;
        p.life -= dt * 2;
        return p.life > 0;
    });
    
    // Update thruster flames
    Object.values(this.thrusterFlames).forEach(flames => {
        for (let i = flames.length - 1; i >= 0; i--) {
            flames[i].x += flames[i].vx;
            flames[i].y += flames[i].vy;
            flames[i].life -= dt * 3;
            flames[i].temp -= dt * 2;
            flames[i].vx *= 0.94;
            flames[i].vy *= 0.94;
            if (flames[i].life <= 0) flames.splice(i, 1);
        }
    });

    // Ion trail (continuous breadcrumb trail)
    const speed = Math.sqrt(this.thrust.x ** 2 + this.thrust.y ** 2);
    if (speed > 0.3) {
        this.ionTrail.push({
            x: this.x,
            y: this.y,
            life: 1,
            width: this.r * 0.5 * Math.min(1, speed / 3)
        });
    }
    this.ionTrail = this.ionTrail.filter(t => {
        t.life -= dt * 1.2;
        return t.life > 0;
    });
    
    // Velocity streaks (high speed)
    if (speed > 2) {
        for (let i = 0; i < Math.floor(speed); i++) {
            if (Math.random() < 0.3) {
                this.velocityStreaks.push({
                    x: this.x + (Math.random() - 0.5) * this.r * 3,
                    y: this.y + (Math.random() - 0.5) * this.r * 3,
                    vx: this.thrust.x * 0.5,
                    vy: this.thrust.y * 0.5,
                    life: 0.5,
                    length: 20 + speed * 5
                });
            }
        }
    }
    this.velocityStreaks = this.velocityStreaks.filter(s => {
        s.x -= s.vx;
        s.y -= s.vy;
        s.life -= dt * 4;
        return s.life > 0;
    });

    // Wing trails
    const wingBack = -this.r * 0.3;
    const wingSpread = this.wingAngle * this.r * 0.8;
    const cos = Math.cos(this.a);
    const sin = Math.sin(this.a);
    
    if (speed > 0.5 && Math.random() < 0.3) {
        const topWingX = this.x + (wingBack * cos - (-this.r * 0.3 - wingSpread) * sin);
        const topWingY = this.y + (wingBack * sin + (-this.r * 0.3 - wingSpread) * cos);
        this.wingTrails.top.push({ x: topWingX, y: topWingY, life: 1 });
        
        const bottomWingX = this.x + (wingBack * cos - (this.r * 0.3 + wingSpread) * sin);
        const bottomWingY = this.y + (wingBack * sin + (this.r * 0.3 + wingSpread) * cos);
        this.wingTrails.bottom.push({ x: bottomWingX, y: bottomWingY, life: 1 });
    }
    
    this.wingTrails.top = this.wingTrails.top.filter(t => {
        t.life -= dt * 2;
        return t.life > 0;
    });
    this.wingTrails.bottom = this.wingTrails.bottom.filter(t => {
        t.life -= dt * 2;
        return t.life > 0;
    });
    
    // Wing lightning arcs (when wings deployed)
    if (this.wingAngle > 0.7 && Math.random() < 0.05) {
        this.wingLightning.push({
            life: 0.3,
            intensity: Math.random()
        });
    }
    this.wingLightning = this.wingLightning.filter(l => {
        l.life -= dt * 5;
        return l.life > 0;
    });
    
    // Quantum flicker particles
    for (let i = 0; i < 2; i++) {
        if (Math.random() < 0.1) {
            const angle = Math.random() * Math.PI * 2;
            const dist = this.r * (0.8 + Math.random() * 0.8);
            this.quantumFlicker.push({
                x: this.x + Math.cos(angle) * dist,
                y: this.y + Math.sin(angle) * dist,
                life: 0.5,
                size: this.r * (0.1 + Math.random() * 0.1)
            });
        }
    }
    this.quantumFlicker = this.quantumFlicker.filter(q => {
        q.life -= dt * 3;
        q.x += (Math.random() - 0.5) * 2;
        q.y += (Math.random() - 0.5) * 2;
        return q.life > 0;
    });
    
    // Nano swarm (defensive particles orbiting ship)
    while (this.nanoSwarm.length < 20) {
        this.nanoSwarm.push({
            angle: Math.random() * Math.PI * 2,
            distance: this.r * (1.2 + Math.random() * 0.5),
            speed: 1 + Math.random() * 2,
            size: this.r * 0.05
        });
    }
    this.nanoSwarm.forEach(n => {
        n.angle += n.speed * dt;
    });
    
    // Hull glitch effect
    if (Math.random() < 0.02) {
        this.hullGlitch = 0.5;
    }
    this.hullGlitch *= 0.9;
    
    // Shield hexagons (procedural grid)
    if (this.invulnerable > 0) {
        if (this.shieldHexagons.length === 0 || Math.random() < 0.1) {
            for (let i = 0; i < 12; i++) {
                const angle = (i / 12) * Math.PI * 2;
                this.shieldHexagons.push({
                    angle: angle,
                    pulse: Math.random() * Math.PI * 2,
                    life: 1
                });
            }
        }
        this.shieldHexagons.forEach(h => h.pulse += dt * 4);
    } else {
        this.shieldHexagons = [];
    }

    this.x += this.thrust.x;
    this.y += this.thrust.y;

    if (this.x < 0 - this.r) this.x = width + this.r;
    else if (this.x > width + this.r) this.x = 0 - this.r;
    if (this.y < 0 - this.r) this.y = height + this.r;
    else if (this.y > height + this.r) this.y = 0 - this.r;

    if (this.invulnerable > 0) {
        this.invulnerable -= dt;
        this.shieldPulse += dt * 5;
    }
    
    this.energyPulse += dt * 4;
    
    const speed2 = Math.sqrt(this.thrust.x ** 2 + this.thrust.y ** 2);
    this.velocityGlow = Math.min(1, speed2 / 5);
    this.warpDistortion = Math.min(0.5, speed2 / 8);
    this.chromaticAberration = Math.min(3, speed2 * 0.5);
    
    this.cockpitGlow += dt * 3;
    
    // Hardpoint glow (weapon mounting points)
    const numHardpoints = 4;
    while (this.hardpointGlow.length < numHardpoints) {
        this.hardpointGlow.push({ pulse: Math.random() * Math.PI * 2 });
    }
    this.hardpointGlow.forEach(h => h.pulse += dt * 5);
}


    draw(ctx) {
        if (this.dead) return;
        
        // Draw ion trail first (deepest layer)
        //this.drawIonTrail(ctx);
        
        // Draw velocity streaks
        //this.drawVelocityStreaks(ctx);
        
        // Draw wing trails
        this.drawWingTrails(ctx);
        
        // Draw plasma rings
       // this.drawPlasmaRings(ctx);
        
        // Draw thruster flames
        this.drawThrusterFlames(ctx);
        
        // Draw afterburner particles
       // this.drawAfterburnerParticles(ctx);
        
        // Draw quantum flicker
        //this.drawQuantumFlicker(ctx);
        
      //  if (this.invulnerable > 0) {
      //      this.blinkNum++;
      //      if (this.blinkNum % 10 < 5) {
       //         this.drawShield(ctx);
       //         this.drawNanoSwarm(ctx);
       //         return;
       //     }
       // }

        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(-this.a);

        // Velocity distortion aura
        if (this.velocityGlow > 0.3) {
            const pulseSize = 1 + Math.sin(this.energyPulse * 2) * 0.1;
            ctx.shadowBlur = 50 * this.velocityGlow;
            ctx.shadowColor = `rgba(0, 255, 255, ${this.velocityGlow * 0.7})`;
            ctx.strokeStyle = `rgba(0, 255, 255, ${this.velocityGlow * 0.3})`;
            ctx.lineWidth = SHIP_SIZE / 3;
            ctx.beginPath();
            ctx.arc(0, 0, this.r * 1.8 * pulseSize, 0, Math.PI * 2);
            ctx.stroke();
            
            // Inner velocity ring
            ctx.strokeStyle = `rgba(100, 255, 255, ${this.velocityGlow * 0.5})`;
            ctx.lineWidth = SHIP_SIZE / 6;
            ctx.beginPath();
            ctx.arc(0, 0, this.r * 1.4 * pulseSize, 0, Math.PI * 2);
            ctx.stroke();
        }

        ctx.shadowBlur = 20;
        ctx.strokeStyle = "#00ffff";
        ctx.lineWidth = SHIP_SIZE / 8;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        // Hull glitch effect (RGB split)
        if (this.hullGlitch > 0.1) {
            ctx.save();
            ctx.globalAlpha = this.hullGlitch * 0.5;
            ctx.translate(this.hullGlitch * 3, 0);
            ctx.strokeStyle = "#ff0000";
            this.drawHull(ctx);
            ctx.translate(-this.hullGlitch * 6, 0);
            ctx.strokeStyle = "#00ff00";
            this.drawHull(ctx);
            ctx.restore();
        }

        // Main fuselage
        ctx.shadowColor = "#00ffff";
        this.drawHull(ctx);

        // Inner fuselage detail with animated energy
        ctx.lineWidth = SHIP_SIZE / 12;
        const innerPulse = 0.6 + Math.sin(this.energyPulse) * 0.4;
        ctx.strokeStyle = `rgba(0, 200, 200, ${innerPulse})`;
        ctx.shadowBlur = 25;
        ctx.beginPath();
        ctx.moveTo(this.r * 1.1, 0);
        ctx.lineTo(this.r * 0.4, -this.r * 0.2);
        ctx.lineTo(-this.r * 0.4, -this.r * 0.2);
        ctx.lineTo(-this.r * 0.4, this.r * 0.2);
        ctx.lineTo(this.r * 0.4, this.r * 0.2);
        ctx.closePath();
        ctx.stroke();

        // Animated cockpit
        ctx.lineWidth = SHIP_SIZE / 8;
        const cockpitIntensity = 0.8 + Math.sin(this.cockpitGlow) * 0.2;
        ctx.shadowBlur = 30;
        ctx.shadowColor = `rgba(255, 255, 0, ${cockpitIntensity})`;
        ctx.strokeStyle = `rgba(255, 255, 0, ${cockpitIntensity})`;
        ctx.beginPath();
        ctx.moveTo(this.r * 0.8, 0);
        ctx.lineTo(this.r * 0.5, -this.r * 0.15);
        ctx.lineTo(this.r * 0.5, this.r * 0.15);
        ctx.closePath();
        ctx.stroke();
        
        // Cockpit holographic HUD
        ctx.fillStyle = `rgba(0, 255, 255, ${cockpitIntensity * 0.4})`;
        ctx.fill();
        ctx.shadowBlur = 20;
        ctx.strokeStyle = `rgba(255, 200, 0, ${cockpitIntensity * 0.6})`;
        ctx.lineWidth = SHIP_SIZE / 20;
        ctx.stroke();

        ctx.shadowBlur = 20;

        // Enhanced wings
        const wingSpread = this.wingAngle * this.r * 0.8;
        const wingBack = -this.r * 0.3;
        const wingForward = -this.r * 0.1;

        ctx.shadowColor = "#ff00ff";
        ctx.strokeStyle = "#ff00ff";
        ctx.lineWidth = SHIP_SIZE / 8;
        
        // Wing structures with double lines
        ctx.beginPath();
        ctx.moveTo(wingForward, -this.r * 0.3);
        ctx.lineTo(wingBack, -this.r * 0.3 - wingSpread);
        ctx.lineTo(wingBack - this.r * 0.3, -this.r * 0.3 - wingSpread);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(wingForward, this.r * 0.3);
        ctx.lineTo(wingBack, this.r * 0.3 + wingSpread);
        ctx.lineTo(wingBack - this.r * 0.3, this.r * 0.3 + wingSpread);
        ctx.stroke();

        // Wing leading edge highlight
        ctx.strokeStyle = "#ff88ff";
        ctx.lineWidth = SHIP_SIZE / 14;
        ctx.shadowBlur = 25;
        ctx.beginPath();
        ctx.moveTo(wingBack, -this.r * 0.3 - wingSpread);
        ctx.lineTo(wingBack - this.r * 0.3, -this.r * 0.3 - wingSpread);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(wingBack, this.r * 0.3 + wingSpread);
        ctx.lineTo(wingBack - this.r * 0.3, this.r * 0.3 + wingSpread);
        ctx.stroke();
        
        // Inner wing detail (double-wing structure)
        ctx.strokeStyle = `rgba(255, 0, 255, 0.6)`;
        ctx.lineWidth = SHIP_SIZE / 16;
        ctx.beginPath();
        ctx.moveTo(wingForward, -this.r * 0.25);
        ctx.lineTo(wingBack * 0.7, -this.r * 0.25 - wingSpread * 0.6);
        ctx.lineTo(wingBack - this.r * 0.15, -this.r * 0.25 - wingSpread * 0.6);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(wingForward, this.r * 0.25);
        ctx.lineTo(wingBack * 0.7, this.r * 0.25 + wingSpread * 0.6);
        ctx.lineTo(wingBack - this.r * 0.15, this.r * 0.25 + wingSpread * 0.6);
        ctx.stroke();

        // Wing struts
        ctx.strokeStyle = "#ff00ff";
        ctx.lineWidth = SHIP_SIZE / 12;
        ctx.shadowBlur = 20;
        ctx.beginPath();
        ctx.moveTo(wingForward, -this.r * 0.3);
        ctx.lineTo(wingBack, -this.r * 0.3 - wingSpread * 0.5);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(wingForward, this.r * 0.3);
        ctx.lineTo(wingBack, this.r * 0.3 + wingSpread * 0.5);
        ctx.stroke();

        // Wing energy conduits (multi-segment)
        if (this.wingAngle > 0.5) {
            const segment1 = Math.sin(this.energyPulse) * 0.5 + 0.5;
            const segment2 = Math.sin(this.energyPulse + Math.PI / 3) * 0.5 + 0.5;
            const segment3 = Math.sin(this.energyPulse + Math.PI * 2 / 3) * 0.5 + 0.5;
            
            const drawConduit = (y, spread) => {
                ctx.lineWidth = SHIP_SIZE / 16;
                ctx.shadowBlur = 35;
                
                ctx.strokeStyle = `rgba(255, 0, 255, ${segment1 * 0.9})`;
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(wingBack * 0.3, y - spread * 0.2);
                ctx.stroke();
                
                ctx.strokeStyle = `rgba(255, 100, 255, ${segment2 * 0.9})`;
                ctx.beginPath();
                ctx.moveTo(wingBack * 0.3, y - spread * 0.2);
                ctx.lineTo(wingBack * 0.6, y - spread * 0.5);
                ctx.stroke();
                
                ctx.strokeStyle = `rgba(255, 150, 255, ${segment3 * 0.9})`;
                ctx.beginPath();
                ctx.moveTo(wingBack * 0.6, y - spread * 0.5);
                ctx.lineTo(wingBack, y - spread * 0.7);
                ctx.stroke();
            };
            
            drawConduit(-this.r * 0.25, -wingSpread);
            drawConduit(this.r * 0.25, wingSpread);
        }
        
       
        ctx.lineWidth = SHIP_SIZE / 8;
        ctx.shadowBlur = 20;

        // Weapon hardpoints (glowing mounting points)
        //this.drawHardpoints(ctx, wingBack, wingSpread);

        // Rotating turbines with enhanced effects
        this.drawTurbine(ctx, wingBack - this.r * 0.15, -this.r * 0.3 - wingSpread * 0.7, this.engineFlare.left);
        this.drawTurbine(ctx, wingBack - this.r * 0.15, this.r * 0.3 + wingSpread * 0.7, this.engineFlare.right);

        // Enhanced engine exhausts
        if (this.thrusting) {
            this.drawEngineExhaust(ctx, wingBack, wingSpread);
        }
        
        ctx.restore();
        
        // Draw nano swarm
        this.drawNanoSwarm(ctx);
        
       
        
        ctx.shadowBlur = 0;
    }
    
    drawHull(ctx) {
        ctx.beginPath();
        ctx.moveTo(this.r * 1.3, 0);
        ctx.lineTo(this.r * 0.3, -this.r * 0.3);
        ctx.lineTo(-this.r * 0.5, -this.r * 0.3);
        ctx.lineTo(-this.r * 0.6, -this.r * 0.2);
        ctx.lineTo(-this.r * 0.6, this.r * 0.2);
        ctx.lineTo(-this.r * 0.5, this.r * 0.3);
        ctx.lineTo(this.r * 0.3, this.r * 0.3);
        ctx.closePath();
        ctx.stroke();
    }

    drawTurbine(ctx, x, y, flareIntensity) {
        ctx.save();
        ctx.translate(x, y);
        
        // Turbine outer glow ring
        if (this.turbineSpeed > 3) {
            const glowSize = 1 + (this.turbineSpeed / 15) * 0.3;
            ctx.shadowBlur = 40;
            ctx.shadowColor = `rgba(255, 255, 0, ${Math.min(1, this.turbineSpeed / 15) * 0.7})`;
            ctx.strokeStyle = `rgba(255, 255, 0, ${Math.min(1, this.turbineSpeed / 15) * 0.4})`;
            ctx.lineWidth = SHIP_SIZE / 6;
            ctx.beginPath();
            ctx.arc(0, 0, this.r * 0.35 * glowSize, 0, Math.PI * 2);
            ctx.stroke();
        }
        
        ctx.rotate(this.turbineRotation);

        const bladeCount = 6; // More blades
        const bladeLength = this.r * 0.28;

        // Blade motion blur (rotational)
        if (this.turbineSpeed > 5) {
            ctx.shadowBlur = 30;
            ctx.shadowColor = "rgba(255, 255, 0, 0.7)";
            ctx.strokeStyle = `rgba(255, 255, 0, ${Math.min(1, this.turbineSpeed / 15) * 0.4})`;
            ctx.lineWidth = SHIP_SIZE / 5;
            ctx.beginPath();
            ctx.arc(0, 0, bladeLength * 0.9, 0, Math.PI * 2);
            ctx.stroke();
        }

        ctx.shadowColor = "#ffff00";
        ctx.shadowBlur = 20;

        // Draw blades with variable opacity based on rotation
        for (let i = 0; i < bladeCount; i++) {
            const angle = (i / bladeCount) * Math.PI * 2;
            const bladeAlpha = 0.5 + Math.abs(Math.sin(angle + this.turbineRotation * 2)) * 0.5;
            ctx.strokeStyle = `rgba(255, 255, 0, ${bladeAlpha})`;
            ctx.lineWidth = SHIP_SIZE / 10;
            
            // Main blade
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(angle) * bladeLength, Math.sin(angle) * bladeLength);
            ctx.stroke();
            
            // Blade edge highlight
            ctx.strokeStyle = `rgba(255, 255, 150, ${bladeAlpha * 0.8})`;
            ctx.lineWidth = SHIP_SIZE / 20;
            ctx.beginPath();
            ctx.moveTo(Math.cos(angle) * bladeLength * 0.5, Math.sin(angle) * bladeLength * 0.5);
            ctx.lineTo(Math.cos(angle) * bladeLength, Math.sin(angle) * bladeLength);
            ctx.stroke();
        }

        // Center hub with multi-layer glow
        ctx.rotate(-this.turbineRotation); // Reset rotation for hub
        
        const hubPulse = 1 + (Math.sin(this.energyPulse * 3) * 0.15);
        
        // Outer hub ring
        ctx.shadowBlur = 25 * hubPulse;
        ctx.strokeStyle = `rgba(255, 255, 0, 0.8)`;
        ctx.lineWidth = SHIP_SIZE / 15;
        ctx.beginPath();
        ctx.arc(0, 0, this.r * 0.12 * hubPulse, 0, Math.PI * 2);
        ctx.stroke();
        
        // Inner hub core
        ctx.shadowBlur = 30;
        ctx.fillStyle = "#ffff00";
        ctx.beginPath();
        ctx.arc(0, 0, this.r * 0.08 * hubPulse, 0, Math.PI * 2);
        ctx.fill();
        
        // Center bright point
        ctx.fillStyle = "#ffffff";
        ctx.shadowBlur = 40;
        ctx.beginPath();
        ctx.arc(0, 0, this.r * 0.04, 0, Math.PI * 2);
        ctx.fill();
        
        // Random flare burst
        if (flareIntensity > 0.5) {
            ctx.shadowBlur = 50;
            ctx.shadowColor = "#ffffff";
            ctx.fillStyle = `rgba(255, 255, 255, ${flareIntensity * 0.7})`;
            ctx.beginPath();
            ctx.arc(0, 0, this.r * 0.15 * flareIntensity, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    }

    drawEngineExhaust(ctx, wingBack, wingSpread) {
        const heatColor = this.getHeatColor(this.engineHeat);
        
        // Main engine multi-layer
        ctx.shadowBlur = 50;
        ctx.lineWidth = SHIP_SIZE / 5;
        ctx.shadowColor = heatColor;
        ctx.strokeStyle = heatColor;
        ctx.beginPath();
        ctx.moveTo(-this.r * 0.6, -this.r * 0.15);
        ctx.lineTo(-this.r * 1.3, 0);
        ctx.lineTo(-this.r * 0.6, this.r * 0.15);
        ctx.stroke();
        
        // Mid layer
        ctx.strokeStyle = "#ff77ff";
        ctx.lineWidth = SHIP_SIZE / 8;
        ctx.shadowBlur = 40;
        ctx.beginPath();
        ctx.moveTo(-this.r * 0.6, -this.r * 0.1);
        ctx.lineTo(-this.r * 1.15, 0);
        ctx.lineTo(-this.r * 0.6, this.r * 0.1);
        ctx.stroke();
        
        // Core blast
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = SHIP_SIZE / 12;
        ctx.shadowBlur = 60;
        ctx.shadowColor = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(-this.r * 0.6, -this.r * 0.05);
        ctx.lineTo(-this.r * 1.0, 0);
        ctx.lineTo(-this.r * 0.6, this.r * 0.05);
        ctx.stroke();

        // Wing engine halos
        const drawWingEngine = (x, y) => {
            // Outer halo
            ctx.shadowBlur = 40 + this.engineHeat * 25;
            ctx.strokeStyle = heatColor;
            ctx.lineWidth = SHIP_SIZE / 7;
            ctx.beginPath();
            ctx.arc(x, y, this.r * 0.18, 0, Math.PI * 2);
            ctx.stroke();
            
            // Mid ring
            ctx.strokeStyle = "#ff88ff";
            ctx.lineWidth = SHIP_SIZE / 10;
            ctx.shadowBlur = 35;
            ctx.beginPath();
            ctx.arc(x, y, this.r * 0.12, 0, Math.PI * 2);
            ctx.stroke();
            
            // Core
            ctx.fillStyle = "#ffffff";
            ctx.shadowBlur = 50;
            ctx.shadowColor = "#ffffff";
            ctx.beginPath();
            ctx.arc(x, y, this.r * 0.09, 0, Math.PI * 2);
            ctx.fill();
            
            // Plasma wisps
            for (let i = 0; i < 3; i++) {
                const angle = (i / 3) * Math.PI * 2 + this.energyPulse;
                const dist = this.r * (0.2 + Math.sin(this.energyPulse * 2 + i) * 0.05);
                ctx.fillStyle = `rgba(255, 100, 255, ${0.3 + Math.sin(this.energyPulse * 3 + i) * 0.2})`;
                ctx.shadowBlur = 20;
                ctx.beginPath();
                ctx.arc(x + Math.cos(angle) * dist, y + Math.sin(angle) * dist, this.r * 0.04, 0, Math.PI * 2);
                ctx.fill();
            }
        };
        
        drawWingEngine(wingBack - this.r * 0.15, -this.r * 0.3 - wingSpread * 0.7);
        drawWingEngine(wingBack - this.r * 0.15, this.r * 0.3 + wingSpread * 0.7);
    }

    drawAfterburnerParticles(ctx) {
        this.afterburnerParticles.forEach(p => {
            ctx.save();
            const alpha = p.life;
            
            // Outer glow
            ctx.shadowBlur = 30;
            ctx.shadowColor = `hsla(${p.hue}, 100%, 60%, ${alpha * 0.6})`;
            ctx.fillStyle = `hsla(${p.hue}, 100%, 50%, ${alpha * 0.4})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * 1.5, 0, Math.PI * 2);
            ctx.fill();
            
            // Core
            ctx.fillStyle = `hsla(${p.hue + 20}, 100%, 70%, ${alpha})`;
            ctx.shadowBlur = 20;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
            
            // Bright center
            if (p.life > 0.5) {
                ctx.fillStyle = `rgba(255, 255, 255, ${(p.life - 0.5) * 2 * 0.8})`;
                ctx.shadowBlur = 15;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size * 0.3, 0, Math.PI * 2);
                ctx.fill();
            }
            
            ctx.restore();
        });
    }
    
    drawThrusterFlames(ctx) {
        const drawFlameSet = (flames) => {
            flames.forEach(f => {
                const tempColor = f.temp > 0.7 ? [255, 255, 255] : 
                                  f.temp > 0.4 ? [255, 200, 100] :
                                  [255, 100, 150];
                const alpha = f.life * 0.9;
                
                ctx.save();
                ctx.shadowBlur = 25;
                ctx.shadowColor = `rgba(${tempColor[0]}, ${tempColor[1]}, ${tempColor[2]}, ${alpha * 0.6})`;
                ctx.fillStyle = `rgba(${tempColor[0]}, ${tempColor[1]}, ${tempColor[2]}, ${alpha})`;
                ctx.beginPath();
                ctx.arc(f.x, f.y, f.size * f.life, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            });
        };
        
        drawFlameSet(this.thrusterFlames.main);
        drawFlameSet(this.thrusterFlames.left);
        drawFlameSet(this.thrusterFlames.right);
    }
    
    drawPlasmaRings(ctx) {
        this.plasmaRings.forEach(p => {
            ctx.save();
            const alpha = p.life * 0.7;
            ctx.shadowBlur = 30;
            ctx.shadowColor = `rgba(255, 0, 255, ${alpha})`;
            ctx.strokeStyle = `rgba(255, 100, 255, ${alpha})`;
            ctx.lineWidth = this.r / 5 * p.life;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            ctx.stroke();
            
            // Inner ring
            ctx.strokeStyle = `rgba(255, 150, 255, ${alpha * 0.6})`;
            ctx.lineWidth = this.r / 8 * p.life;
            ctx.shadowBlur = 20;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius * 0.8, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        });
    }
    
    drawIonTrail(ctx) {
        if (this.ionTrail.length < 2) return;
        
        for (let i = 0; i < this.ionTrail.length - 1; i++) {
            const t = this.ionTrail[i];
            const alpha = t.life * 0.5;
            
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.shadowBlur = 25;
            ctx.shadowColor = `rgba(0, 255, 255, ${alpha})`;
            
            // Create gradient from current to next point
            const grd = ctx.createLinearGradient(
                this.ionTrail[i].x, this.ionTrail[i].y,
                this.ionTrail[i + 1].x, this.ionTrail[i + 1].y
            );
            grd.addColorStop(0, `rgba(0, 255, 255, ${alpha})`);
            grd.addColorStop(1, `rgba(100, 255, 255, ${alpha * 0.5})`);
            
            ctx.strokeStyle = grd;
            ctx.lineWidth = t.width;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(this.ionTrail[i].x, this.ionTrail[i].y);
            ctx.lineTo(this.ionTrail[i + 1].x, this.ionTrail[i + 1].y);
            ctx.stroke();
            ctx.restore();
        }
    }
    
    drawVelocityStreaks(ctx) {
        this.velocityStreaks.forEach(s => {
            ctx.save();
            const alpha = s.life * 0.6;
            ctx.shadowBlur = 15;
            ctx.shadowColor = `rgba(0, 255, 255, ${alpha})`;
            ctx.strokeStyle = `rgba(0, 255, 255, ${alpha})`;
            ctx.lineWidth = this.r / 8;
            ctx.lineCap = "round";
            
            const endX = s.x - s.vx * s.length / Math.sqrt(s.vx ** 2 + s.vy ** 2);
            const endY = s.y - s.vy * s.length / Math.sqrt(s.vx ** 2 + s.vy ** 2);
            
            ctx.beginPath();
            ctx.moveTo(s.x, s.y);
            ctx.lineTo(endX, endY);
            ctx.stroke();
            ctx.restore();
        });
    }

    drawWingTrails(ctx) {
        const drawTrail = (trail, color) => {
            if (trail.length < 2) return;
            for (let i = 0; i < trail.length - 1; i++) {
                const alpha = trail[i].life * 0.6;
                ctx.save();
                ctx.globalAlpha = alpha;
                ctx.strokeStyle = color;
                ctx.lineWidth = this.r / 4;
                ctx.lineCap = "round";
                ctx.shadowBlur = 20;
                ctx.shadowColor = color;
                ctx.beginPath();
                ctx.moveTo(trail[i].x, trail[i].y);
                ctx.lineTo(trail[i + 1].x, trail[i + 1].y);
                ctx.stroke();
                ctx.restore();
            }
        };
        
        drawTrail(this.wingTrails.top, "#ff00ff");
        drawTrail(this.wingTrails.bottom, "#ff00ff");
    }
    
   
    
    drawQuantumFlicker(ctx) {
        this.quantumFlicker.forEach(q => {
            ctx.save();
            const alpha = q.life * 0.8;
            ctx.shadowBlur = 20;
            ctx.shadowColor = `rgba(100, 200, 255, ${alpha})`;
            ctx.fillStyle = `rgba(150, 220, 255, ${alpha})`;
            ctx.beginPath();
            ctx.arc(q.x, q.y, q.size, 0, Math.PI * 2);
            ctx.fill();
            
            // Quantum jitter lines
            if (Math.random() < 0.3) {
                ctx.strokeStyle = `rgba(200, 230, 255, ${alpha * 0.5})`;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(q.x, q.y);
                ctx.lineTo(q.x + (Math.random() - 0.5) * this.r * 0.3, q.y + (Math.random() - 0.5) * this.r * 0.3);
                ctx.stroke();
            }
            
            ctx.restore();
        });
    }
    
    drawNanoSwarm(ctx) {
        this.nanoSwarm.forEach(n => {
            const x = this.x + Math.cos(n.angle) * n.distance;
            const y = this.y + Math.sin(n.angle) * n.distance;
            
            ctx.save();
            ctx.shadowBlur = 15;
            ctx.shadowColor = "rgba(0, 255, 200, 0.8)";
            ctx.fillStyle = "rgba(0, 255, 200, 0.7)";
            ctx.beginPath();
            ctx.arc(x, y, n.size, 0, Math.PI * 2);
            ctx.fill();
            
            // Connection lines to ship
            if (Math.random() < 0.05) {
                ctx.strokeStyle = "rgba(0, 255, 200, 0.2)";
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(this.x, this.y);
                ctx.lineTo(x, y);
                ctx.stroke();
            }
            
            ctx.restore();
        });
    }
    
    drawHardpoints(ctx, wingBack, wingSpread) {
        const points = [
            { x: this.r * 0.3, y: -this.r * 0.35 },
            { x: this.r * 0.3, y: this.r * 0.35 },
            { x: wingBack * 0.5, y: -this.r * 0.3 - wingSpread * 0.4 },
            { x: wingBack * 0.5, y: this.r * 0.3 + wingSpread * 0.4 }
        ];
        
        points.forEach((p, i) => {
            if (i >= this.hardpointGlow.length) return;
            const intensity = Math.sin(this.hardpointGlow[i].pulse) * 0.3 + 0.7;
            
            ctx.save();
            ctx.shadowBlur = 25;
            ctx.shadowColor = `rgba(255, 100, 0, ${intensity * 0.8})`;
            ctx.fillStyle = `rgba(255, 150, 0, ${intensity})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, this.r * 0.08, 0, Math.PI * 2);
            ctx.fill();
            
            // Inner bright core
            ctx.fillStyle = `rgba(255, 255, 100, ${intensity})`;
            ctx.shadowBlur = 15;
            ctx.beginPath();
            ctx.arc(p.x, p.y, this.r * 0.04, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.restore();
        });
    }

    drawShield(ctx) {
        ctx.save();
        const pulse = Math.sin(this.shieldPulse) * 0.2 + 0.8;
        const alpha = Math.min(1, this.invulnerable / 3) * pulse;
        
        // Outer shield dome
        ctx.shadowBlur = 40;
        ctx.shadowColor = `rgba(0, 255, 255, ${alpha})`;
        ctx.strokeStyle = `rgba(0, 255, 255, ${alpha * 0.7})`;
        ctx.lineWidth = this.r / 4;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.r * 1.9 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        
        // Mid shield layer
        ctx.strokeStyle = `rgba(100, 255, 255, ${alpha * 0.5})`;
        ctx.lineWidth = this.r / 6;
        ctx.shadowBlur = 30;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.r * 1.7 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        
        // Procedural hexagon grid
        this.shieldHexagons.forEach(h => {
            const hexPulse = Math.sin(h.pulse) * 0.3 + 0.7;
            const radius = this.r * 1.75;
            const x = this.x + Math.cos(h.angle) * radius;
            const y = this.y + Math.sin(h.angle) * radius;
            
            ctx.strokeStyle = `rgba(150, 255, 255, ${alpha * hexPulse * 0.4})`;
            ctx.lineWidth = this.r / 15;
            ctx.shadowBlur = 20;
            
            const hexSize = this.r * 0.25;
            ctx.beginPath();
            for (let i = 0; i <= 6; i++) {
                const a = (i / 6) * Math.PI * 2;
                const hx = x + Math.cos(a) * hexSize;
                const hy = y + Math.sin(a) * hexSize;
                if (i === 0) ctx.moveTo(hx, hy);
                else ctx.lineTo(hx, hy);
            }
            ctx.stroke();
            
            // Hexagon center glow
            if (hexPulse > 0.8) {
                ctx.fillStyle = `rgba(200, 255, 255, ${alpha * (hexPulse - 0.8) * 5 * 0.6})`;
                ctx.shadowBlur = 25;
                ctx.beginPath();
                ctx.arc(x, y, hexSize * 0.3, 0, Math.PI * 2);
                ctx.fill();
            }
        });
        
        // Energy field distortion lines
        for (let i = 0; i < 8; i++) {
            const angle = (i / 8) * Math.PI * 2 + this.shieldPulse * 0.3;
            const innerR = this.r * 1.5;
            const outerR = this.r * 1.9 * pulse;
            const waveOffset = Math.sin(this.shieldPulse * 2 + i) * this.r * 0.1;
            
            ctx.strokeStyle = `rgba(150, 255, 255, ${alpha * 0.3})`;
            ctx.lineWidth = this.r / 20;
            ctx.shadowBlur = 15;
            ctx.beginPath();
            ctx.moveTo(
                this.x + Math.cos(angle) * innerR,
                this.y + Math.sin(angle) * innerR
            );
            ctx.lineTo(
                this.x + Math.cos(angle) * outerR + Math.cos(angle + Math.PI / 2) * waveOffset,
                this.y + Math.sin(angle) * outerR + Math.sin(angle + Math.PI / 2) * waveOffset
            );
            ctx.stroke();
        }
        
        ctx.restore();
    }

    getHeatColor(heat) {
        if (heat < 0.3) return "#ff00ff";
        if (heat < 0.5) return "#ff33ff";
        if (heat < 0.7) return "#ff66ff";
        if (heat < 0.85) return "#ff99ff";
        return "#ffccff";
    }
}



        class Bullet {
    constructor(x, y, a) {
        this.x = x;
        this.y = y;
        this.vx = LASER_SPD * Math.cos(a);
        this.vy = -LASER_SPD * Math.sin(a);
        this.dist = 0;
        this.damage = 1;
    }

    update(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;

        if (this.x < 0) this.x = width;
        else if (this.x > width) this.x = 0;
        if (this.y < 0) this.y = height;
        else if (this.y > height) this.y = 0;

        this.dist += Math.sqrt(this.vx**2 + this.vy**2) * dt;
    }

    draw(ctx) {
        ctx.save();
        
        // Outer glow
        ctx.shadowBlur = 25;
        ctx.shadowColor = "#00ffff";
        ctx.fillStyle = "rgba(0, 255, 255, 0.2)";
        ctx.beginPath();
        ctx.arc(this.x, this.y, SHIP_SIZE * 0.4, 0, Math.PI * 2);
        ctx.fill();
        
        // Mid layer
        ctx.shadowBlur = 20;
        ctx.fillStyle = "rgba(100, 255, 255, 0.6)";
        ctx.beginPath();
        ctx.arc(this.x, this.y, SHIP_SIZE * 0.25, 0, Math.PI * 2);
        ctx.fill();
        
        // Bright core
        ctx.shadowBlur = 15;
        ctx.shadowColor = "#ffffff";
        ctx.fillStyle = "white";
        ctx.beginPath();
        ctx.arc(this.x, this.y, SHIP_SIZE / 10, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
        ctx.shadowBlur = 0;
    }
}

      class Asteroid {
    constructor(x, y, r) {
        this.x = x;
        this.y = y;
        this.r = r;
        this.a = Math.random() * Math.PI * 2;
        this.vert = 4;
        this.health = 1;
        
        const lvlMult = 1 + 0.1 * state.level;
        this.xv = Math.random() * 50 * lvlMult * (Math.random() < 0.5 ? 1 : -1);
        this.yv = Math.random() * 50 * lvlMult * (Math.random() < 0.5 ? 1 : -1);
        this.rotSpd = Math.random() * 2 * (Math.random() < 0.5 ? 1 : -1);
        
        // Organic alien colors
        const alienColors = [
            { base: "#2d5016", highlight: "#4a8028", core: "#6fb33f" },
            { base: "#4a1660", highlight: "#7a2890", core: "#b040d0" },
            { base: "#60160f", highlight: "#902820", core: "#d04030" }
        ];
        this.colors = alienColors[Math.floor(Math.random() * alienColors.length)];
        
        // Tentacles/appendages
        this.tentacles = [];
        const numTentacles = 4 + Math.floor(Math.random() * 3);
        for (let i = 0; i < numTentacles; i++) {
            this.tentacles.push({
                angle: (i / numTentacles) * Math.PI * 2 + Math.random() * 0.5,
                length: this.r * (0.8 + Math.random() * 0.6),
                width: this.r * 0.15,
                wave: Math.random() * Math.PI * 2
            });
        }
        
        // Pulsing animation
        this.pulseTime = Math.random() * Math.PI * 2;
    }

    update(dt) {
        this.x += this.xv * dt;
        this.y += this.yv * dt;
        this.a += this.rotSpd * dt;
        this.pulseTime += dt * 3;

        if (this.x < 0 - this.r) this.x = width + this.r;
        else if (this.x > width + this.r) this.x = 0 - this.r;
        if (this.y < 0 - this.r) this.y = height + this.r;
        else if (this.y > height + this.r) this.y = 0 - this.r;
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.a);
        
        const pulse = Math.sin(this.pulseTime) * 0.15 + 0.85;
        
        // Draw tentacles first (behind body)
        ctx.lineWidth = SHIP_SIZE / 8;
        ctx.lineCap = "round";
        this.tentacles.forEach(tent => {
            const wave = Math.sin(this.pulseTime + tent.wave) * 0.3;
            
            ctx.strokeStyle = this.colors.base;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            const endX = Math.cos(tent.angle + wave) * tent.length;
            const endY = Math.sin(tent.angle + wave) * tent.length;
            ctx.lineTo(endX, endY);
            ctx.stroke();
            
            // Tentacle tip glow
            ctx.fillStyle = this.colors.highlight;
            ctx.beginPath();
            ctx.arc(endX, endY, tent.width, 0, Math.PI * 2);
            ctx.fill();
        });
        
        // Main body
        ctx.fillStyle = this.colors.base;
        ctx.strokeStyle = this.colors.highlight;
        ctx.lineWidth = SHIP_SIZE / 12;
        ctx.beginPath();
        ctx.arc(0, 0, this.r * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Organic segments/ridges
        ctx.strokeStyle = this.colors.highlight;
        ctx.lineWidth = SHIP_SIZE / 15;
        for (let i = 0; i < 3; i++) {
            const segmentR = this.r * (0.3 + i * 0.25) * pulse;
            ctx.beginPath();
            ctx.arc(0, 0, segmentR, 0, Math.PI * 2);
            ctx.stroke();
        }
        
        // Glowing core
        ctx.shadowBlur = 20;
        ctx.shadowColor = this.colors.core;
        ctx.fillStyle = this.colors.core;
        ctx.beginPath();
        ctx.arc(0, 0, this.r * 0.3 * pulse, 0, Math.PI * 2);
        ctx.fill();
        
        // Eye-like spots
        const eyeCount = 2;
        for (let i = 0; i < eyeCount; i++) {
            const angle = (i / eyeCount) * Math.PI * 2;
            const ex = Math.cos(angle) * this.r * 0.5;
            const ey = Math.sin(angle) * this.r * 0.5;
            
            ctx.shadowBlur = 10;
            ctx.fillStyle = "#000000";
            ctx.beginPath();
            ctx.arc(ex, ey, this.r * 0.15, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.fillStyle = this.colors.core;
            ctx.beginPath();
            ctx.arc(ex, ey, this.r * 0.08, 0, Math.PI * 2);
            ctx.fill();
        }
        
        ctx.restore();
        ctx.shadowBlur = 0;
    }
}



        class Elite {
    constructor(x, y, r) {
        this.x = x;
        this.y = y;
        this.r = r;
        this.health = 3;
        this.a = Math.random() * Math.PI * 2;
        this.pulsePhase = Math.random() * Math.PI * 2;
        
        const lvlMult = 1.5 + 0.15 * state.level;
        this.xv = Math.random() * 80 * lvlMult * (Math.random() < 0.5 ? 1 : -1);
        this.yv = Math.random() * 80 * lvlMult * (Math.random() < 0.5 ? 1 : -1);
        this.rotSpd = Math.random() * 3 * (Math.random() < 0.5 ? 1 : -1);
        
        // Elite bio-organism color schemes (more aggressive than asteroids)
        const eliteSchemes = [
            { body: "#8b0000", shell: "#ff0000", core: "#ff4444", eye: "#ff8888" },
            { body: "#8b008b", shell: "#ff00ff", core: "#ff44ff", eye: "#ff88ff" },
            { body: "#8b4500", shell: "#ff8800", core: "#ffaa44", eye: "#ffcc88" }
        ];
        this.colors = eliteSchemes[Math.floor(Math.random() * eliteSchemes.length)];
        
        // Combat tentacles (more aggressive than asteroid tentacles)
        this.tentacles = [];
        const numTentacles = 6;
        for (let i = 0; i < numTentacles; i++) {
            this.tentacles.push({
                angle: (i / numTentacles) * Math.PI * 2,
                length: this.r * 1.2,
                segments: 4,
                wave: Math.random() * Math.PI * 2,
                waveSpeed: 2 + Math.random() * 2
            });
        }
        
        // Armored shell plates
        this.plates = [];
        const numPlates = 8;
        for (let i = 0; i < numPlates; i++) {
            this.plates.push({
                angle: (i / numPlates) * Math.PI * 2,
                innerR: this.r * 0.6,
                outerR: this.r * 0.9
            });
        }
        
        // Sensory eyes/organs
        this.eyes = [
            { angle: 0, dist: this.r * 0.4, size: this.r * 0.15 },
            { angle: Math.PI * 0.66, dist: this.r * 0.4, size: this.r * 0.12 },
            { angle: Math.PI * 1.33, dist: this.r * 0.4, size: this.r * 0.12 }
        ];
        
        this.breatheTime = 0;
    }

    update(dt) {
        this.x += this.xv * dt;
        this.y += this.yv * dt;
        this.a += this.rotSpd * dt;
        this.pulsePhase += dt * 4;
        this.breatheTime += dt * 2;

        if (this.x < 0 - this.r) this.x = width + this.r;
        else if (this.x > width + this.r) this.x = 0 - this.r;
        if (this.y < 0 - this.r) this.y = height + this.r;
        else if (this.y > height + this.r) this.y = 0 - this.r;
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.a);
        
        const pulse = Math.sin(this.pulsePhase) * 0.12 + 0.88;
        const breathe = Math.sin(this.breatheTime) * 0.08 + 0.92;
        
        // Draw combat tentacles (aggressive writhing)
        ctx.lineWidth = SHIP_SIZE / 6;
        ctx.lineCap = "round";
        
        this.tentacles.forEach(tent => {
            const waveOffset = Math.sin(this.breatheTime * tent.waveSpeed + tent.wave);
            
            // Tentacle base color
            ctx.strokeStyle = this.colors.body;
            ctx.shadowBlur = 15;
            ctx.shadowColor = this.colors.shell;
            
            ctx.beginPath();
            ctx.moveTo(0, 0);
            
            // Draw segmented tentacle
            for (let s = 1; s <= tent.segments; s++) {
                const progress = s / tent.segments;
                const segmentAngle = tent.angle + waveOffset * 0.5 * progress;
                const segmentDist = (tent.length / tent.segments) * s;
                const wave = Math.sin(progress * Math.PI * 2 + this.breatheTime) * this.r * 0.2;
                
                const px = Math.cos(segmentAngle) * segmentDist + Math.cos(segmentAngle + Math.PI/2) * wave;
                const py = Math.sin(segmentAngle) * segmentDist + Math.sin(segmentAngle + Math.PI/2) * wave;
                ctx.lineTo(px, py);
            }
            ctx.stroke();
            
            // Tentacle spikes/claws at tips
            const tipAngle = tent.angle + waveOffset * 0.5;
            const tipX = Math.cos(tipAngle) * tent.length;
            const tipY = Math.sin(tipAngle) * tent.length;
            
            ctx.fillStyle = this.colors.shell;
            ctx.shadowBlur = 20;
            for (let spike = 0; spike < 3; spike++) {
                const spikeAngle = tipAngle + (spike - 1) * 0.4;
                const spikeLen = this.r * 0.2;
                ctx.beginPath();
                ctx.moveTo(tipX, tipY);
                ctx.lineTo(
                    tipX + Math.cos(spikeAngle) * spikeLen,
                    tipY + Math.sin(spikeAngle) * spikeLen
                );
                ctx.lineTo(tipX, tipY);
                ctx.fill();
            }
        });
        
        // Draw armored shell plates
        ctx.lineWidth = SHIP_SIZE / 10;
        ctx.shadowBlur = 10;
        
        this.plates.forEach(plate => {
            const startAngle = plate.angle - 0.15;
            const endAngle = plate.angle + 0.15;
            
            // Outer plate
            ctx.strokeStyle = this.colors.shell;
            ctx.beginPath();
            ctx.arc(0, 0, plate.outerR * pulse, startAngle, endAngle);
            ctx.stroke();
            
            // Inner plate ridge
            ctx.strokeStyle = this.colors.body;
            ctx.beginPath();
            ctx.arc(0, 0, plate.innerR * pulse, startAngle, endAngle);
            ctx.stroke();
        });
        
        // Main body core
        ctx.fillStyle = this.colors.body;
        ctx.strokeStyle = this.colors.shell;
        ctx.lineWidth = SHIP_SIZE / 8;
        ctx.shadowBlur = 25;
        ctx.shadowColor = this.colors.core;
        
        ctx.beginPath();
        ctx.arc(0, 0, this.r * 0.6 * pulse * breathe, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Organic ridges/segments on body
        ctx.strokeStyle = this.colors.shell;
        ctx.lineWidth = SHIP_SIZE / 12;
        ctx.shadowBlur = 15;
        for (let ridge = 0; ridge < 4; ridge++) {
            const ridgeR = this.r * (0.15 + ridge * 0.12) * pulse;
            ctx.beginPath();
            ctx.arc(0, 0, ridgeR, 0, Math.PI * 2);
            ctx.stroke();
        }
        
        // Pulsing energy core
        const coreSize = this.r * 0.25 * pulse * breathe;
        ctx.shadowBlur = 30;
        ctx.shadowColor = this.colors.core;
        ctx.fillStyle = this.colors.core;
        ctx.beginPath();
        ctx.arc(0, 0, coreSize, 0, Math.PI * 2);
        ctx.fill();
        
        // Inner bright core
        ctx.shadowBlur = 25;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 0, coreSize * 0.4, 0, Math.PI * 2);
        ctx.fill();
        
        // Sensory eyes/organs (alien intelligence indicator)
        this.eyes.forEach(eye => {
            const eyeX = Math.cos(eye.angle) * eye.dist * pulse;
            const eyeY = Math.sin(eye.angle) * eye.dist * pulse;
            
            // Eye socket
            ctx.shadowBlur = 15;
            ctx.fillStyle = "#000000";
            ctx.beginPath();
            ctx.arc(eyeX, eyeY, eye.size * breathe, 0, Math.PI * 2);
            ctx.fill();
            
            // Glowing pupil
            ctx.shadowBlur = 20;
            ctx.shadowColor = this.colors.eye;
            ctx.fillStyle = this.colors.eye;
            ctx.beginPath();
            ctx.arc(eyeX, eyeY, eye.size * 0.5 * breathe, 0, Math.PI * 2);
            ctx.fill();
            
            // Bright center
            ctx.shadowBlur = 15;
            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.arc(eyeX, eyeY, eye.size * 0.2, 0, Math.PI * 2);
            ctx.fill();
        });
        
        // Health indicator veins (glow intensity based on health)
        const healthGlow = this.health / 3;
        if (healthGlow > 0) {
            ctx.strokeStyle = `rgba(255, 100, 100, ${healthGlow * 0.6})`;
            ctx.lineWidth = SHIP_SIZE / 15;
            ctx.shadowBlur = 20;
            ctx.shadowColor = "#ff0000";
            
            for (let vein = 0; vein < 6; vein++) {
                const veinAngle = (vein / 6) * Math.PI * 2;
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(
                    Math.cos(veinAngle) * this.r * 0.4,
                    Math.sin(veinAngle) * this.r * 0.4
                );
                ctx.stroke();
            }
        }
        
        ctx.restore();
        ctx.shadowBlur = 0;
    }
}

class Boss {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.r = SHIP_SIZE * 3;
        this.a = 0;
        this.pulsePhase = 0;
        this.attackPhase = 0;
        this.health = 20;
        this.maxHealth = 20;
        this.xv = 0;
        this.yv = 0;
        this.targetX = x;
        this.targetY = y;
        this.moveSpeed = 20;
        this.rotSpd = 0.5;
        
        // Boss biomechanical colors
        this.colors = {
            body: "#4a0000",
            shell: "#ff0000",
            core: "#ff4444",
            eye: "#ffaa00",
            tentacle: "#8b0000",
            weapon: "#ff00ff"
        };
        
        this.shields = 1;
        this.shieldAngle = 0;
        this.shieldActive = true;
        this.lastShot = 0;
        this.shootCooldown = 4.0;
        this.attackPattern = 0;
        this.justHit = false;
        
        // Boss-specific organic features
        this.breatheTime = 0;
        this.angerLevel = 0; // Increases as health decreases
        
        // Massive combat tentacles
        this.tentacles = [];
        const numTentacles = 8;
        for (let i = 0; i < numTentacles; i++) {
            this.tentacles.push({
                angle: (i / numTentacles) * Math.PI * 2,
                length: this.r * 1.8,
                segments: 6,
                wave: Math.random() * Math.PI * 2,
                waveSpeed: 1.5 + Math.random(),
                thickness: SHIP_SIZE / 3
            });
        }
        
        // Armored carapace segments
        this.carapace = [];
        const numSegments = 12;
        for (let i = 0; i < numSegments; i++) {
            this.carapace.push({
                angle: (i / numSegments) * Math.PI * 2,
                innerR: this.r * 0.7,
                outerR: this.r * 1.1,
                spikeLength: this.r * 0.3
            });
        }
        
        // Weapon ports (where projectiles spawn)
        this.weaponPorts = [];
        for (let i = 0; i < 6; i++) {
            this.weaponPorts.push({
                angle: (i / 6) * Math.PI * 2,
                dist: this.r * 0.8,
                charge: 0,
                lastFired: 0
            });
        }
        
        // Multiple eyes (alien intelligence)
        this.eyes = [];
        for (let i = 0; i < 5; i++) {
            const ring = Math.floor(i / 3);
            const angleInRing = (i % 3) * (Math.PI * 2 / 3);
            this.eyes.push({
                angle: angleInRing + ring * 0.5,
                dist: this.r * (0.4 + ring * 0.2),
                size: this.r * (0.2 - ring * 0.05),
                blinkPhase: Math.random() * Math.PI * 2
            });
        }
        
        // Organic veins pulsing with energy
        this.veins = [];
        for (let i = 0; i < 16; i++) {
            this.veins.push({
                angle: (i / 16) * Math.PI * 2,
                pulseOffset: Math.random() * Math.PI * 2
            });
        }
    }

    update(dt) {
        this.a += this.rotSpd * dt;
        this.pulsePhase += dt * 2;
        this.shieldAngle += dt * 3;
        this.attackPhase += dt;
        this.breatheTime += dt * 1.5;
        
        // Anger increases as health decreases
        this.angerLevel = 1 - (this.health / this.maxHealth);
        
        if (state.ship && !state.ship.dead) {
            this.targetX = state.ship.x;
            this.targetY = state.ship.y;
            
            const dx = this.targetX - this.x;
            const dy = this.targetY - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            if (dist > 400) {
                this.xv = (dx / dist) * this.moveSpeed;
                this.yv = (dy / dist) * this.moveSpeed;
            } else if (dist < 200) {
                this.xv = -(dx / dist) * this.moveSpeed;
                this.yv = -(dy / dist) * this.moveSpeed;
            } else {
                this.xv = (-dy / dist) * this.moveSpeed * 0.5;
                this.yv = (dx / dist) * this.moveSpeed * 0.5;
            }
        }
        
        this.x += this.xv * dt;
        this.y += this.yv * dt;
        
        if (this.x < 0 - this.r) this.x = width + this.r;
        else if (this.x > width + this.r) this.x = 0 - this.r;
        if (this.y < 0 - this.r) this.y = height + this.r;
        else if (this.y > height + this.r) this.y = 0 - this.r;
        
        this.lastShot += dt;
        if (this.lastShot >= this.shootCooldown) {
            this.attack();
            this.lastShot = 0;
        }
        
        // Update weapon port charges
        this.weaponPorts.forEach(port => {
            port.charge = Math.min(1, port.charge + dt * 0.5);
        });
    }
    
    attack() {
        if (!state.ship || state.ship.dead) return;
        
        const dx = state.ship.x - this.x;
        const dy = state.ship.y - this.y;
        const angle = Math.atan2(dy, dx);
        
        this.attackPattern = (this.attackPattern + 1) % 3;
        
        switch(this.attackPattern) {
            case 0:
                this.shootProjectile(angle);
                break;
            case 1:
                this.shootProjectile(angle - 0.2);
                this.shootProjectile(angle);
                this.shootProjectile(angle + 0.2);
                break;
            case 2:
                for (let i = 0; i < 6; i++) {
                    this.shootProjectile((Math.PI * 2 / 6) * i + this.attackPhase);
                }
                break;
        }
    }
    
    shootProjectile(angle) {
        const speed = 150;
        const projectile = {
            x: this.x + Math.cos(angle) * this.r,
            y: this.y + Math.sin(angle) * this.r,
            xv: Math.cos(angle) * speed,
            yv: Math.sin(angle) * speed,
            r: 6,
            color: this.colors.weapon,
            life: 4,
            pulsePhase: 0
        };
        state.bossProjectiles.push(projectile);
        
        // Discharge weapon port
        const closestPort = this.weaponPorts.reduce((closest, port) => {
            const portAngle = this.a + port.angle;
            const diff = Math.abs(angle - portAngle);
            return diff < Math.abs(angle - (this.a + closest.angle)) ? port : closest;
        });
        closestPort.charge = 0;
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.a);
        
        const pulse = Math.sin(this.pulsePhase) * 0.08 + 0.92;
        const breathe = Math.sin(this.breatheTime) * 0.1 + 0.9;
        const angerPulse = 1 + this.angerLevel * 0.15;
        
        // Draw massive combat tentacles
        ctx.lineCap = "round";
        this.tentacles.forEach(tent => {
            const waveOffset = Math.sin(this.breatheTime * tent.waveSpeed + tent.wave);
            
            ctx.strokeStyle = this.colors.tentacle;
            ctx.lineWidth = tent.thickness;
            ctx.shadowBlur = 20;
            ctx.shadowColor = this.colors.shell;
            
            ctx.beginPath();
            ctx.moveTo(0, 0);
            
            for (let s = 1; s <= tent.segments; s++) {
                const progress = s / tent.segments;
                const segmentAngle = tent.angle + waveOffset * 0.4 * progress + this.angerLevel * 0.3;
                const segmentDist = (tent.length / tent.segments) * s * pulse;
                const wave = Math.sin(progress * Math.PI * 3 + this.breatheTime * 2) * this.r * 0.3;
                
                const px = Math.cos(segmentAngle) * segmentDist + Math.cos(segmentAngle + Math.PI/2) * wave;
                const py = Math.sin(segmentAngle) * segmentDist + Math.sin(segmentAngle + Math.PI/2) * wave;
                ctx.lineTo(px, py);
            }
            ctx.stroke();
            
            // Tentacle weapon spikes
            const tipAngle = tent.angle + waveOffset * 0.4;
            const tipX = Math.cos(tipAngle) * tent.length * pulse;
            const tipY = Math.sin(tipAngle) * tent.length * pulse;
            
            ctx.fillStyle = this.colors.shell;
            ctx.shadowBlur = 25;
            for (let spike = 0; spike < 4; spike++) {
                const spikeAngle = tipAngle + (spike - 1.5) * 0.3;
                const spikeLen = this.r * 0.35;
                ctx.beginPath();
                ctx.moveTo(tipX, tipY);
                ctx.lineTo(
                    tipX + Math.cos(spikeAngle) * spikeLen,
                    tipY + Math.sin(spikeAngle) * spikeLen
                );
                ctx.lineTo(tipX, tipY);
                ctx.fill();
            }
        });
        
        // Draw armored carapace
        ctx.lineWidth = SHIP_SIZE / 5;
        ctx.shadowBlur = 15;
        
        this.carapace.forEach(segment => {
            const startAngle = segment.angle - 0.1;
            const endAngle = segment.angle + 0.1;
            
            // Outer armored layer
            ctx.strokeStyle = this.colors.shell;
            ctx.beginPath();
            ctx.arc(0, 0, segment.outerR * pulse * angerPulse, startAngle, endAngle);
            ctx.stroke();
            
            // Inner layer
            ctx.strokeStyle = this.colors.body;
            ctx.lineWidth = SHIP_SIZE / 6;
            ctx.beginPath();
            ctx.arc(0, 0, segment.innerR * pulse, startAngle, endAngle);
            ctx.stroke();
            
            // Defensive spikes
            const spikeX = Math.cos(segment.angle) * segment.outerR * pulse * angerPulse;
            const spikeY = Math.sin(segment.angle) * segment.outerR * pulse * angerPulse;
            const spikeEndX = Math.cos(segment.angle) * (segment.outerR + segment.spikeLength) * pulse * angerPulse;
            const spikeEndY = Math.sin(segment.angle) * (segment.outerR + segment.spikeLength) * pulse * angerPulse;
            
            ctx.strokeStyle = this.colors.shell;
            ctx.lineWidth = SHIP_SIZE / 8;
            ctx.beginPath();
            ctx.moveTo(spikeX, spikeY);
            ctx.lineTo(spikeEndX, spikeEndY);
            ctx.stroke();
        });
        
        ctx.lineWidth = SHIP_SIZE / 5;
        
        // Main body mass
        ctx.fillStyle = this.colors.body;
        ctx.strokeStyle = this.colors.shell;
        ctx.shadowBlur = 30;
        ctx.shadowColor = this.colors.core;
        
        ctx.beginPath();
        ctx.arc(0, 0, this.r * 0.7 * pulse * breathe, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Organic body ridges
        ctx.strokeStyle = this.colors.shell;
        ctx.lineWidth = SHIP_SIZE / 7;
        for (let i = 0; i < 6; i++) {
            const ridgeR = this.r * (0.2 + i * 0.08) * pulse;
            ctx.beginPath();
            ctx.arc(0, 0, ridgeR, 0, Math.PI * 2);
            ctx.stroke();
        }
        
        // Pulsing energy veins (show anger/damage)
        const veinIntensity = 0.3 + this.angerLevel * 0.7;
        ctx.strokeStyle = `rgba(255, 0, 0, ${veinIntensity})`;
        ctx.lineWidth = SHIP_SIZE / 10;
        ctx.shadowBlur = 25;
        ctx.shadowColor = "#ff0000";
        
        this.veins.forEach(vein => {
            const veinPulse = Math.sin(this.breatheTime * 2 + vein.pulseOffset) * 0.5 + 0.5;
            ctx.globalAlpha = veinPulse * veinIntensity;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(
                Math.cos(vein.angle) * this.r * 0.6,
                Math.sin(vein.angle) * this.r * 0.6
            );
            ctx.stroke();
        });
        ctx.globalAlpha = 1;
        
        // Central energy core (heart)
        const coreSize = this.r * 0.35 * pulse * breathe * angerPulse;
        ctx.shadowBlur = 40;
        ctx.shadowColor = this.colors.core;
        ctx.fillStyle = this.colors.core;
        ctx.beginPath();
        ctx.arc(0, 0, coreSize, 0, Math.PI * 2);
        ctx.fill();
        
        // Core layers
        ctx.fillStyle = "#ff8888";
        ctx.beginPath();
        ctx.arc(0, 0, coreSize * 0.6, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.shadowBlur = 30;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 0, coreSize * 0.3, 0, Math.PI * 2);
        ctx.fill();
        
        // Multiple alien eyes
        this.eyes.forEach(eye => {
            const blink = Math.sin(this.breatheTime * 3 + eye.blinkPhase) > 0.9 ? 0.3 : 1;
            const eyeX = Math.cos(eye.angle) * eye.dist * pulse;
            const eyeY = Math.sin(eye.angle) * eye.dist * pulse;
            
            // Eye socket
            ctx.shadowBlur = 20;
            ctx.fillStyle = "#000000";
            ctx.beginPath();
            ctx.arc(eyeX, eyeY, eye.size * breathe * blink, 0, Math.PI * 2);
            ctx.fill();
            
            if (blink > 0.5) {
                // Glowing iris
                ctx.shadowBlur = 25;
                ctx.shadowColor = this.colors.eye;
                ctx.fillStyle = this.colors.eye;
                ctx.beginPath();
                ctx.arc(eyeX, eyeY, eye.size * 0.6 * breathe, 0, Math.PI * 2);
                ctx.fill();
                
                // Pupil tracking player
                let pupilOffsetX = 0, pupilOffsetY = 0;
                if (state.ship && !state.ship.dead) {
                    const toShipX = state.ship.x - this.x;
                    const toShipY = state.ship.y - this.y;
                    const toShipDist = Math.sqrt(toShipX * toShipX + toShipY * toShipY);
                    pupilOffsetX = (toShipX / toShipDist) * eye.size * 0.2;
                    pupilOffsetY = (toShipY / toShipDist) * eye.size * 0.2;
                }
                
                ctx.shadowBlur = 20;
                ctx.fillStyle = "#ffffff";
                ctx.beginPath();
                ctx.arc(eyeX + pupilOffsetX, eyeY + pupilOffsetY, eye.size * 0.25, 0, Math.PI * 2);
                ctx.fill();
            }
        });
        
        // Weapon ports (charging indicators)
        this.weaponPorts.forEach(port => {
            const portX = Math.cos(port.angle) * port.dist * pulse;
            const portY = Math.sin(port.angle) * port.dist * pulse;
            
            ctx.shadowBlur = 20 * port.charge;
            ctx.shadowColor = this.colors.weapon;
            ctx.fillStyle = `rgba(255, 0, 255, ${port.charge * 0.8})`;
            ctx.beginPath();
            ctx.arc(portX, portY, this.r * 0.12 * (0.5 + port.charge * 0.5), 0, Math.PI * 2);
            ctx.fill();
            
            if (port.charge > 0.7) {
                ctx.strokeStyle = this.colors.weapon;
                ctx.lineWidth = SHIP_SIZE / 12;
                ctx.beginPath();
                ctx.arc(portX, portY, this.r * 0.18, 0, Math.PI * 2);
                ctx.stroke();
            }
        });
        
        ctx.restore();
        
        // Shield (outside rotation)
        if (this.shieldActive) {
            ctx.shadowBlur = 30;
            ctx.shadowColor = this.colors.weapon;
            ctx.strokeStyle = this.colors.weapon;
            ctx.lineWidth = SHIP_SIZE / 4;
            
            for (let i = 0; i < this.shields; i++) {
                const angle = this.shieldAngle + (i * Math.PI * 2 / this.shields);
                const arcStart = angle - 0.4;
                const arcEnd = angle + 0.4;
                
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.r * 1.4 * pulse, arcStart, arcEnd);
                ctx.stroke();
                
                // Shield energy nodes
                ctx.fillStyle = this.colors.weapon;
                ctx.shadowBlur = 25;
                ctx.beginPath();
                ctx.arc(
                    this.x + Math.cos(angle) * this.r * 1.4 * pulse,
                    this.y + Math.sin(angle) * this.r * 1.4 * pulse,
                    this.r * 0.1,
                    0, Math.PI * 2
                );
                ctx.fill();
            }
        }
        
        // Health bar
        const barWidth = this.r * 2.5;
        const barHeight = 10;
        const barY = this.y - this.r * 1.8;
        
        ctx.shadowBlur = 0;
        ctx.fillStyle = "rgba(0, 0, 0, 0.8)";
        ctx.fillRect(this.x - barWidth/2, barY, barWidth, barHeight);
        
        const healthPercent = this.health / this.maxHealth;
        ctx.fillStyle = healthPercent > 0.5 ? "#00ff00" : healthPercent > 0.25 ? "#ffff00" : "#ff0000";
        ctx.fillRect(this.x - barWidth/2, barY, barWidth * healthPercent, barHeight);
        
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.strokeRect(this.x - barWidth/2, barY, barWidth, barHeight);
        
        ctx.shadowBlur = 0;
    }
}



        class Particle {
            constructor(x, y, type = 'star') {
                this.x = x;
                this.y = y;
                this.type = type;
                
                switch(type) {
                    case 'explosion':
                        this.xv = (Math.random() - 0.5) * 200;
                        this.yv = (Math.random() - 0.5) * 200;
                        this.life = 1.0;
                        this.size = Math.random() * 4 + 2;
                        this.color = ['#ff0000', '#ff6600', '#ffff00', '#ffffff'][Math.floor(Math.random() * 4)];
                        break;
                    case 'spark':
                        const angle = Math.random() * Math.PI * 2;
                        const speed = 150 + Math.random() * 100;
                        this.xv = Math.cos(angle) * speed;
                        this.yv = Math.sin(angle) * speed;
                        this.life = 0.6;
                        this.size = Math.random() * 2 + 1;
                        this.color = '#00ffff';
                        break;
                    case 'star':
                        this.xv = (Math.random() - 0.5) * 150;
                        this.yv = (Math.random() - 0.5) * 150;
                        this.life = 1.2;
                        this.size = Math.random() * 3 + 2;
                        this.color = '#ffff00';
                        this.rotation = Math.random() * Math.PI * 2;
                        this.rotSpeed = (Math.random() - 0.5) * 10;
                        break;
                    default:
                        this.xv = (Math.random() - 0.5) * 100;
                        this.yv = (Math.random() - 0.5) * 100;
                        this.life = 1.0;
                        this.size = Math.random() * 2 + 1;
                        this.color = '#ffffff';
                }
                this.fadeSpeed = 1.5;
            }

            update(dt) {
                this.x += this.xv * dt;
                this.y += this.yv * dt;
                this.life -= dt * this.fadeSpeed;
                
                if (this.type === 'star') {
                    this.rotation += this.rotSpeed * dt;
                }
                if (this.type === 'explosion') {
                    this.yv += 50 * dt;
                }
            }

            draw(ctx) {
                const alpha = Math.max(0, this.life);
                
                if (this.type === 'star') {
                    ctx.save();
                    ctx.translate(this.x, this.y);
                    ctx.rotate(this.rotation);
                    ctx.shadowBlur = 10;
                    ctx.shadowColor = this.color;
                    ctx.fillStyle = `rgba(255, 255, 0, ${alpha})`;
                    
                    ctx.beginPath();
                    for (let i = 0; i < 4; i++) {
                        const angle = (i * Math.PI / 2);
                        const outerX = Math.cos(angle) * this.size;
                        const outerY = Math.sin(angle) * this.size;
                        const innerX = Math.cos(angle + Math.PI / 4) * (this.size * 0.4);
                        const innerY = Math.sin(angle + Math.PI / 4) * (this.size * 0.4);
                        if (i === 0) ctx.moveTo(outerX, outerY);
                        else ctx.lineTo(outerX, outerY);
                        ctx.lineTo(innerX, innerY);
                    }
                    ctx.closePath();
                    ctx.fill();
                    ctx.shadowBlur = 0;
                    ctx.restore();
                } else {
                    ctx.shadowBlur = 15;
                    ctx.shadowColor = this.color;
                    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
                    ctx.beginPath();
                    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.shadowBlur = 0;
                }
            }
        }
      class PowerUp {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.r = 15;
        this.type = type || this.randomType();
        this.life = 10;
        this.pulsePhase = 0;
        this.rotation = 0;
        this.xv = (Math.random() - 0.5) * 20;
        this.yv = (Math.random() - 0.5) * 20;
        
        const colors = {
            'rapid': { primary: '#00ffff', secondary: '#0088ff', glow: '#44ffff' },
            'spread': { primary: '#ff00ff', secondary: '#ff0088', glow: '#ff44ff' },
            'shield': { primary: '#00ff00', secondary: '#00ff88', glow: '#44ff44' },
            'speed': { primary: '#ffff00', secondary: '#ffaa00', glow: '#ffff44' },
            'life': { primary: '#ff0080', secondary: '#ff0044', glow: '#ff44aa' }
        };
        this.colors = colors[this.type];
        
        // Type-specific visual elements
        this.rotationSpeed = this.type === 'rapid' ? 8 : this.type === 'speed' ? 10 : 3;
        this.orbitParticles = [];
        
        // Create orbiting particles
        const particleCount = this.type === 'rapid' ? 8 : this.type === 'spread' ? 5 : 6;
        for (let i = 0; i < particleCount; i++) {
            this.orbitParticles.push({
                angle: (i / particleCount) * Math.PI * 2,
                speed: this.type === 'speed' ? 5 : 3
            });
        }
    }
    
    randomType() {
        const types = ['rapid', 'spread', 'shield', 'speed', 'life'];
        const weights = [30, 25, 20, 20, 5];
        const total = weights.reduce((a, b) => a + b);
        let random = Math.random() * total;
        
        for (let i = 0; i < types.length; i++) {
            if (random < weights[i]) return types[i];
            random -= weights[i];
        }
        return types[0];
    }
    
    update(dt) {
        this.x += this.xv * dt;
        this.y += this.yv * dt;
        this.pulsePhase += dt * 3;
        this.rotation += dt * this.rotationSpeed;
        this.life -= dt;
        
        // Update orbit particles
        this.orbitParticles.forEach(p => {
            p.angle += p.speed * dt;
        });
        
        if (this.x < 0 - this.r) this.x = width + this.r;
        else if (this.x > width + this.r) this.x = 0 - this.r;
        if (this.y < 0 - this.r) this.y = height + this.r;
        else if (this.y > height + this.r) this.y = 0 - this.r;
    }
    
    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        
        const pulse = Math.sin(this.pulsePhase) * 0.15 + 0.85;
        const fadeOut = Math.min(1, this.life / 2);
        ctx.globalAlpha = fadeOut;
        
        // Outer glow ring
        ctx.shadowBlur = 30;
        ctx.shadowColor = this.colors.glow;
        ctx.strokeStyle = this.colors.primary;
        ctx.lineWidth = this.r / 8;
        ctx.globalAlpha = fadeOut * 0.4;
        ctx.beginPath();
        ctx.arc(0, 0, this.r * 1.5 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        
        ctx.globalAlpha = fadeOut;
        
        // Draw orbiting particles
        ctx.shadowBlur = 15;
        this.orbitParticles.forEach(p => {
            const px = Math.cos(p.angle) * this.r * 1.2;
            const py = Math.sin(p.angle) * this.r * 1.2;
            
            ctx.fillStyle = this.colors.secondary;
            ctx.beginPath();
            ctx.arc(px, py, this.r * 0.15, 0, Math.PI * 2);
            ctx.fill();
        });
        
        // Type-specific design
        ctx.rotate(this.rotation);
        
        switch(this.type) {
            case 'rapid':
                this.drawRapidFire(ctx, pulse);
                break;
            case 'spread':
                this.drawSpreadShot(ctx, pulse);
                break;
            case 'shield':
                this.drawShield(ctx, pulse);
                break;
            case 'speed':
                this.drawSpeed(ctx, pulse);
                break;
            case 'life':
                this.drawLife(ctx, pulse);
                break;
        }
        
        ctx.restore();
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
    }
    
    drawRapidFire(ctx, pulse) {
        // Spinning barrel design with multiple projectiles
        ctx.shadowBlur = 20;
        ctx.shadowColor = this.colors.primary;
        
        // Central core (gun barrel)
        ctx.fillStyle = this.colors.primary;
        ctx.fillRect(-this.r * 0.3, -this.r * 0.8, this.r * 0.6, this.r * 1.6);
        
        // Muzzle flash lines (3 parallel streams)
        ctx.strokeStyle = this.colors.glow;
        ctx.lineWidth = this.r / 5;
        ctx.lineCap = "round";
        
        for (let i = -1; i <= 1; i++) {
            ctx.beginPath();
            ctx.moveTo(i * this.r * 0.25, -this.r * 0.9);
            ctx.lineTo(i * this.r * 0.25, -this.r * 1.5);
            ctx.stroke();
        }
        
        // Multiple bullet chambers (rotating)
        const chambers = 6;
        ctx.fillStyle = this.colors.secondary;
        for (let i = 0; i < chambers; i++) {
            const angle = (i / chambers) * Math.PI * 2;
            const cx = Math.cos(angle) * this.r * 0.5;
            const cy = Math.sin(angle) * this.r * 0.5;
            ctx.beginPath();
            ctx.arc(cx, cy, this.r * 0.2, 0, Math.PI * 2);
            ctx.fill();
        }
        
        // Bright center
        ctx.shadowBlur = 25;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 0, this.r * 0.25, 0, Math.PI * 2);
        ctx.fill();
    }
    
    drawSpreadShot(ctx, pulse) {
        // Fan/burst pattern with multiple directional barrels
        ctx.shadowBlur = 20;
        ctx.shadowColor = this.colors.primary;
        ctx.strokeStyle = this.colors.primary;
        ctx.lineWidth = this.r / 4;
        ctx.lineCap = "round";
        
        // 5 directional barrels forming a spread
        const angles = [-0.6, -0.3, 0, 0.3, 0.6];
        angles.forEach(angle => {
            ctx.save();
            ctx.rotate(angle);
            
            // Barrel
            ctx.fillStyle = this.colors.primary;
            ctx.beginPath();
            ctx.moveTo(-this.r * 0.15, 0);
            ctx.lineTo(-this.r * 0.15, -this.r * 0.8);
            ctx.lineTo(this.r * 0.15, -this.r * 0.8);
            ctx.lineTo(this.r * 0.15, 0);
            ctx.fill();
            
            // Projectile tip
            ctx.fillStyle = this.colors.glow;
            ctx.beginPath();
            ctx.arc(0, -this.r * 1.0, this.r * 0.15, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.restore();
        });
        
        // Central hub
        ctx.fillStyle = this.colors.secondary;
        ctx.beginPath();
        ctx.arc(0, 0, this.r * 0.4, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.shadowBlur = 25;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 0, this.r * 0.2, 0, Math.PI * 2);
        ctx.fill();
    }
    
    drawShield(ctx, pulse) {
        // Hexagonal energy shield
        ctx.shadowBlur = 25;
        ctx.shadowColor = this.colors.primary;
        
        // Outer hexagon shield
        ctx.strokeStyle = this.colors.primary;
        ctx.lineWidth = this.r / 4;
        ctx.lineJoin = "round";
        
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
            const px = Math.cos(angle) * this.r * 0.9;
            const py = Math.sin(angle) * this.r * 0.9;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
        
        // Inner hexagon
        ctx.strokeStyle = this.colors.secondary;
        ctx.lineWidth = this.r / 6;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
            const px = Math.cos(angle) * this.r * 0.5;
            const py = Math.sin(angle) * this.r * 0.5;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
        
        // Energy nodes at vertices
        ctx.fillStyle = this.colors.glow;
        for (let i = 0; i < 6; i++) {
            const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
            const px = Math.cos(angle) * this.r * 0.9;
            const py = Math.sin(angle) * this.r * 0.9;
            ctx.beginPath();
            ctx.arc(px, py, this.r * 0.15, 0, Math.PI * 2);
            ctx.fill();
        }
        
        // Central core
        ctx.shadowBlur = 25;
        ctx.fillStyle = this.colors.primary;
        ctx.beginPath();
        ctx.arc(0, 0, this.r * 0.3 * pulse, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 0, this.r * 0.15, 0, Math.PI * 2);
        ctx.fill();
    }
    
    drawSpeed(ctx, pulse) {
        // Rocket/engine booster with flame trails
        ctx.shadowBlur = 20;
        ctx.shadowColor = this.colors.primary;
        
        // Main thruster body (sleek arrow shape)
        ctx.fillStyle = this.colors.primary;
        ctx.beginPath();
        ctx.moveTo(0, -this.r * 1.0); // Tip
        ctx.lineTo(-this.r * 0.4, this.r * 0.3);
        ctx.lineTo(-this.r * 0.2, this.r * 0.3);
        ctx.lineTo(-this.r * 0.2, this.r * 0.6);
        ctx.lineTo(this.r * 0.2, this.r * 0.6);
        ctx.lineTo(this.r * 0.2, this.r * 0.3);
        ctx.lineTo(this.r * 0.4, this.r * 0.3);
        ctx.closePath();
        ctx.fill();
        
        // Engine flames (animated)
        const flameHeight = this.r * (1.0 + Math.sin(this.pulsePhase * 4) * 0.3);
        
        ctx.fillStyle = this.colors.glow;
        ctx.shadowBlur = 30;
        ctx.beginPath();
        ctx.moveTo(-this.r * 0.15, this.r * 0.6);
        ctx.lineTo(0, this.r * 0.6 + flameHeight);
        ctx.lineTo(this.r * 0.15, this.r * 0.6);
        ctx.fill();
        
        // Secondary flame layer
        ctx.fillStyle = "#ffffff";
        ctx.shadowBlur = 25;
        ctx.beginPath();
        ctx.moveTo(-this.r * 0.1, this.r * 0.6);
        ctx.lineTo(0, this.r * 0.6 + flameHeight * 0.6);
        ctx.lineTo(this.r * 0.1, this.r * 0.6);
        ctx.fill();
        
        // Wing fins
        ctx.fillStyle = this.colors.secondary;
        ctx.beginPath();
        ctx.moveTo(-this.r * 0.4, this.r * 0.3);
        ctx.lineTo(-this.r * 0.7, 0);
        ctx.lineTo(-this.r * 0.4, -this.r * 0.2);
        ctx.fill();
        
        ctx.beginPath();
        ctx.moveTo(this.r * 0.4, this.r * 0.3);
        ctx.lineTo(this.r * 0.7, 0);
        ctx.lineTo(this.r * 0.4, -this.r * 0.2);
        ctx.fill();
        
        // Cockpit/core
        ctx.shadowBlur = 25;
        ctx.fillStyle = this.colors.primary;
        ctx.beginPath();
        ctx.arc(0, 0, this.r * 0.25, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 0, this.r * 0.12, 0, Math.PI * 2);
        ctx.fill();
    }
    
    drawLife(ctx, pulse) {
        // Medical cross / health capsule
        ctx.shadowBlur = 25;
        ctx.shadowColor = this.colors.primary;
        
        // Outer capsule container
        ctx.strokeStyle = this.colors.primary;
        ctx.lineWidth = this.r / 4;
        ctx.beginPath();
        ctx.arc(0, -this.r * 0.3, this.r * 0.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, this.r * 0.3, this.r * 0.5, 0, Math.PI * 2);
        ctx.stroke();
        
        ctx.fillRect(-this.r * 0.5, -this.r * 0.3, this.r, this.r * 0.6);
        ctx.strokeRect(-this.r * 0.5, -this.r * 0.3, this.r, this.r * 0.6);
        
        // Medical cross symbol
        const crossSize = this.r * 0.6;
        const crossThickness = this.r * 0.25;
        
        ctx.fillStyle = "#ffffff";
        ctx.shadowBlur = 20;
        ctx.shadowColor = "#ffffff";
        
        // Vertical bar
        ctx.fillRect(-crossThickness / 2, -crossSize / 2, crossThickness, crossSize);
        
        // Horizontal bar
        ctx.fillRect(-crossSize / 2, -crossThickness / 2, crossSize, crossThickness);
        
        // Pulsing heart effect in center
        const heartPulse = Math.sin(this.pulsePhase * 4) * 0.2 + 0.8;
        ctx.fillStyle = this.colors.glow;
        ctx.shadowBlur = 30;
        ctx.beginPath();
        ctx.arc(0, 0, this.r * 0.15 * heartPulse, 0, Math.PI * 2);
        ctx.fill();
    }
}



        /**
         * FUNCTIONS
         */
        function createAsteroids() {
            state.asteroids = [];
            let num = 3 + state.level;
            for (let i = 0; i < num; i++) {
                let x, y;
                do {
                    x = Math.floor(Math.random() * width);
                    y = Math.floor(Math.random() * height);
                } while (distBetweenPoints(width / 2, height / 2, x, y) < SHIP_SIZE * 2 + 100);
                state.asteroids.push(new Asteroid(x, y, Math.ceil(SHIP_SIZE * 2)));
            }
        }

        function createElites() {
            let num = 2 + Math.floor(state.level / 2);
            for (let i = 0; i < num; i++) {
                let x, y;
                do {
                    x = Math.floor(Math.random() * width);
                    y = Math.floor(Math.random() * height);
                } while (distBetweenPoints(state.ship.x, state.ship.y, x, y) < SHIP_SIZE * 2 + 150);
                state.asteroids.push(new Elite(x, y, Math.ceil(SHIP_SIZE * 2.5)));
            }
        }

        function createBosses() {
            state.bosses = [];
            let num = 1;
            for (let i = 0; i < num; i++) {
                let x, y;
                do {
                    x = Math.floor(Math.random() * width);
                    y = Math.floor(Math.random() * height);
                } while (distBetweenPoints(state.ship.x, state.ship.y, x, y) < SHIP_SIZE * 2 + 200);
                state.bosses.push(new Boss(x, y));
            }
        }

        function shootLaser() {
            if (state.ship.dead || state.bullets.length >= LASER_MAX) return;
            
            const noseX = state.ship.x + 4/3 * state.ship.r * Math.cos(state.ship.a);
            const noseY = state.ship.y - 4/3 * state.ship.r * Math.sin(state.ship.a);
            
            if (state.ship.spreadShot) {
                state.bullets.push(new Bullet(noseX, noseY, state.ship.a));
                state.bullets.push(new Bullet(noseX, noseY, state.ship.a + 0.2));
                state.bullets.push(new Bullet(noseX, noseY, state.ship.a - 0.2));
            } else {
                state.bullets.push(new Bullet(noseX, noseY, state.ship.a));
            }
            AudioSys.shoot();
        }

        function explode(x, y, nParticles = 10) {
            AudioSys.explode();
            let particleTypes = ['star', 'explosion', 'spark'];
            const randomType = particleTypes[Math.floor(Math.random() * particleTypes.length)];
            for(let i=0; i<nParticles; i++) {
                state.particles.push(new Particle(x, y, randomType));
            }
        }

        function distBetweenPoints(x1, y1, x2, y2) {
            return Math.sqrt((x2 - x1)**2 + (y2 - y1)**2);
        }

        function spawnPowerUp(x, y, type) {
            state.powerUps.push(new PowerUp(x, y, type));
        }
        
        function collectPowerUp(powerUp) {
            AudioSys.playTone(880, 'sine', 0.2, 0.15);
            
            for (let i = 0; i < 10; i++) {
                state.particles.push(new Particle(powerUp.x, powerUp.y, 'star'));
            }
            
            switch(powerUp.type) {
                case 'rapid':
                    state.ship.rapidFire = true;
                    const oldMax = LASER_MAX;
                    LASER_MAX = 30;
                    setTimeout(() => {
                        state.ship.rapidFire = false;
                        LASER_MAX = oldMax;
                    }, 5000);
                    showPowerUpText('RAPID FIRE!', powerUp.color);
                    break;
                case 'spread':
                    state.ship.spreadShot = true;
                    setTimeout(() => {
                        state.ship.spreadShot = false;
                    }, 8000);
                    showPowerUpText('SPREAD SHOT!', powerUp.color);
                    break;
                case 'shield':
                    state.ship.invulnerable = 5;
                    showPowerUpText('SHIELD!', powerUp.color);
                    break;
                case 'speed':
                    const oldThrust = SHIP_THRUST;
                    SHIP_THRUST *= 2;
                    setTimeout(() => {
                        SHIP_THRUST = oldThrust;
                    }, 7000);
                    showPowerUpText('SPEED BOOST!', powerUp.color);
                    break;
                case 'life':
                    state.lives++;
                    document.getElementById('lives-display').innerText = 'LIVES: ' + state.lives;
                    showPowerUpText('EXTRA LIFE!', powerUp.color);
                    break;
            }
        }
        
        function showPowerUpText(text, color) {
            const div = document.createElement('div');
            div.style.position = 'fixed';
            div.style.top = '50%';
            div.style.left = '50%';
            div.style.transform = 'translate(-50%, -50%)';
            div.style.fontSize = '48px';
            div.style.fontWeight = 'bold';
            div.style.color = color;
            div.style.textShadow = `0 0 20px ${color}`;
            div.style.zIndex = '1000';
            div.style.pointerEvents = 'none';
            div.innerText = text;
            document.body.appendChild(div);
            
            setTimeout(() => {
                div.style.transition = 'opacity 0.5s';
                div.style.opacity = '0';
                setTimeout(() => div.remove(), 500);
            }, 1500);
        }

        function checkCollisions() {
            for (let i = state.asteroids.length - 1; i >= 0; i--) {
                const a = state.asteroids[i];
                for (let j = state.bullets.length - 1; j >= 0; j--) {
                    const b = state.bullets[j];
                    
                    if (distBetweenPoints(a.x, a.y, b.x, b.y) < a.r) {
                        state.bullets.splice(j, 1);
                        
                        if (a instanceof Elite) {
                            a.health -= b.damage;
                            for (let k = 0; k < 3; k++) {
                                state.particles.push(new Particle(b.x, b.y, 'spark'));
                            }
                            if (a.health <= 0) {
                                explode(a.x, a.y, 20);
                                state.asteroids.splice(i, 1);
                                state.score += 500;
                                if (Math.random() < 0.5) {
                                    spawnPowerUp(a.x, a.y);
                                }
                                document.getElementById('score-display').innerText = 'SCORE: ' + state.score;
                            }
                        } else {
                            explode(a.x, a.y);
                            const r = a.r;
                            state.asteroids.splice(i, 1);
                            state.score += (r > SHIP_SIZE) ? 20 : (r > SHIP_SIZE/2) ? 50 : 100;
                            document.getElementById('score-display').innerText = 'SCORE: ' + state.score;
                            if (r > SHIP_SIZE) {
                                const nextSize = r / 2;
                                state.asteroids.push(new Asteroid(a.x, a.y, nextSize));
                                state.asteroids.push(new Asteroid(a.x, a.y, nextSize));
                            }
                        }
                        break;
                    }
                }
            }

            for (let i = state.bosses.length - 1; i >= 0; i--) {
                const boss = state.bosses[i];
                for (let j = state.bullets.length - 1; j >= 0; j--) {
                    const b = state.bullets[j];
                    if (distBetweenPoints(b.x, b.y, boss.x, boss.y) < boss.r) {
                        boss.health -= b.damage;
                        state.bullets.splice(j, 1);
                        for (let k = 0; k < 5; k++) {
                            state.particles.push(new Particle(b.x, b.y, 'spark'));
                        }
                        if (boss.health <= 0) {
                            explode(boss.x, boss.y, 50);
                            state.score += 5000;
                            state.bosses.splice(i, 1);
                            spawnPowerUp(boss.x, boss.y);
                            document.getElementById('score-display').innerText = 'SCORE: ' + state.score;
                        }
                        break;
                    }
                }
            }

            if (!state.ship.dead && state.ship.invulnerable <= 0) {
                for (let i = 0; i < state.asteroids.length; i++) {
                    const a = state.asteroids[i];
                    if (distBetweenPoints(state.ship.x, state.ship.y, a.x, a.y) < state.ship.r + a.r) {
                        explode(state.ship.x, state.ship.y, 30);
                        killShip();
                        break;
                    }
                }
            }

            if (!state.ship.dead && state.ship.invulnerable <= 0) {
                for (let i = 0; i < state.bosses.length; i++) {
                    const boss = state.bosses[i];
                    if (distBetweenPoints(state.ship.x, state.ship.y, boss.x, boss.y) < state.ship.r + boss.r) {
                        explode(state.ship.x, state.ship.y, 30);
                        killShip();
                        break;
                    }
                }
            }
            
            if (!state.ship.dead && state.ship.invulnerable <= 0) {
                for (let i = state.bossProjectiles.length - 1; i >= 0; i--) {
                    const proj = state.bossProjectiles[i];
                    if (distBetweenPoints(state.ship.x, state.ship.y, proj.x, proj.y) < state.ship.r + proj.r) {
                        explode(state.ship.x, state.ship.y, 15);
                        state.bossProjectiles.splice(i, 1);
                        killShip();
                        break;
                    }
                }
            }
            
            if (!state.ship.dead) {
                for (let i = state.powerUps.length - 1; i >= 0; i--) {
                    const p = state.powerUps[i];
                    if (distBetweenPoints(state.ship.x, state.ship.y, p.x, p.y) < state.ship.r + p.r) {
                        collectPowerUp(p);
                        state.powerUps.splice(i, 1);
                    }
                }
            }
        }

        function killShip() {
            state.ship.dead = true;
            state.lives--;
            document.getElementById('lives-display').innerText = 'LIVES: ' + state.lives;
            
            if (state.lives <= 0) {
                setTimeout(() => {
                    setGameOver();
                }, 1000);
            } else {
                setTimeout(() => {
                    resetShip();
                }, 1000);
            }
        }

        function resetShip() {
            state.ship = new Ship();
        }

        function nextLevel() {
            state.level++;
            document.getElementById('level-display').innerText = 'LEVEL: ' + state.level;
            createAsteroids();
            createElites();
            if (state.level % 3 === 0) {
                createBosses();
            }
            LASER_MAX += 1;
        }

        function loop(timestamp) {
            if (state.screen !== 'PLAYING') return;

            const dt = (timestamp - lastTime) / 1000;
            lastTime = timestamp;

            ctx.fillStyle = 'black';
            ctx.fillRect(0, 0, width, height);

            if (!state.ship.dead) {
                state.ship.update(dt);
                state.ship.draw(ctx);
            }

            if (state.asteroids.length === 0 && state.bosses.length === 0) {
                nextLevel();
            }

            state.asteroids.forEach(a => {
                a.update(dt);
                a.draw(ctx);
            });

            for (let i = state.bullets.length - 1; i >= 0; i--) {
                state.bullets[i].update(dt);
                state.bullets[i].draw(ctx);
                if (state.bullets[i].dist > width * LASER_DIST) {
                    state.bullets.splice(i, 1);
                }
            }

            for (let i = state.particles.length - 1; i >= 0; i--) {
                const p = state.particles[i];
                p.update(dt);
                p.draw(ctx);
                if (p.life <= 0) state.particles.splice(i, 1);
            }
            
            for (let i = state.powerUps.length - 1; i >= 0; i--) {
                const p = state.powerUps[i];
                p.update(dt);
                p.draw(ctx);
                if (p.life <= 0) state.powerUps.splice(i, 1);
            }
            
            for (let i = state.bossProjectiles.length - 1; i >= 0; i--) {
                const proj = state.bossProjectiles[i];
                proj.x += proj.xv * dt;
                proj.y += proj.yv * dt;
                proj.life -= dt;
                proj.pulsePhase += dt * 5;
                
                if (proj.x < 0) proj.x = width;
                else if (proj.x > width) proj.x = 0;
                if (proj.y < 0) proj.y = height;
                else if (proj.y > height) proj.y = 0;
                
                const pulse = 0.8 + Math.sin(proj.pulsePhase) * 0.2;
                ctx.shadowBlur = 20;
                ctx.shadowColor = proj.color;
                ctx.fillStyle = proj.color;
                ctx.beginPath();
                ctx.arc(proj.x, proj.y, proj.r * pulse, 0, Math.PI * 2);
                ctx.fill();
                
                ctx.shadowBlur = 10;
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(proj.x, proj.y, proj.r * 0.5 * pulse, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;
                
                if (proj.life <= 0) state.bossProjectiles.splice(i, 1);
            }
            
            state.bosses.forEach(boss => {
                boss.update(dt);
                boss.draw(ctx);
            });

            checkCollisions();
            animationId = requestAnimationFrame(loop);
        }

        const startBtn = document.getElementById('start-btn');
        const restartBtn = document.getElementById('restart-btn');
        const startScreen = document.getElementById('start-screen');
        const gameOverScreen = document.getElementById('game-over-screen');

        function startGame() {
           gameOverAudio.pause();
            gameOverAudio.currentTime = 0;
            AudioSys.init();
            bgmAudio.play();
            state.screen = 'PLAYING';
            state.score = 0;
            state.lives = 3;
            state.level = 1;
            state.bullets = [];
            state.particles = [];
            state.powerUps = [];
            state.bosses = [];
            state.bossProjectiles = [];
            
            document.getElementById('score-display').innerText = 'SCORE: 0';
            document.getElementById('lives-display').innerText = 'LIVES: 3';
            document.getElementById('level-display').innerText = 'LEVEL: 1';
            
            startScreen.classList.add('hidden');
            gameOverScreen.classList.add('hidden');
            
            resetShip();
            createAsteroids();
            createElites();
            
            lastTime = performance.now();
            if (animationId) cancelAnimationFrame(animationId);
            loop(lastTime);
        }

        function setGameOver() {
            state.screen = 'GAMEOVER';
            bgmAudio.pause();
            bgmAudio.currentTime = 0;
            gameOverAudio.play();
            document.getElementById('final-score').innerText = state.score;
            gameOverScreen.classList.remove('hidden');
        }

        startBtn.addEventListener('click', startGame);
        restartBtn.addEventListener('click', startGame);
 