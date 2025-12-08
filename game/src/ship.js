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
        this.shipSpeed = 0;
        
        // Wing animation
        this.wingAngle = 0;
        this.wingFoldSpeed = 3;
        
        // Turbine rotation
        this.turbineRotation = 0;
        this.turbineSpeed = 0;
        
        // NEW: Enhanced visual features
        this.engineHeat = 0; // 0-1, affects glow intensity
        this.afterburnerParticles = [];
        this.energyPulse = 0; // Animated energy field
        this.wingTrails = { top: [], bottom: [] }; // Motion trails
        this.shieldPulse = 0; // For invulnerability shield
        this.velocityGlow = 0; // Intensity based on speed
        this.cockpitGlow = Math.random() * Math.PI * 2; // Pulsing cockpit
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
            
            this.wingAngle = Math.min(1, this.wingAngle + this.wingFoldSpeed * dt);
            this.turbineSpeed = 15;

             this.x += this.thrust.x;
             this.y += this.thrust.y;

             // Calculate speed
             this.speed = Math.sqrt(this.thrust.x ** 2 + this.thrust.y ** 2);
              document.getElementById('ship-speed').innerText = 'SPEED: ' + Math.floor(this.speed);
            
            // NEW: Heat up engines when thrusting
            this.engineHeat = Math.min(1, this.engineHeat + dt * 2);
            
            // NEW: Generate afterburner particles
            if (Math.random() < 0.3) {
                this.afterburnerParticles.push({
                    x: this.x - Math.cos(this.a) * this.r * 0.6,
                    y: this.y + Math.sin(this.a) * this.r * 0.6,
                    vx: -Math.cos(this.a) * 2 + (Math.random() - 0.5) * 1,
                    vy: Math.sin(this.a) * 2 + (Math.random() - 0.5) * 1,
                    life: 1,
                    size: Math.random() * this.r * 0.2 + this.r * 0.1
                });
            }
        } else {
            this.thrust.x -= FRICTION * this.thrust.x * dt;
            this.thrust.y -= FRICTION * this.thrust.y * dt;
            
            this.wingAngle = Math.max(0, this.wingAngle - this.wingFoldSpeed * dt);
            this.turbineSpeed *= 0.95;
            
            // NEW: Cool down engines
            this.engineHeat = Math.max(0, this.engineHeat - dt * 0.5);
        }

        this.turbineRotation += this.turbineSpeed * dt;

        // NEW: Update afterburner particles
        this.afterburnerParticles = this.afterburnerParticles.filter(p => {
            p.x += p.vx;
            p.y += p.vy;
            p.life -= dt * 2;
            p.vx *= 0.98;
            p.vy *= 0.98;
            return p.life > 0;
        });

        // NEW: Update wing trails
        const wingBack = -this.r * 0.3;
        const wingSpread = this.wingAngle * this.r * 0.8;
        const cos = Math.cos(this.a);
        const sin = Math.sin(this.a);
        
        // Add trail points when moving fast
        const speed = Math.sqrt(this.thrust.x ** 2 + this.thrust.y ** 2);
        if (speed > 0.5 && Math.random() < 0.2) {
            const topWingX = this.x + (wingBack * cos - (-this.r * 0.3 - wingSpread) * sin);
            const topWingY = this.y + (wingBack * sin + (-this.r * 0.3 - wingSpread) * cos);
            this.wingTrails.top.push({ x: topWingX, y: topWingY, life: 1 });
            
            const bottomWingX = this.x + (wingBack * cos - (this.r * 0.3 + wingSpread) * sin);
            const bottomWingY = this.y + (wingBack * sin + (this.r * 0.3 + wingSpread) * cos);
            this.wingTrails.bottom.push({ x: bottomWingX, y: bottomWingY, life: 1 });
        }
        
        // Decay trails
        this.wingTrails.top = this.wingTrails.top.filter(t => {
            t.life -= dt * 3;
            return t.life > 0;
        });
        this.wingTrails.bottom = this.wingTrails.bottom.filter(t => {
            t.life -= dt * 3;
            return t.life > 0;
        });

        this.x += this.thrust.x;
        this.y += this.thrust.y;

        if (this.x < 0 - this.r) this.x = width + this.r;
        else if (this.x > width + this.r) this.x = 0 - this.r;
        if (this.y < 0 - this.r) this.y = height + this.r;
        else if (this.y > height + this.r) this.y = 0 - this.r;

        if (this.invulnerable > 0) {
            this.invulnerable -= dt;
            this.shieldPulse += dt * 5; // Pulse shield animation
        }
        
        // NEW: Animate energy pulse continuously
        this.energyPulse += dt * 3;
        
        // NEW: Velocity-based glow
        const speed2 = Math.sqrt(this.thrust.x ** 2 + this.thrust.y ** 2);
        this.velocityGlow = Math.min(1, speed2 / 5);
        
        // NEW: Cockpit pulsing
        this.cockpitGlow += dt * 2;
    }

    draw(ctx) {
        if (this.dead) return;
        
        // NEW: Draw wing trails first (behind ship)
        this.drawWingTrails(ctx);
        
        // NEW: Draw afterburner particles
        this.drawAfterburnerParticles(ctx);
        
        if (this.invulnerable > 0) {
            this.blinkNum++;
            if (this.blinkNum % 10 < 5) {
                // NEW: Still draw shield even when ship blinks
                this.drawShield(ctx);
                return;
            }
        }

        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(-this.a);

        // NEW: Velocity glow aura
        if (this.velocityGlow > 0.3) {
            ctx.shadowBlur = 40 * this.velocityGlow;
            ctx.shadowColor = `rgba(0, 255, 255, ${this.velocityGlow * 0.6})`;
            ctx.strokeStyle = `rgba(0, 255, 255, ${this.velocityGlow * 0.4})`;
            ctx.lineWidth = SHIP_SIZE / 4;
            ctx.beginPath();
            ctx.arc(0, 0, this.r * 1.5, 0, Math.PI * 2);
            ctx.stroke();
        }

        ctx.shadowBlur = 20;
        ctx.strokeStyle = "#00ffff";
        ctx.lineWidth = SHIP_SIZE / 8;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        // Main fuselage with depth layers
        ctx.shadowColor = "#00ffff";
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

        // NEW: Inner fuselage detail (depth)
        ctx.lineWidth = SHIP_SIZE / 12;
        ctx.strokeStyle = "#008888";
        ctx.beginPath();
        ctx.moveTo(this.r * 1.1, 0);
        ctx.lineTo(this.r * 0.4, -this.r * 0.2);
        ctx.lineTo(-this.r * 0.4, -this.r * 0.2);
        ctx.lineTo(-this.r * 0.4, this.r * 0.2);
        ctx.lineTo(this.r * 0.4, this.r * 0.2);
        ctx.closePath();
        ctx.stroke();

        // NEW: Animated cockpit with pulsing glow
        ctx.lineWidth = SHIP_SIZE / 8;
        const cockpitIntensity = 0.7 + Math.sin(this.cockpitGlow) * 0.3;
        ctx.shadowBlur = 25;
        ctx.shadowColor = `rgba(255, 255, 0, ${cockpitIntensity})`;
        ctx.strokeStyle = `rgba(255, 255, 0, ${cockpitIntensity})`;
        ctx.beginPath();
        ctx.moveTo(this.r * 0.8, 0);
        ctx.lineTo(this.r * 0.5, -this.r * 0.15);
        ctx.lineTo(this.r * 0.5, this.r * 0.15);
        ctx.closePath();
        ctx.stroke();
        
        // NEW: Cockpit window detail
        ctx.fillStyle = `rgba(255, 255, 100, ${cockpitIntensity * 0.3})`;
        ctx.fill();

        ctx.shadowBlur = 20;

        // Foldable wings with enhanced detail
        const wingSpread = this.wingAngle * this.r * 0.8;
        const wingBack = -this.r * 0.3;
        const wingForward = -this.r * 0.1;

        ctx.shadowColor = "#ff00ff";
        ctx.strokeStyle = "#ff00ff";
        ctx.lineWidth = SHIP_SIZE / 8;
        
        // Top wing
        ctx.beginPath();
        ctx.moveTo(wingForward, -this.r * 0.3);
        ctx.lineTo(wingBack, -this.r * 0.3 - wingSpread);
        ctx.lineTo(wingBack - this.r * 0.3, -this.r * 0.3 - wingSpread);
        ctx.stroke();

        // Bottom wing
        ctx.beginPath();
        ctx.moveTo(wingForward, this.r * 0.3);
        ctx.lineTo(wingBack, this.r * 0.3 + wingSpread);
        ctx.lineTo(wingBack - this.r * 0.3, this.r * 0.3 + wingSpread);
        ctx.stroke();

        // NEW: Wing edge highlights
        ctx.strokeStyle = "#ff88ff";
        ctx.lineWidth = SHIP_SIZE / 16;
        ctx.beginPath();
        ctx.moveTo(wingBack, -this.r * 0.3 - wingSpread);
        ctx.lineTo(wingBack - this.r * 0.3, -this.r * 0.3 - wingSpread);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(wingBack, this.r * 0.3 + wingSpread);
        ctx.lineTo(wingBack - this.r * 0.3, this.r * 0.3 + wingSpread);
        ctx.stroke();

        // Wing struts
        ctx.strokeStyle = "#ff00ff";
        ctx.lineWidth = SHIP_SIZE / 12;
        ctx.beginPath();
        ctx.moveTo(wingForward, -this.r * 0.3);
        ctx.lineTo(wingBack, -this.r * 0.3 - wingSpread * 0.5);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(wingForward, this.r * 0.3);
        ctx.lineTo(wingBack, this.r * 0.3 + wingSpread * 0.5);
        ctx.stroke();

        // NEW: Wing energy conduits (animated)
        if (this.wingAngle > 0.5) {
            const energyFlow = Math.sin(this.energyPulse) * 0.5 + 0.5;
            ctx.strokeStyle = `rgba(255, 0, 255, ${energyFlow * 0.8})`;
            ctx.lineWidth = SHIP_SIZE / 14;
            ctx.shadowBlur = 30;
            ctx.shadowColor = "#ff00ff";
            
            ctx.beginPath();
            ctx.moveTo(0, -this.r * 0.25);
            ctx.lineTo(wingBack * 0.5, -this.r * 0.3 - wingSpread * 0.3);
            ctx.lineTo(wingBack, -this.r * 0.3 - wingSpread * 0.7);
            ctx.stroke();
            
            ctx.beginPath();
            ctx.moveTo(0, this.r * 0.25);
            ctx.lineTo(wingBack * 0.5, this.r * 0.3 + wingSpread * 0.3);
            ctx.lineTo(wingBack, this.r * 0.3 + wingSpread * 0.7);
            ctx.stroke();
        }

        ctx.lineWidth = SHIP_SIZE / 8;
        ctx.shadowBlur = 20;

        // Rotating turbines
        this.drawTurbine(ctx, wingBack - this.r * 0.15, -this.r * 0.3 - wingSpread * 0.7);
        this.drawTurbine(ctx, wingBack - this.r * 0.15, this.r * 0.3 + wingSpread * 0.7);

        // Engine exhausts with heat variation
        if (this.thrusting) {
            const heatColor = this.getHeatColor(this.engineHeat);
            ctx.shadowColor = heatColor;
            ctx.strokeStyle = heatColor;
            ctx.lineWidth = SHIP_SIZE / 6;
            ctx.shadowBlur = 40;
            
            // Main thrust with multiple layers
            ctx.beginPath();
            ctx.moveTo(-this.r * 0.6, -this.r * 0.1);
            ctx.lineTo(-this.r * 1.2, 0);
            ctx.lineTo(-this.r * 0.6, this.r * 0.1);
            ctx.stroke();
            
            // NEW: Inner thrust core (brighter)
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = SHIP_SIZE / 10;
            ctx.shadowBlur = 50;
            ctx.beginPath();
            ctx.moveTo(-this.r * 0.6, -this.r * 0.05);
            ctx.lineTo(-this.r * 1.0, 0);
            ctx.lineTo(-this.r * 0.6, this.r * 0.05);
            ctx.stroke();

            // Wing engine glow with heat variation
            ctx.strokeStyle = heatColor;
            ctx.lineWidth = SHIP_SIZE / 8;
            ctx.shadowBlur = 30 + this.engineHeat * 20;
            ctx.beginPath();
            ctx.arc(wingBack - this.r * 0.15, -this.r * 0.3 - wingSpread * 0.7, this.r * 0.15, 0, Math.PI * 2);
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(wingBack - this.r * 0.15, this.r * 0.3 + wingSpread * 0.7, this.r * 0.15, 0, Math.PI * 2);
            ctx.stroke();
            
            // NEW: Engine core glow
            ctx.fillStyle = `rgba(255, 255, 255, ${this.engineHeat * 0.6})`;
            ctx.shadowBlur = 40;
            ctx.beginPath();
            ctx.arc(wingBack - this.r * 0.15, -this.r * 0.3 - wingSpread * 0.7, this.r * 0.08, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(wingBack - this.r * 0.15, this.r * 0.3 + wingSpread * 0.7, this.r * 0.08, 0, Math.PI * 2);
            ctx.fill();
        }
        
        ctx.restore();
        
        // NEW: Draw shield outside transformation
        if (this.invulnerable > 0) {
            this.drawShield(ctx);
        }
        
        ctx.shadowBlur = 0;
    }

    drawTurbine(ctx, x, y) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(this.turbineRotation);

        const bladeCount = 4;
        const bladeLength = this.r * 0.25;

        // NEW: Blade motion blur
        if (this.turbineSpeed > 5) {
            ctx.shadowBlur = 25;
            ctx.shadowColor = "rgba(255, 255, 0, 0.6)";
            ctx.strokeStyle = `rgba(255, 255, 0, ${Math.min(1, this.turbineSpeed / 15) * 0.3})`;
            ctx.lineWidth = SHIP_SIZE / 6;
            ctx.beginPath();
            ctx.arc(0, 0, bladeLength, 0, Math.PI * 2);
            ctx.stroke();
        }

        ctx.shadowColor = "#ffff00";
        ctx.strokeStyle = "#ffff00";
        ctx.lineWidth = SHIP_SIZE / 10;
        ctx.shadowBlur = 15;

        for (let i = 0; i < bladeCount; i++) {
            const angle = (i / bladeCount) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(
                Math.cos(angle) * bladeLength,
                Math.sin(angle) * bladeLength
            );
            ctx.stroke();
        }

        // Center hub with pulsing based on speed
        const hubPulse = 1 + (Math.sin(this.turbineRotation * 2) * 0.2 * Math.min(1, this.turbineSpeed / 15));
        ctx.shadowBlur = 20 * hubPulse;
        ctx.fillStyle = "#ffff00";
        ctx.beginPath();
        ctx.arc(0, 0, this.r * 0.08 * hubPulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    // NEW: Draw afterburner particle system
    drawAfterburnerParticles(ctx) {
        this.afterburnerParticles.forEach(p => {
            ctx.save();
            const alpha = p.life * 0.8;
            ctx.shadowBlur = 20;
            ctx.shadowColor = `rgba(255, 100, 255, ${alpha})`;
            ctx.fillStyle = `rgba(255, 150, 255, ${alpha})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });
    }

    // NEW: Draw wing motion trails
    drawWingTrails(ctx) {
        const drawTrail = (trail, color) => {
            if (trail.length < 2) return;
            ctx.strokeStyle = color;
            ctx.lineWidth = this.r / 6;
            ctx.lineCap = "round";
            ctx.shadowBlur = 15;
            ctx.shadowColor = color;
            
            for (let i = 0; i < trail.length - 1; i++) {
                const alpha = trail[i].life * 0.4;
                ctx.globalAlpha = alpha;
                ctx.beginPath();
                ctx.moveTo(trail[i].x, trail[i].y);
                ctx.lineTo(trail[i + 1].x, trail[i + 1].y);
                ctx.stroke();
            }
            ctx.globalAlpha = 1;
        };
        
        drawTrail(this.wingTrails.top, "#ff00ff");
        drawTrail(this.wingTrails.bottom, "#ff00ff");
        ctx.shadowBlur = 0;
    }

    // NEW: Draw invulnerability shield
    drawShield(ctx) {
        ctx.save();
        const pulse = Math.sin(this.shieldPulse) * 0.3 + 0.7;
        const alpha = Math.min(1, this.invulnerable / 3) * pulse;
        
        ctx.shadowBlur = 30;
        ctx.shadowColor = `rgba(0, 255, 255, ${alpha * 0.8})`;
        ctx.strokeStyle = `rgba(0, 255, 255, ${alpha * 0.6})`;
        ctx.lineWidth = this.r / 5;
        
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.r * 1.8 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        
        // Hexagon pattern
        ctx.lineWidth = this.r / 10;
        ctx.strokeStyle = `rgba(100, 255, 255, ${alpha * 0.4})`;
        const sides = 6;
        ctx.beginPath();
        for (let i = 0; i <= sides; i++) {
            const angle = (i / sides) * Math.PI * 2 - Math.PI / 2;
            const x = this.x + Math.cos(angle + this.shieldPulse * 0.5) * this.r * 1.7;
            const y = this.y + Math.sin(angle + this.shieldPulse * 0.5) * this.r * 1.7;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.stroke();
        
        ctx.restore();
    }

    // NEW: Get heat-based color
    getHeatColor(heat) {
        if (heat < 0.3) return "#ff00ff";
        if (heat < 0.6) return "#ff55ff";
        if (heat < 0.8) return "#ff88ff";
        return "#ffaaff";
    }
}

export default Ship