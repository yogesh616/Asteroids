class Boss {
            constructor(x, y) {
                this.x = x;
                this.y = y;
                this.r = SHIP_SIZE * 4;
                this.a = 0;
                this.pulsePhase = 0;
                this.attackPhase = 0;
                this.health = 50;
                this.maxHealth = 50;
                this.xv = 0;
                this.yv = 0;
                this.targetX = x;
                this.targetY = y;
                this.moveSpeed = 30;
                this.rotSpd = 0.5;
                this.color = "#ff0000";
                this.secondaryColor = "#8800ff";
                this.shields = 3;
                this.shieldAngle = 0;
                this.shieldActive = true;
                this.lastShot = 0;
                this.shootCooldown = 0.5;
                this.attackPattern = 0;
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
                    
                    if (dist > 300) {
                        this.xv = (dx / dist) * this.moveSpeed;
                        this.yv = (dy / dist) * this.moveSpeed;
                    } else if (dist < 150) {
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
                
                if (this.health < this.maxHealth * 0.3 && !this.shieldActive) {
                    this.shieldActive = true;
                }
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
                        this.shootProjectile(angle - 0.3);
                        this.shootProjectile(angle);
                        this.shootProjectile(angle + 0.3);
                        break;
                    case 2:
                        for (let i = 0; i < 8; i++) {
                            this.shootProjectile((Math.PI * 2 / 8) * i + this.attackPhase);
                        }
                        break;
                }
            }
            
            shootProjectile(angle) {
                const speed = 200;
                const projectile = {
                    x: this.x + Math.cos(angle) * this.r,
                    y: this.y + Math.sin(angle) * this.r,
                    xv: Math.cos(angle) * speed,
                    yv: Math.sin(angle) * speed,
                    r: 8,
                    color: this.secondaryColor,
                    life: 5,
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
        this.shipType = 5; // Change this number to switch ship designs (1-5)
        // Triangle, Arrow, Wing, Sleek, Heavy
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

        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(-this.a);

        switch(this.shipType) {
            case 1: // Classic Triangle (your original)
                this.drawTriangle(ctx);
                break;
            case 2: // Arrow/Dart ship
                this.drawArrow(ctx);
                break;
            case 3: // Wing Fighter
                this.drawWingFighter(ctx);
                break;
            case 4: // Sleek Racer
                this.drawRacer(ctx);
                break;
            case 5: // Heavy Cruiser
                this.drawCruiser(ctx);
                break;
        }

        // Draw thrust flame
        if (this.thrusting) {
            ctx.shadowColor = "#ff00ff";
            ctx.strokeStyle = "#ff00ff";
            ctx.beginPath();
            ctx.moveTo(-this.r * 0.5, -this.r * 0.4);
            ctx.lineTo(-this.r * 1.5, 0);
            ctx.lineTo(-this.r * 0.5, this.r * 0.4);
            ctx.stroke();
        }

        ctx.restore();
        ctx.shadowBlur = 0;
    }

    drawTriangle(ctx) {
        ctx.beginPath();
        ctx.moveTo(this.r * 1.33, 0);
        ctx.lineTo(-this.r * 0.66, -this.r);
        ctx.lineTo(-this.r * 0.66, this.r);
        ctx.closePath();
        ctx.stroke();
    }

    drawArrow(ctx) {
        ctx.beginPath();
        ctx.moveTo(this.r * 1.5, 0);
        ctx.lineTo(this.r * 0.3, -this.r * 0.6);
        ctx.lineTo(-this.r * 0.5, -this.r * 0.6);
        ctx.lineTo(-this.r * 0.7, -this.r * 0.3);
        ctx.lineTo(-this.r * 0.7, this.r * 0.3);
        ctx.lineTo(-this.r * 0.5, this.r * 0.6);
        ctx.lineTo(this.r * 0.3, this.r * 0.6);
        ctx.closePath();
        ctx.stroke();
    }

    drawWingFighter(ctx) {
        // Main body
        ctx.beginPath();
        ctx.moveTo(this.r * 1.3, 0);
        ctx.lineTo(this.r * 0.2, -this.r * 0.4);
        ctx.lineTo(-this.r * 0.5, -this.r * 0.4);
        ctx.lineTo(-this.r * 0.5, this.r * 0.4);
        ctx.lineTo(this.r * 0.2, this.r * 0.4);
        ctx.closePath();
        ctx.stroke();

        // Wings
        ctx.beginPath();
        ctx.moveTo(-this.r * 0.3, -this.r * 0.4);
        ctx.lineTo(-this.r * 0.6, -this.r * 1.2);
        ctx.lineTo(-this.r * 0.8, -this.r * 1.2);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-this.r * 0.3, this.r * 0.4);
        ctx.lineTo(-this.r * 0.6, this.r * 1.2);
        ctx.lineTo(-this.r * 0.8, this.r * 1.2);
        ctx.stroke();
    }

    drawRacer(ctx) {
        // Sleek pointed nose
        ctx.beginPath();
        ctx.moveTo(this.r * 1.5, 0);
        ctx.lineTo(this.r * 0.4, -this.r * 0.3);
        ctx.lineTo(this.r * 0.1, -this.r * 0.5);
        ctx.lineTo(-this.r * 0.6, -this.r * 0.5);
        ctx.lineTo(-this.r * 0.8, -this.r * 0.3);
        ctx.lineTo(-this.r * 0.8, this.r * 0.3);
        ctx.lineTo(-this.r * 0.6, this.r * 0.5);
        ctx.lineTo(this.r * 0.1, this.r * 0.5);
        ctx.lineTo(this.r * 0.4, this.r * 0.3);
        ctx.closePath();
        ctx.stroke();

        // Cockpit detail
        ctx.beginPath();
        ctx.moveTo(this.r * 0.7, 0);
        ctx.lineTo(this.r * 0.4, -this.r * 0.15);
        ctx.lineTo(this.r * 0.4, this.r * 0.15);
        ctx.closePath();
        ctx.stroke();
    }

    drawCruiser(ctx) {
        // Main hull
        ctx.beginPath();
        ctx.moveTo(this.r * 1.2, 0);
        ctx.lineTo(this.r * 0.5, -this.r * 0.5);
        ctx.lineTo(-this.r * 0.3, -this.r * 0.5);
        ctx.lineTo(-this.r * 0.6, -this.r * 0.3);
        ctx.lineTo(-this.r * 0.6, this.r * 0.3);
        ctx.lineTo(-this.r * 0.3, this.r * 0.5);
        ctx.lineTo(this.r * 0.5, this.r * 0.5);
        ctx.closePath();
        ctx.stroke();

        // Engine pods
        ctx.beginPath();
        ctx.moveTo(-this.r * 0.4, -this.r * 0.5);
        ctx.lineTo(-this.r * 0.4, -this.r * 0.9);
        ctx.lineTo(-this.r * 0.7, -this.r * 0.9);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-this.r * 0.4, this.r * 0.5);
        ctx.lineTo(-this.r * 0.4, this.r * 0.9);
        ctx.lineTo(-this.r * 0.7, this.r * 0.9);
        ctx.stroke();

        // Center line detail
        ctx.beginPath();
        ctx.moveTo(this.r * 0.5, 0);
        ctx.lineTo(-this.r * 0.3, 0);
        ctx.stroke();
    }
}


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



        //new ship with wings 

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
        this.wingAngle = 0; // 0 = folded, 1 = unfolded
        this.wingFoldSpeed = 3; // Speed of wing fold/unfold
        
        // Turbine rotation
        this.turbineRotation = 0;
        this.turbineSpeed = 0;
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
            
            // Unfold wings when thrusting
            this.wingAngle = Math.min(1, this.wingAngle + this.wingFoldSpeed * dt);
            
            // Spin turbines fast when thrusting
            this.turbineSpeed = 15;
        } else {
            this.thrust.x -= FRICTION * this.thrust.x * dt;
            this.thrust.y -= FRICTION * this.thrust.y * dt;
            
            // Fold wings when not thrusting
            this.wingAngle = Math.max(0, this.wingAngle - this.wingFoldSpeed * dt);
            
            // Slow down turbines
            this.turbineSpeed *= 0.95;
        }

        // Rotate turbines continuously
        this.turbineRotation += this.turbineSpeed * dt;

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

        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(-this.a);

        ctx.shadowBlur = 20;
        ctx.strokeStyle = "#00ffff";
        ctx.lineWidth = SHIP_SIZE / 8;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        // Main fuselage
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

        // Cockpit detail
        ctx.beginPath();
        ctx.moveTo(this.r * 0.8, 0);
        ctx.lineTo(this.r * 0.5, -this.r * 0.15);
        ctx.lineTo(this.r * 0.5, this.r * 0.15);
        ctx.closePath();
        ctx.stroke();

        // Foldable wings - animate based on wingAngle (0-1)
        const wingSpread = this.wingAngle * this.r * 0.8; // Max wing extension
        const wingBack = -this.r * 0.3;
        const wingForward = -this.r * 0.1;

        ctx.shadowColor = "#ff00ff";
        ctx.strokeStyle = "#ff00ff";
        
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

        // Wing struts (connecting lines)
        ctx.lineWidth = SHIP_SIZE / 12;
        ctx.beginPath();
        ctx.moveTo(wingForward, -this.r * 0.3);
        ctx.lineTo(wingBack, -this.r * 0.3 - wingSpread * 0.5);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(wingForward, this.r * 0.3);
        ctx.lineTo(wingBack, this.r * 0.3 + wingSpread * 0.5);
        ctx.stroke();

        ctx.lineWidth = SHIP_SIZE / 8;

        // Rotating turbines on wings
        this.drawTurbine(ctx, wingBack - this.r * 0.15, -this.r * 0.3 - wingSpread * 0.7);
        this.drawTurbine(ctx, wingBack - this.r * 0.15, this.r * 0.3 + wingSpread * 0.7);

        // Engine exhausts
        if (this.thrusting) {
            ctx.shadowColor = "#ff00ff";
            ctx.strokeStyle = "#ff00ff";
            ctx.lineWidth = SHIP_SIZE / 6;
            
            // Main thrust
            ctx.beginPath();
            ctx.moveTo(-this.r * 0.6, -this.r * 0.1);
            ctx.lineTo(-this.r * 1.2, 0);
            ctx.lineTo(-this.r * 0.6, this.r * 0.1);
            ctx.stroke();

            // Wing engine glow
            ctx.shadowBlur = 30;
            ctx.beginPath();
            ctx.arc(wingBack - this.r * 0.15, -this.r * 0.3 - wingSpread * 0.7, this.r * 0.15, 0, Math.PI * 2);
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(wingBack - this.r * 0.15, this.r * 0.3 + wingSpread * 0.7, this.r * 0.15, 0, Math.PI * 2);
            ctx.stroke();
        }
        
        ctx.restore();
        ctx.shadowBlur = 0;
    }

    drawTurbine(ctx, x, y) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(this.turbineRotation);

        const bladeCount = 4;
        const bladeLength = this.r * 0.25;

        ctx.shadowColor = "#ffff00";
        ctx.strokeStyle = "#ffff00";
        ctx.lineWidth = SHIP_SIZE / 10;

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

        // Center hub
        ctx.shadowBlur = 15;
        ctx.fillStyle = "#ffff00";
        ctx.beginPath();
        ctx.arc(0, 0, this.r * 0.08, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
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


        // best Ship 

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


// gpu eater ship 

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
                        hue: 280 + Math.random() * 40 // Purple/pink variation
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
            
            // Random engine flares
            this.engineFlare.left = Math.max(this.engineFlare.left, Math.random());
            this.engineFlare.right = Math.max(this.engineFlare.right, Math.random());
            
        } else {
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
        this.drawIonTrail(ctx);
        
        // Draw velocity streaks
        this.drawVelocityStreaks(ctx);
        
        // Draw wing trails
        this.drawWingTrails(ctx);
        
        // Draw plasma rings
        this.drawPlasmaRings(ctx);
        
        // Draw thruster flames
        this.drawThrusterFlames(ctx);
        
        // Draw afterburner particles
        this.drawAfterburnerParticles(ctx);
        
        // Draw quantum flicker
        this.drawQuantumFlicker(ctx);
        
        if (this.invulnerable > 0) {
            this.blinkNum++;
            if (this.blinkNum % 10 < 5) {
                this.drawShield(ctx);
                this.drawNanoSwarm(ctx);
                return;
            }
        }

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
        
        // Wing lightning arcs
        this.drawWingLightning(ctx, wingBack, wingSpread);

        ctx.lineWidth = SHIP_SIZE / 8;
        ctx.shadowBlur = 20;

        // Weapon hardpoints (glowing mounting points)
        this.drawHardpoints(ctx, wingBack, wingSpread);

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
        
        // Draw shield
        if (this.invulnerable > 0) {
            this.drawShield(ctx);
        }
        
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
    
    drawWingLightning(ctx, wingBack, wingSpread) {
        this.wingLightning.forEach(l => {
            const alpha = l.life * l.intensity;
            ctx.save();
            ctx.shadowBlur = 35;
            ctx.shadowColor = `rgba(200, 100, 255, ${alpha})`;
            ctx.strokeStyle = `rgba(200, 150, 255, ${alpha})`;
            ctx.lineWidth = this.r / 12;
            ctx.lineCap = "round";
            
            // Lightning arc from top wing to bottom wing
            const segments = 5;
            ctx.beginPath();
            ctx.moveTo(wingBack - this.r * 0.2, -this.r * 0.3 - wingSpread * 0.5);
            
            for (let i = 1; i < segments; i++) {
                const t = i / segments;
                const x = wingBack - this.r * 0.2 + (Math.random() - 0.5) * this.r * 0.15;
                const y = (-this.r * 0.3 - wingSpread * 0.5) * (1 - t) + (this.r * 0.3 + wingSpread * 0.5) * t + (Math.random() - 0.5) * this.r * 0.1;
                ctx.lineTo(x, y);
            }
            
            ctx.lineTo(wingBack - this.r * 0.2, this.r * 0.3 + wingSpread * 0.5);
            ctx.stroke();
            
            // Brighter core
            ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.8})`;
            ctx.lineWidth = this.r / 20;
            ctx.shadowBlur = 20;
            ctx.stroke();
            
            ctx.restore();
        });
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

