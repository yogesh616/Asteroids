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
                // Pew pew sound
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
                // Low rumble
                this.playTone(100, 'sawtooth', 0.1, 0.05);
            },
            explode: function() {
                // Noise emulation for explosion
                if (!this.ctx) return;
                const bufferSize = this.ctx.sampleRate * 0.3; // 0.3 seconds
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
        
        // Background Music
        const bgmAudio = new Audio('./assets/water_front.mp3');
        const gameOverAudio = new Audio('./assets/gameover.mp3');
        bgmAudio.loop = true;
        bgmAudio.volume = 0.1;
        gameOverAudio.volume = 0.2;

        
        let width, height;
        let animationId;
        let lastTime = 0;
        
        // Game State
        const state = {
            screen: 'START', // START, PLAYING, GAMEOVER
            score: 0,
            lives: 3,
            level: 1,
            ship: null,
            asteroids: [],
            bosses: [],
            bullets: [],
            particles: [],
            keys: {
                ArrowUp: false,
                ArrowLeft: false,
                ArrowRight: false,
                Space: false
            }
        };

        // Configuration
        const FPS = 60;
        const FRICTION = 0.7; // 0 = no friction, 1 = lots
        const SHIP_SIZE = 20; // Radius
        const TURN_SPEED = 250; // Degrees per second
        const SHIP_THRUST = 5; // Acceleration
        let LASER_MAX = 10; // Max bullets on screen
        const LASER_SPD = 500; // Pixels per second
        const LASER_DIST = 1; // Max distance laser travels (screen width fraction)

        // Resizing
        function resize() {
            width = window.innerWidth;
            height = window.innerHeight;
            canvas.width = width;
            canvas.height = height;
            
            // Show mobile controls if touch device roughly detected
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
                case 'ArrowUp': state.keys.ArrowUp = true; break;
                case 'ArrowLeft': state.keys.ArrowLeft = true; break;
                case 'ArrowRight': state.keys.ArrowRight = true; break;
                case 'Space': 
                    if (!state.keys.Space) shootLaser();
                    state.keys.Space = true; 
                    break;
            }
        });

        window.addEventListener('keyup', (e) => {
            switch(e.code) {
                case 'ArrowUp': state.keys.ArrowUp = false; break;
                case 'ArrowLeft': state.keys.ArrowLeft = false; break;
                case 'ArrowRight': state.keys.ArrowRight = false; break;
                case 'Space': state.keys.Space = false; break;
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
            shootLaser(); // Fire immediately
            fireInterval = setInterval(() => {
                shootLaser(); // Keep firing
            }, 150); // Fire every 150ms (adjust for fire rate)
        }
        
        state.keys[key] = true;
    });
    
    btn.addEventListener('touchend', (e) => {
        e.preventDefault();
        btn.classList.remove('active');
        
        if (key === 'Space') {
            clearInterval(fireInterval); // Stop firing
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
                this.a = 90 / 180 * Math.PI; // Angle (convert to radians). 90 is up.
                this.r = SHIP_SIZE;
                this.blinkNum = 0;
                this.blinkTime = 0.1;
                this.canShoot = true;
                this.dead = false;
                this.thrusting = false;
                this.thrust = { x: 0, y: 0 };
                this.invulnerable = 3; // Seconds of invulnerability
                
            }

            update(dt) {
                if (this.dead) return;

                // Rotation
                if (state.keys.ArrowLeft) this.a += TURN_SPEED / 180 * Math.PI * dt;
                if (state.keys.ArrowRight) this.a -= TURN_SPEED / 180 * Math.PI * dt;

                // Thrust
                this.thrusting = state.keys.ArrowUp;
                if (this.thrusting) {
                    this.thrust.x += SHIP_THRUST * Math.cos(this.a) * dt;
                    this.thrust.y -= SHIP_THRUST * Math.sin(this.a) * dt;
                    AudioSys.thrust(); // Play sound
                } else {
                    // Apply friction
                    this.thrust.x -= FRICTION * this.thrust.x * dt;
                    this.thrust.y -= FRICTION * this.thrust.y * dt;
                }

                // Move
                this.x += this.thrust.x;
                this.y += this.thrust.y;

                // Screen Wrap
                if (this.x < 0 - this.r) this.x = width + this.r;
                else if (this.x > width + this.r) this.x = 0 - this.r;
                if (this.y < 0 - this.r) this.y = height + this.r;
                else if (this.y > height + this.r) this.y = 0 - this.r;

                // Invulnerability
                if (this.invulnerable > 0) {
                    this.invulnerable -= dt;
                }
            }

            draw(ctx) {
    if (this.dead) return;
    
    // Blink if invulnerable
    if (this.invulnerable > 0) {
        this.blinkNum++;
        if (this.blinkNum % 10 < 5) return;
    }

    // Neon glow effect
    ctx.shadowBlur = 20;
    ctx.shadowColor = "#00ffff";  // Cyan glow
    ctx.strokeStyle = "#00ffff";   // Cyan color
    ctx.lineWidth = SHIP_SIZE / 8;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    
    ctx.beginPath();
    
    // Nose
    ctx.moveTo(
        this.x + 4/3 * this.r * Math.cos(this.a),
        this.y - 4/3 * this.r * Math.sin(this.a)
    );
    // Rear Left
    ctx.lineTo(
        this.x - this.r * (2/3 * Math.cos(this.a) + Math.sin(this.a)),
        this.y + this.r * (2/3 * Math.sin(this.a) - Math.cos(this.a))
    );
    // Rear Right
    ctx.lineTo(
        this.x - this.r * (2/3 * Math.cos(this.a) - Math.sin(this.a)),
        this.y + this.r * (2/3 * Math.sin(this.a) + Math.cos(this.a))
    );
    ctx.closePath();
    ctx.stroke();

    // Thrust flame (neon style)
    if (this.thrusting) {
        ctx.shadowColor = "#ff00ff";  // Magenta glow for thrust
        ctx.strokeStyle = "#ff00ff";
        ctx.fillStyle = "#ff00ff";
        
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
    
    // Reset shadow for other objects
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

                // Handle wrapping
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
        
        // Random neon color from array
        const neonColors = [
            "#00ffff", // Cyan
            "#ff00ff", // Magenta
            "#00ff00", // Green
            "#ffff00", // Yellow
            "#ff0080", // Hot Pink
            "#ff6600", // Orange
            "#0080ff", // Blue
            "#80ff00"  // Lime
        ];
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
        // Neon glow effect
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
        
        // Reset shadow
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
        
        // Faster and more aggressive than asteroids
        const lvlMult = 1.5 + 0.15 * state.level;
        this.xv = Math.random() * 80 * lvlMult * (Math.random() < 0.5 ? 1 : -1);
        this.yv = Math.random() * 80 * lvlMult * (Math.random() < 0.5 ? 1 : -1);
        this.rotSpd = Math.random() * 3 * (Math.random() < 0.5 ? 1 : -1);
        
        // Elite-specific colors (red/purple theme)
        const eliteColors = ["#ff0000", "#ff00aa", "#aa00ff", "#ff0055"];
        this.color = eliteColors[Math.floor(Math.random() * eliteColors.length)];
        
        this.health = 3; // Takes 3 hits to destroy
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
        
        // Draw 5-pointed star
        const spikes = 5;
        const outerRadius = r;
        const innerRadius = r * 0.5;
        
        // Outer glow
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
        
        // Inner bright core
        ctx.shadowBlur = 15;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = SHIP_SIZE / 14;
        ctx.stroke();
        
        // Center glowing dot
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
        this.r = SHIP_SIZE * 4; // 4x bigger than ship
        this.a = 0;
        this.pulsePhase = 0;
        this.attackPhase = 0; // Tracks attack pattern timing
        this.health = 7;
        // Boss moves slower but more deliberately
        this.xv = 0;
        this.yv = 0;
        this.targetX = x;
        this.targetY = y;
        this.moveSpeed = 30; // Slower than elites
        this.justHit = false
        // Rotation
        this.rotSpd = 0.5;
        
        // Boss-specific properties
        this.color = "#ff0000"; // Deep red
        this.secondaryColor = "#8800ff"; // Purple accents
        this.health = 50; // Takes 50 hits to kill
        this.maxHealth = 50;
        this.shields = 3; // Number of rotating shield segments
        this.shieldAngle = 0;
        this.shieldActive = true;
        
        // Attack system
        this.lastShot = 0;
        this.shootCooldown = 0.5; // Shoots every 0.5 seconds
        this.attackPattern = 0; // Cycles through different attacks
    }

    update(dt) {
        // Rotation
        this.a += this.rotSpd * dt;
        this.pulsePhase += dt * 2;
        this.shieldAngle += dt * 3; // Shields rotate
        this.attackPhase += dt;
        
        // AI Movement - tracks player ship
        if (state.ship && !state.ship.dead) {
            this.targetX = state.ship.x;
            this.targetY = state.ship.y;
            
            // Move toward player but maintain distance
            const dx = this.targetX - this.x;
            const dy = this.targetY - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            // Keep distance between 150-300 pixels
            if (dist > 300) {
                this.xv = (dx / dist) * this.moveSpeed;
                this.yv = (dy / dist) * this.moveSpeed;
            } else if (dist < 150) {
                this.xv = -(dx / dist) * this.moveSpeed;
                this.yv = -(dy / dist) * this.moveSpeed;
            } else {
                // Circle strafe
                this.xv = (-dy / dist) * this.moveSpeed * 0.5;
                this.yv = (dx / dist) * this.moveSpeed * 0.5;
            }
        }
        
        // Apply movement
        this.x += this.xv * dt;
        this.y += this.yv * dt;
        
        // Screen wrap
        if (this.x < 0 - this.r) this.x = width + this.r;
        else if (this.x > width + this.r) this.x = 0 - this.r;
        if (this.y < 0 - this.r) this.y = height + this.r;
        else if (this.y > height + this.r) this.y = 0 - this.r;
        
        // Attack patterns
        this.lastShot += dt;
        if (this.lastShot >= this.shootCooldown) {
            this.attack();
            this.lastShot = 0;
        }
        
        // Shield regeneration when low health
        if (this.health < this.maxHealth * 0.3 && !this.shieldActive) {
            this.shieldActive = true;
        }
    }
    
    attack() {
        // Boss shoots projectiles toward player
        if (!state.ship || state.ship.dead) return;
        
        const dx = state.ship.x - this.x;
        const dy = state.ship.y - this.y;
        const angle = Math.atan2(dy, dx);
        
        // Different attack patterns
        this.attackPattern = (this.attackPattern + 1) % 3;
        
        switch(this.attackPattern) {
            case 0: // Single aimed shot
                this.shootProjectile(angle);
                break;
            case 1: // Triple spread
                this.shootProjectile(angle - 0.3);
                this.shootProjectile(angle);
                this.shootProjectile(angle + 0.3);
                break;
            case 2: // Circle burst
                for (let i = 0; i < 8; i++) {
                    this.shootProjectile((Math.PI * 2 / 8) * i + this.attackPhase);
                }
                break;
        }
    }
    
    shootProjectile(angle) {
        // Create boss projectile (you'll need to implement BossProjectile class)
        const speed = 200;
        const projectile = {
            x: this.x + Math.cos(angle) * this.r,
            y: this.y + Math.sin(angle) * this.r,
            xv: Math.cos(angle) * speed,
            yv: Math.sin(angle) * speed,
            r: 5,
            color: this.secondaryColor,
            life: 3 // Seconds before despawn
        };
        
        // Add to game state (you need state.bossProjectiles array)
        if (!state.bossProjectiles) state.bossProjectiles = [];
        state.bossProjectiles.push(projectile);
    }

    draw(ctx) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        
        const pulse = 0.95 + Math.sin(this.pulsePhase) * 0.05;
        const r = this.r * pulse;
        
        // Main body - Large hexagon with layers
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
        
        // Rotating shield segments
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
        
        // Central core - pulsing eye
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
        
        // Health bar above boss
        const barWidth = r * 2;
        const barHeight = 8;
        const barY = this.y - r - 30;
        
        // Background
        ctx.shadowBlur = 0;
        ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
        ctx.fillRect(this.x - barWidth/2, barY, barWidth, barHeight);
        
        // Health fill
        const healthPercent = this.health / this.maxHealth;
        ctx.fillStyle = healthPercent > 0.5 ? "#00ff00" : healthPercent > 0.25 ? "#ffff00" : "#ff0000";
        ctx.fillRect(this.x - barWidth/2, barY, barWidth * healthPercent, barHeight);
        
        // Border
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
        
        // Different behaviors based on type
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
                this.trail = true;
                break;
                
            case 'smoke':
                this.xv = (Math.random() - 0.5) * 30;
                this.yv = -50 - Math.random() * 50; // Rises up
                this.life = 1.5;
                this.size = Math.random() * 6 + 3;
                this.color = '#888888';
                this.fadeSpeed = 0.8;
                break;
                
            case 'thrust':
                this.xv = (Math.random() - 0.5) * 50;
                this.yv = (Math.random() - 0.5) * 50;
                this.life = 0.3;
                this.size = Math.random() * 3 + 1;
                this.color = ['#ff00ff', '#00ffff', '#ffffff'][Math.floor(Math.random() * 3)];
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
                
            default: // 'default'
                this.xv = (Math.random() - 0.5) * 100;
                this.yv = (Math.random() - 0.5) * 100;
                this.life = 1.0;
                this.size = Math.random() * 2 + 1;
                this.color = '#ffffff';
        }
        
        this.fadeSpeed = this.fadeSpeed || 1.5;
    }

    update(dt) {
        this.x += this.xv * dt;
        this.y += this.yv * dt;
        this.life -= dt * this.fadeSpeed;
        
        // Type-specific updates
        if (this.type === 'smoke') {
            this.size += dt * 2; // Expands
        }
        
        if (this.type === 'star' || this.type === 'spark') {
            this.rotation += this.rotSpeed * dt;
        }
        
        // Gravity for some types
        if (this.type === 'explosion') {
            this.yv += 50 * dt; // Falls down
        }
    }

    draw(ctx) {
        const alpha = Math.max(0, this.life);
        
        switch(this.type) {
            case 'explosion':
            case 'spark':
            case 'thrust':
                // Glowing circle
                ctx.shadowBlur = 15;
                ctx.shadowColor = this.color;
                ctx.fillStyle = this.color.replace(')', `, ${alpha})`).replace('rgb', 'rgba').replace('#', 'rgba(') || `rgba(255,255,255,${alpha})`;
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;
                break;
                
            case 'smoke':
                // Soft circle (no glow)
                ctx.fillStyle = `rgba(136, 136, 136, ${alpha * 0.5})`;
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
                ctx.fill();
                break;
                
            case 'star':
                // Rotating 4-pointed star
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
                break;
                
            default:
                // Simple square
                ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
                ctx.fillRect(this.x, this.y, this.size, this.size);
        }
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
                // Don't spawn on ship
                do {
                    x = Math.floor(Math.random() * width);
                    y = Math.floor(Math.random() * height);
                } while (distBetweenPoints(width / 2, height / 2, x, y) < SHIP_SIZE * 2 + 100);
                
                state.asteroids.push(new Asteroid(x, y, Math.ceil(SHIP_SIZE * 2)));
            }
        }

        

