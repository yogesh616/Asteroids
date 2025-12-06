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