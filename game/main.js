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
                Space: false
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
            }

            update(dt) {
                if (this.dead) return;

                if (state.keys.ArrowLeft) this.a += TURN_SPEED / 180 * Math.PI * dt;
                if (state.keys.ArrowRight) this.a -= TURN_SPEED / 180 * Math.PI * dt;

                this.thrusting = state.keys.ArrowUp;
                if (this.thrusting) {
                    this.thrust.x += SHIP_THRUST * Math.cos(this.a) * dt;
                    this.thrust.y -= SHIP_THRUST * Math.sin(this.a) * dt;
                    AudioSys.thrust();
                } else {
                    this.thrust.x -= FRICTION * this.thrust.x * dt;
                    this.thrust.y -= FRICTION * this.thrust.y * dt;
                }

                this.x += this.thrust.x;
                this.y += this.thrust.y;

                if (this.x < 0 - this.r) this.x = width + this.r;
                else if (this.x > width + this.r) this.x = 0 - this.r;
                if (this.y < 0 - this.r) this.y = height + this.r;
                else if (this.y > height + this.r) this.y = 0 - this.r;

                if (this.invulnerable > 0) {
                    this.invulnerable -= dt;
                }
            }

            draw(ctx) {
                if (this.dead) return;
                
                if (this.invulnerable > 0) {
                    this.blinkNum++;
                    if (this.blinkNum % 10 < 5) return;
                }

                ctx.shadowBlur = 20;
                ctx.shadowColor = "#00ffff";
                ctx.strokeStyle = "#00ffff";
                ctx.lineWidth = SHIP_SIZE / 8;
                ctx.lineCap = "round";
                ctx.lineJoin = "round";
                
                ctx.beginPath();
                ctx.moveTo(
                    this.x + 4/3 * this.r * Math.cos(this.a),
                    this.y - 4/3 * this.r * Math.sin(this.a)
                );
                ctx.lineTo(
                    this.x - this.r * (2/3 * Math.cos(this.a) + Math.sin(this.a)),
                    this.y + this.r * (2/3 * Math.sin(this.a) - Math.cos(this.a))
                );
                ctx.lineTo(
                    this.x - this.r * (2/3 * Math.cos(this.a) - Math.sin(this.a)),
                    this.y + this.r * (2/3 * Math.sin(this.a) + Math.cos(this.a))
                );
                ctx.closePath();
                ctx.stroke();

                if (this.thrusting) {
                    ctx.shadowColor = "#ff00ff";
                    ctx.strokeStyle = "#ff00ff";
                    ctx.beginPath();
                    ctx.moveTo(
                        this.x - this.r * (2/3 * Math.cos(this.a) + 0.5 * Math.sin(this.a)),
                        this.y + this.r * (2/3 * Math.sin(this.a) - 0.5 * Math.cos(this.a))
                    );
                    ctx.lineTo(
                        this.x - this.r * 5/3 * Math.cos(this.a),
                        this.y + this.r * 5/3 * Math.sin(this.a)
                    );
                    ctx.lineTo(
                        this.x - this.r * (2/3 * Math.cos(this.a) - 0.5 * Math.sin(this.a)),
                        this.y + this.r * (2/3 * Math.sin(this.a) + 0.5 * Math.cos(this.a))
                    );
                    ctx.stroke();
                }
                
                ctx.shadowBlur = 0;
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
                ctx.fillStyle = "white";
                ctx.beginPath();
                ctx.arc(this.x, this.y, SHIP_SIZE / 10, 0, Math.PI * 2, false);
                ctx.fill();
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
                
                const neonColors = ["#00ffff", "#ff00ff", "#00ff00", "#ffff00", "#ff0080", "#ff6600", "#0080ff", "#80ff00"];
                this.color = neonColors[Math.floor(Math.random() * neonColors.length)];
            }

            update(dt) {
                this.x += this.xv * dt;
                this.y += this.yv * dt;
                this.a += this.rotSpd * dt;

                if (this.x < 0 - this.r) this.x = width + this.r;
                else if (this.x > width + this.r) this.x = 0 - this.r;
                if (this.y < 0 - this.r) this.y = height + this.r;
                else if (this.y > height + this.r) this.y = 0 - this.r;
            }

            draw(ctx) {
                ctx.shadowBlur = 20;
                ctx.shadowColor = this.color;
                ctx.strokeStyle = this.color;
                ctx.lineWidth = SHIP_SIZE / 10;
                ctx.lineCap = "round";
                ctx.lineJoin = "round";
                
                ctx.beginPath();
                for (let i = 0; i < this.vert; i++) {
                    const angle = this.a + i * Math.PI * 2 / this.vert;
                    const px = this.x + this.r * Math.cos(angle + Math.PI/4);
                    const py = this.y + this.r * Math.sin(angle + Math.PI/4);
                    if (i === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                }
                ctx.closePath();
                ctx.stroke();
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
                
                const eliteColors = ["#ff0000", "#ff00aa", "#aa00ff", "#ff0055"];
                this.color = eliteColors[Math.floor(Math.random() * eliteColors.length)];
            }

            update(dt) {
                this.x += this.xv * dt;
                this.y += this.yv * dt;
                this.a += this.rotSpd * dt;
                this.pulsePhase += dt * 4;

                if (this.x < 0 - this.r) this.x = width + this.r;
                else if (this.x > width + this.r) this.x = 0 - this.r;
                if (this.y < 0 - this.r) this.y = height + this.r;
                else if (this.y > height + this.r) this.y = 0 - this.r;
            }

            draw(ctx) {
                ctx.lineCap = "round";
                ctx.lineJoin = "round";
                
                const pulse = 0.9 + Math.sin(this.pulsePhase) * 0.1;
                const r = this.r * pulse;
                
                const spikes = 5;
                const outerRadius = r;
                const innerRadius = r * 0.5;
                
                ctx.shadowBlur = 30;
                ctx.shadowColor = this.color;
                ctx.strokeStyle = this.color;
                ctx.lineWidth = SHIP_SIZE / 7;
                
                ctx.beginPath();
                for (let i = 0; i < spikes * 2; i++) {
                    const angle = this.a + (i * Math.PI) / spikes;
                    const radius = i % 2 === 0 ? outerRadius : innerRadius;
                    const px = this.x + radius * Math.cos(angle);
                    const py = this.y + radius * Math.sin(angle);
                    if (i === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                }
                ctx.closePath();
                ctx.stroke();
                
                ctx.shadowBlur = 15;
                ctx.strokeStyle = "#ffffff";
                ctx.lineWidth = SHIP_SIZE / 14;
                ctx.stroke();
                
                ctx.shadowBlur = 20;
                ctx.fillStyle = this.color;
                ctx.beginPath();
                ctx.arc(this.x, this.y, r * 0.2, 0, Math.PI * 2);
                ctx.fill();
                
                ctx.shadowBlur = 0;
            }
        }

        

        class Boss {

    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.r = SHIP_SIZE * 3; // Reduced from 4 to 3
        this.a = 0;
        this.pulsePhase = 0;
        this.attackPhase = 0;
        this.health = 20; // Reduced from 50 to 20
        this.maxHealth = 20;
        this.xv = 0;
        this.yv = 0;
        this.targetX = x;
        this.targetY = y;
        this.moveSpeed = 20; // Reduced from 30 to 20 (slower)
        this.rotSpd = 0.5;
        this.color = "#ff0000";
        this.secondaryColor = "#8800ff";
        this.shields = 1;
        this.shieldAngle = 0;
        this.shieldActive = true;
        this.lastShot = 0;
        this.shootCooldown = 4.0; // Increased from 0.5 to 1.0 (shoots half as often)
        this.attackPattern = 0;
        this.justHit = false; // Added for hit cooldown
    }

    update(dt) {
        this.a += this.rotSpd * dt;
        this.pulsePhase += dt * 2;
        this.shieldAngle += dt * 3;
        this.attackPhase += dt;
        
        if (state.ship && !state.ship.dead) {
            this.targetX = state.ship.x;
            this.targetY = state.ship.y;
            
            const dx = this.targetX - this.x;
            const dy = this.targetY - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            // Increased distances - stays farther away
            if (dist > 400) { // Changed from 300
                this.xv = (dx / dist) * this.moveSpeed;
                this.yv = (dy / dist) * this.moveSpeed;
            } else if (dist < 200) { // Changed from 150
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
        
        // Shield regeneration removed - no shield regen
        // if (this.health < this.maxHealth * 0.3 && !this.shieldActive) {
        //     this.shieldActive = true;
        // }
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
                this.shootProjectile(angle - 0.2); // Reduced spread from 0.3 to 0.2
                this.shootProjectile(angle);
                this.shootProjectile(angle + 0.2);
                break;
            case 2:
                // Reduced from 8 to 6 projectiles in circle burst
                for (let i = 0; i < 6; i++) {
                    this.shootProjectile((Math.PI * 2 / 6) * i + this.attackPhase);
                }
                break;
        }
    }
    
    shootProjectile(angle) {
        const speed = 150; // Reduced from 200 to 150 (slower projectiles)
        const projectile = {
            x: this.x + Math.cos(angle) * this.r,
            y: this.y + Math.sin(angle) * this.r,
            xv: Math.cos(angle) * speed,
            yv: Math.sin(angle) * speed,
            r: 6, // Reduced from 8 to 6 (smaller hitbox)
            color: this.secondaryColor,
            life: 4, // Reduced from 5 to 4 (despawn faster)
            pulsePhase: 0
        };
        state.bossProjectiles.push(projectile);
    }

    draw(ctx) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        
        const pulse = 0.95 + Math.sin(this.pulsePhase) * 0.05;
        const r = this.r * pulse;
        
        const layers = 3;
        for (let layer = 0; layer < layers; layer++) {
            const layerRadius = r * (1 - layer * 0.15);
            const layerAlpha = 1 - layer * 0.3;
            
            ctx.shadowBlur = 40 - layer * 10;
            ctx.shadowColor = this.color;
            ctx.strokeStyle = this.color;
            ctx.lineWidth = SHIP_SIZE / 5;
            ctx.globalAlpha = layerAlpha;
            
            ctx.beginPath();
            const sides = 6;
            for (let i = 0; i < sides; i++) {
                const angle = this.a + (i * Math.PI * 2 / sides);
                const px = this.x + layerRadius * Math.cos(angle);
                const py = this.y + layerRadius * Math.sin(angle);
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.stroke();
        }
        
        ctx.globalAlpha = 1;
        
        if (this.shieldActive) {
            ctx.shadowBlur = 20;
            ctx.shadowColor = this.secondaryColor;
            ctx.strokeStyle = this.secondaryColor;
            ctx.lineWidth = SHIP_SIZE / 6;
            
            for (let i = 0; i < this.shields; i++) {
                const angle = this.shieldAngle + (i * Math.PI * 2 / this.shields);
                const arcStart = angle - 0.3;
                const arcEnd = angle + 0.3;
                
                ctx.beginPath();
                ctx.arc(this.x, this.y, r * 1.3, arcStart, arcEnd);
                ctx.stroke();
            }
        }
        
        ctx.shadowBlur = 30;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(this.x, this.y, r * 0.3 * pulse, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.shadowBlur = 20;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, r * 0.15 * pulse, 0, Math.PI * 2);
        ctx.fill();
        
        const barWidth = r * 2;
        const barHeight = 8;
        const barY = this.y - r - 30;
        
        ctx.shadowBlur = 0;
        ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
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
                    'rapid': '#00ffff',
                    'spread': '#ff00ff',
                    'shield': '#00ff00',
                    'speed': '#ffff00',
                    'life': '#ff0080'
                };
                this.color = colors[this.type];
                
                const icons = {
                    'rapid': '≡',
                    'spread': '◇',
                    'shield': '◯',
                    'speed': '»',
                    'life': '♥'
                };
                this.icon = icons[this.type];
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
                this.rotation += dt * 2;
                this.life -= dt;
                
                if (this.x < 0 - this.r) this.x = width + this.r;
                else if (this.x > width + this.r) this.x = 0 - this.r;
                if (this.y < 0 - this.r) this.y = height + this.r;
                else if (this.y > height + this.r) this.y = 0 - this.r;
            }
            
            draw(ctx) {
                const pulse = 0.8 + Math.sin(this.pulsePhase) * 0.2;
                const r = this.r * pulse;
                
                ctx.shadowBlur = 25;
                ctx.shadowColor = this.color;
                ctx.strokeStyle = this.color;
                ctx.lineWidth = 3;
                ctx.globalAlpha = 0.6;
                ctx.beginPath();
                ctx.arc(this.x, this.y, r * 1.3, 0, Math.PI * 2);
                ctx.stroke();
                
                ctx.globalAlpha = 1;
                ctx.shadowBlur = 20;
                ctx.fillStyle = this.color;
                ctx.beginPath();
                ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
                ctx.fill();
                
                ctx.shadowBlur = 0;
                ctx.fillStyle = '#000000';
                ctx.font = `bold ${r * 1.2}px monospace`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(this.icon, this.x, this.y);
                
                ctx.globalAlpha = 1;
                ctx.shadowBlur = 0;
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
 