function createElites() {
    state.asteroids = [];
    let num = 2 + Math.floor(state.level / 2); // 2-3 elites depending on level
    
    for (let i = 0; i < num; i++) {
        let x, y;
        // Don't spawn on ship
        do {
            x = Math.floor(Math.random() * width);
            y = Math.floor(Math.random() * height);
        } while (distBetweenPoints(state.ship.x, state.ship.y, x, y) < SHIP_SIZE * 2 + 150);
        
        state.asteroids.push(new Elite(x, y, Math.ceil(SHIP_SIZE * 2.5))); // Bigger than asteroids
    }
}

function createBosses() {
    state.bosses = [];
    let num = 1 + Math.floor(state.level / 2); // 2-3 elites depending on level
    
    for (let i = 0; i < num; i++) {
        let x, y;
        // Don't spawn on ship
        do {
            x = Math.floor(Math.random() * width);
            y = Math.floor(Math.random() * height);
        } while (distBetweenPoints(state.ship.x, state.ship.y, x, y) < SHIP_SIZE * 2 + 150);
        
        state.asteroids.push(new Boss(x, y, Math.ceil(SHIP_SIZE * 2.5))); // Bigger than asteroids
    }
}


        function shootLaser() {
            if (state.ship.dead || state.bullets.length >= LASER_MAX) return;
            
            // Fire from nose
            const noseX = state.ship.x + 4/3 * state.ship.r * Math.cos(state.ship.a);
            const noseY = state.ship.y - 4/3 * state.ship.r * Math.sin(state.ship.a);
            
            state.bullets.push(new Bullet(noseX, noseY, state.ship.a));
            AudioSys.shoot();
        }

        function explode(x, y, nParticles = 10) {
            AudioSys.explode();
            let particleTypes = ['star', 'thrust', 'explosion', 'smoke', 'default'];
            const randomType = particleTypes[Math.floor(Math.random() * particleTypes.length)];
            for(let i=0; i<nParticles; i++) {
                state.particles.push(new Particle(x, y, randomType));
            }
        }

        function distBetweenPoints(x1, y1, x2, y2) {
            return Math.sqrt((x2 - x1)**2 + (y2 - y1)**2);
        }

        function checkCollisions() {
    // Asteroids vs Bullets
    for (let i = state.asteroids.length - 1; i >= 0; i--) {
        const a = state.asteroids[i];
        for (let j = state.bullets.length - 1; j >= 0; j--) {
            const b = state.bullets[j];
            
            if (distBetweenPoints(a.x, a.y, b.x, b.y) < a.r) {
                explode(a.x, a.y);
                state.bullets.splice(j, 1);
                
                const r = a.r;
                state.asteroids.splice(i, 1);
                state.score += (r > SHIP_SIZE) ? 20 : (r > SHIP_SIZE/2) ? 50 : 100;
                document.getElementById('score-display').innerText = 'SCORE: ' + state.score;
                document.getElementById('level-display').innerText = 'LEVEL: ' + state.level;
                
                if (r > SHIP_SIZE) {
                    const nextSize = r / 2;
                    state.asteroids.push(new Asteroid(a.x, a.y, nextSize));
                    state.asteroids.push(new Asteroid(a.x, a.y, nextSize));
                }
                
                break;
            }
        }
    }

    // Bosses vs Bullets
for (let i = state.bosses.length - 1; i >= 0; i--) {
    const boss = state.bosses[i];
    
    for (let j = state.bullets.length - 1; j >= 0; j--) {
        const b = state.bullets[j];
        
        if (distBetweenPoints(b.x, b.y, boss.x, boss.y) < boss.r && !boss.justHit) {
            // Log BEFORE modifying
            console.log('Boss hit! Damage:', b.damage, 'Boss health before:', boss.health);
            
            boss.health -= b.damage;
            boss.justHit = true;
            
            console.log('Boss health after:', boss.health);
            
            setTimeout(() => { boss.justHit = false; }, 100);
            
            state.bullets.splice(j, 1);
            
            for (let k = 0; k < 5; k++) {
                state.particles.push(new Particle(b.x, b.y, 'spark'));
            }
            
            if (boss.health <= 0) {
                explode(boss.x, boss.y, 50);
                state.score += 5000;
                state.bosses.splice(i, 1);
                document.getElementById('score-display').innerText = 'SCORE: ' + state.score;
            }
            
            break;
        }
    }
}


    // Ship vs Asteroids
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

    // Ship vs Bosses (REMOVED DUPLICATE)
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
            createAsteroids();
            createElites();
            createBosses();
            LASER_MAX += 1;
            // Slight pause or text could go here
        }

        /**
         * MAIN LOOP
         */
        function loop(timestamp) {
            if (state.screen !== 'PLAYING') return;

            const dt = (timestamp - lastTime) / 1000;
            lastTime = timestamp;

            // Clear Background
            ctx.fillStyle = 'black';
            ctx.fillRect(0, 0, width, height);

            // Update & Draw Ship
            if (!state.ship.dead) {
                state.ship.update(dt);
                state.ship.draw(ctx);
            }

            // Update & Draw Asteroids
            if (state.asteroids.length === 0) {
                nextLevel();
            }

            state.asteroids.forEach(a => {
                a.update(dt);
                a.draw(ctx);
            });

            // Update & Draw Bullets
            for (let i = state.bullets.length - 1; i >= 0; i--) {
                state.bullets[i].update(dt);
                state.bullets[i].draw(ctx);
                if (state.bullets[i].dist > width * LASER_DIST) {
                    state.bullets.splice(i, 1);
                }
            }

            // Update & Draw Particles
            for (let i = state.particles.length - 1; i >= 0; i--) {
                const p = state.particles[i];
                p.update(dt);
                p.draw(ctx);
                if (p.life <= 0) state.particles.splice(i, 1);
            }

            checkCollisions();

            animationId = requestAnimationFrame(loop);
        }

        /**
         * UI CONTROL
         */
        const startBtn = document.getElementById('start-btn');
        const restartBtn = document.getElementById('restart-btn');
        const startScreen = document.getElementById('start-screen');
        const gameOverScreen = document.getElementById('game-over-screen');

        function startGame() {
            gameOverAudio.pause();
            gameOverAudio.currentTime = 0;
            AudioSys.init();
            // Playing Background Music

            bgmAudio.play();
            state.screen = 'PLAYING';
            state.score = 0;
            state.lives = 3;
            state.level = 1;
            state.bullets = [];
            state.particles = [];
            
            document.getElementById('score-display').innerText = 'SCORE: 0';
            document.getElementById('lives-display').innerText = 'LIVES: 3';
            
            startScreen.classList.add('hidden');
            gameOverScreen.classList.add('hidden');
            
            resetShip();
            createAsteroids();
            createElites();
            createBosses();
            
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
