<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>1v1 Fighting Game</title>
    <style>
        body { margin: 0; background: #222; color: white; font-family: Arial; }
        canvas { display: block; margin: 0 auto; background: #333; }
        #instructions { text-align: center; margin: 10px; }
        #modeSelect { text-align: center; margin: 20px; }
    </style>
</head>
<body>
    <div id="modeSelect">
        <button id="multiplayerBtn">Multiplayer</button>
        <button id="singleplayerBtn">Single Player</button>
    </div>
    <canvas id="gameCanvas" width="800" height="600" style="display: none;"></canvas>
    <div id="instructions" style="display: none;">
        Player 1 Controls:<br>
        Controller: Left Stick - Move, A - Jump, B - Punch, X - Kick<br>
        Keyboard: A - Left, D - Right, W - Jump, Q - Punch, E - Kick<br>
        Player 2 Controls (Multiplayer):<br>
        Controller: Left Stick - Move, A - Jump, B - Punch, X - Kick<br>
        Keyboard: ← - Left, → - Right, ↑ - Jump, , - Punch, . - Kick<br>
        Press ESC to Pause.<br>
        First to deplete opponent's health wins! In Single Player, beat 10 opponents and the final boss without HP reset.
    </div>
    <script>
        const canvas = document.getElementById('gameCanvas');
        const ctx = canvas.getContext('2d');
        const modeSelect = document.getElementById('modeSelect');
        const instructions = document.getElementById('instructions');

        // Game constants
        const GRAVITY = 0.5;
        const JUMP_STRENGTH = -12;
        const MOVE_SPEED = 3;
        const ATTACK_DAMAGE = 10;
        const ATTACK_RANGE = 50;
        const ATTACK_COOLDOWN = 500; // ms
        const SPECIAL_COOLDOWN = 2000; // ms
        const MATCH_TIME = 99; // seconds
        const COUNTDOWN_TIME = 3; // seconds for start countdown

        // Keyboard tracking
        let keys = new Set();
        window.addEventListener('keydown', (e) => { keys.add(e.key.toLowerCase()); });
        window.addEventListener('keyup', (e) => { keys.delete(e.key.toLowerCase()); });

        // Particles
        let particles = [];

        function addParticles(x, y) {
            for (let i = 0; i < 5; i++) {
                particles.push({
                    x,
                    y,
                    vx: Math.random() * 4 - 2,
                    vy: -Math.random() * 3 - 2,
                    life: 20,
                    color: 'red'
                });
            }
        }

        function updateParticles() {
            for (let i = particles.length - 1; i >= 0; i--) {
                let p = particles[i];
                p.x += p.vx;
                p.y += p.vy;
                p.vy += 0.2;
                p.life--;
                if (p.life <= 0) particles.splice(i, 1);
            }
        }

        function drawParticles() {
            for (let p of particles) {
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(p.x, p.y, 3, 0, 2 * Math.PI);
                ctx.fill();
            }
        }

        // Projectile class
        class Projectile {
            constructor(x, y, vx, vy) {
                this.x = x;
                this.y = y;
                this.vx = vx;
                this.vy = vy;
                this.radius = 10;
                this.damage = 15;
            }

            update() {
                this.x += this.vx;
                this.y += this.vy;
            }

            draw() {
                ctx.fillStyle = 'red';
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.radius, 0, 2 * Math.PI);
                ctx.fill();
            }
        }

        // Sound effects (simple beeps using AudioContext)
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        function playBeep(frequency = 440, duration = 0.1) {
            const oscillator = audioCtx.createOscillator();
            oscillator.type = 'square';
            oscillator.frequency.setValueAtTime(frequency, audioCtx.currentTime);
            oscillator.connect(audioCtx.destination);
            oscillator.start();
            setTimeout(() => {
                oscillator.stop();
            }, duration * 1000);
        }

        // Player class
        class Player {
            constructor(x, color, isPlayer1, isAI = false, isBoss = false) {
                this.width = isBoss ? 60 : 40;
                this.height = isBoss ? 120 : 100;
                this.xScale = this.width / 40;
                this.yScale = this.height / 100;
                this.x = x;
                this.y = canvas.height - this.height;
                this.vx = 0;
                this.vy = 0;
                this.color = color;
                this.health = isBoss ? 150 : 100;
                this.maxHealth = this.health;
                this.isJumping = false;
                this.isAttacking = false;
                this.isBlocking = false;
                this.attackType = null;
                this.lastAttackTime = 0;
                this.facingRight = isPlayer1 ? true : false;
                this.gamepadIndex = isPlayer1 ? 0 : 1;
                this.keys = isPlayer1 ? {
                    left: 'a',
                    right: 'd',
                    jump: 'w',
                    punch: 'q',
                    kick: 'e',
                    block: 's',
                    super: 'f'
                } : {
                    left: 'arrowleft',
                    right: 'arrowright',
                    jump: 'arrowup',
                    punch: ',',
                    kick: '.',
                    block: 'arrowdown',
                    super: '/'
                };
                this.hitTimer = 0;
                this.walkCycle = 0;
                this.isAI = isAI;
                this.isBoss = isBoss;
                this.comboCount = 0;
                this.lastHitTime = 0;
                this.lastSpecialTime = 0;
                this.aiTarget = null;
            }

            update(opponent, now) {
                this.vx = 0;
                this.isBlocking = false;

                if (this.isAI) {
                    // Enhanced AI logic
                    const dist = opponent.x - this.x;
                    const healthPercent = this.health / this.maxHealth;
                    if (Math.abs(dist) > 100) {
                        this.vx = dist > 0 ? MOVE_SPEED : -MOVE_SPEED;
                        this.facingRight = dist > 0;
                    }
                    // More jumps if low health (defensive)
                    if (healthPercent < 0.5 && Math.random() < 0.1 && !this.isJumping) {
                        this.vy = JUMP_STRENGTH;
                        this.isJumping = true;
                    } else if (Math.random() < 0.05 && !this.isJumping) {
                        this.vy = JUMP_STRENGTH;
                        this.isJumping = true;
                    }
                    if (now - this.lastAttackTime > ATTACK_COOLDOWN && Math.abs(dist) < 80) {
                        // Prefer kick if player is jumping
                        if (opponent.isJumping || Math.random() < 0.5) {
                            this.attack('punch');
                        } else {
                            this.attack('kick');
                        }
                    }
                    if (this.isBoss && now - this.lastSpecialTime > SPECIAL_COOLDOWN && Math.abs(dist) < 400) {
                        // Increase frequency if low health
                        if ((healthPercent < 0.5 && Math.random() < 0.1) || Math.random() < 0.05) {
                            this.lastSpecialTime = now;
                            const projX = this.facingRight ? this.x + this.width : this.x;
                            const projY = this.y + this.height / 2;
                            const projVx = this.facingRight ? 5 : -5;
                            projectiles.push(new Projectile(projX, projY, projVx, 0));
                        }
                    }
                    // AI blocking if low health
                    if (healthPercent < 0.3 && Math.random() < 0.2) {
                        this.isBlocking = true;
                    }
                } else {
                    const gp = navigator.getGamepads()[this.gamepadIndex];
                    if (gp) {
                        const leftX = gp.axes[0];
                        if (Math.abs(leftX) > 0.1) {
                            this.vx = leftX * MOVE_SPEED;
                            this.facingRight = leftX > 0;
                        }
                        if (gp.buttons[0].pressed && !this.isJumping) {
                            this.vy = JUMP_STRENGTH;
                            this.isJumping = true;
                        }
                        if (now - this.lastAttackTime > ATTACK_COOLDOWN) {
                            if (gp.buttons[1].pressed) {
                                this.attack('punch');
                            } else if (gp.buttons[2].pressed) {
                                this.attack('kick');
                            }
                        }
                    } else {
                        if (keys.has(this.keys.left)) this.vx -= MOVE_SPEED;
                        if (keys.has(this.keys.right)) this.vx += MOVE_SPEED;
                        if (this.vx !== 0) this.facingRight = this.vx > 0;
                        if (keys.has(this.keys.jump) && !this.isJumping) {
                            this.vy = JUMP_STRENGTH;
                            this.isJumping = true;
                        }
                        if (keys.has(this.keys.block)) this.isBlocking = true;
                        if (now - this.lastAttackTime > ATTACK_COOLDOWN) {
                            if (keys.has(this.keys.punch)) {
                                this.attack('punch');
                            } else if (keys.has(this.keys.kick)) {
                                this.attack('kick');
                            } else if (this.comboCount > 5 && keys.has(this.keys.super)) {
                                this.attack('super');
                            }
                        }
                    }
                }

                if (Math.abs(this.vx) > 0 && !this.isJumping) {
                    this.walkCycle += 0.2;
                }

                this.vy += GRAVITY;
                this.y += this.vy;
                this.x += this.vx;

                if (this.y + this.height > canvas.height) {
                    this.y = canvas.height - this.height;
                    this.vy = 0;
                    this.isJumping = false;
                }

                if (this.x < 0) this.x = 0;
                if (this.x + this.width > canvas.width) this.x = canvas.width - this.width;

                if (this.hitTimer > 0) this.hitTimer--;

                // Reset combo if timeout
                if (now - this.lastHitTime > 1000) {
                    this.comboCount = 0;
                }
            }

            attack(type) {
                this.isAttacking = true;
                this.attackType = type;
                this.lastAttackTime = Date.now();
                playBeep(600, 0.1); // Attack sound
                setTimeout(() => { this.isAttacking = false; }, 200);
            }

            draw() {
                ctx.save();
                if (!this.facingRight) {
                    ctx.translate(this.x + this.width / 2, 0);
                    ctx.scale(-1, 1);
                    ctx.translate(-(this.x + this.width / 2), 0);
                }

                ctx.fillStyle = this.color;
                ctx.fillRect(this.x + 10 * this.xScale, this.y + 30 * this.yScale, 20 * this.xScale, 50 * this.yScale);

                ctx.fillStyle = '#FFD700';
                ctx.beginPath();
                ctx.arc(this.x + 20 * this.xScale, this.y + 20 * this.yScale, 15 * this.xScale, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = 'black';
                ctx.beginPath();
                ctx.arc(this.x + 13 * this.xScale, this.y + 20 * this.yScale, 3 * this.xScale, 0, Math.PI * 2);
                ctx.arc(this.x + 27 * this.xScale, this.y + 20 * this.yScale, 3 * this.xScale, 0, Math.PI * 2);
                ctx.fill();

                const legOffset1 = this.isJumping ? 0 : Math.sin(this.walkCycle) * 5 * this.yScale;
                const legOffset2 = this.isJumping ? 0 : Math.sin(this.walkCycle + Math.PI) * 5 * this.yScale;
                ctx.fillStyle = this.color;
                ctx.fillRect(this.x + 10 * this.xScale, this.y + 80 * this.yScale + legOffset1, 10 * this.xScale, 20 * this.yScale - legOffset1);
                ctx.fillRect(this.x + 20 * this.xScale, this.y + 80 * this.yScale + legOffset2, 10 * this.xScale, 20 * this.yScale - legOffset2);

                ctx.fillRect(this.x, this.y + 40 * this.yScale, 10 * this.xScale, 30 * this.yScale);
                ctx.fillRect(this.x + 30 * this.xScale, this.y + 40 * this.yScale, 10 * this.xScale, 30 * this.yScale);

                if (this.isAttacking) {
                    ctx.fillStyle = 'orange';
                    if (this.attackType === 'punch') {
                        ctx.fillRect(this.x + 30 * this.xScale, this.y + 40 * this.yScale, 30 * this.xScale, 10 * this.yScale);
                        ctx.beginPath();
                        ctx.arc(this.x + 60 * this.xScale, this.y + 45 * this.yScale, 5 * this.xScale, 0, Math.PI * 2);
                        ctx.fill();
                    } else if (this.attackType === 'kick') {
                        ctx.fillRect(this.x + 20 * this.xScale, this.y + 80 * this.yScale, 30 * this.xScale, 10 * this.yScale);
                        ctx.fillRect(this.x + 50 * this.xScale, this.y + 80 * this.yScale, 5 * this.xScale, 10 * this.yScale);
                    } else if (this.attackType === 'super') {
                        ctx.fillStyle = 'purple';
                        ctx.fillRect(this.x + 30 * this.xScale, this.y + 30 * this.yScale, 50 * this.xScale, 20 * this.yScale);
                    }
                }

                if (this.isBlocking) {
                    ctx.fillStyle = 'blue';
                    ctx.globalAlpha = 0.5;
                    ctx.fillRect(this.x, this.y, this.width, this.height);
                    ctx.globalAlpha = 1;
                }

                ctx.restore();

                if (this.hitTimer > 0) {
                    ctx.save();
                    ctx.fillStyle = 'red';
                    ctx.globalAlpha = 0.5 + Math.sin(Date.now() / 50) * 0.2;
                    ctx.fillRect(this.x, this.y, this.width, this.height);
                    ctx.restore();
                }

                // Draw combo count if >1
                if (this.comboCount > 1) {
                    ctx.fillStyle = 'yellow';
                    ctx.font = '20px Arial';
                    ctx.fillText(`${this.comboCount}x Combo`, this.x + 20, this.y - 10);
                }
            }

            getAttackHitbox() {
                let range = ATTACK_RANGE;
                if (this.attackType === 'kick') range += 10;
                if (this.attackType === 'super') range += 20;
                return {
                    x: this.facingRight ? this.x + this.width : this.x - range,
                    y: this.y + (this.attackType === 'punch' ? 30 : 70),
                    width: range,
                    height: 20
                };
            }

            takeDamage(damage, attacker) {
                if (this === player1 && godMode) return;
                if (this.isBlocking) damage /= 2; // Reduce damage when blocking
                this.health = Math.max(0, this.health - damage);
                playBeep(200, 0.1); // Hit sound
                this.hitTimer = 5;
                const now = Date.now();
                if (now - attacker.lastHitTime < 1000) {
                    attacker.comboCount++;
                } else {
                    attacker.comboCount = 1;
                }
                attacker.lastHitTime = now;
            }
        }

        // Game variables
        let player1;
        let player2;
        let gameOver = false;
        let winner = null;
        let isPaused = false;
        let pauseScreen = 'main'; // main or combos
        let timer = MATCH_TIME;
        let lastTimerUpdate = Date.now();
        let mode = null; // 'multi' or 'single'
        let currentOpponent = 0;
        let opponents = [];
        let projectiles = [];
        let gameState = 'menu'; // 'menu', 'countdown', 'playing', 'over'
        let countdownTimer = COUNTDOWN_TIME;
        let countdownStart = 0;
        let godMode = false;

        const colors = ['red', 'green', 'purple', 'orange', 'pink', 'brown', 'cyan', 'magenta', 'lime', 'navy'];

        function startGame(selectedMode) {
            mode = selectedMode;
            modeSelect.style.display = 'none';
            canvas.style.display = 'block';
            instructions.style.display = 'block';
            player1 = new Player(100, 'blue', true);
            if (mode === 'multi') {
                player2 = new Player(canvas.width - 140, 'red', false);
            } else {
                opponents = colors.map(color => new Player(canvas.width - 140, color, false, true, false));
                opponents.push(new Player(canvas.width - 140, 'black', false, true, true));
                player2 = opponents[0];
            }
            timer = MATCH_TIME;
            gameOver = false;
            winner = null;
            isPaused = false;
            projectiles = [];
            gameState = 'countdown';
            countdownStart = Date.now();
            countdownTimer = COUNTDOWN_TIME;
        }

        document.getElementById('multiplayerBtn').addEventListener('click', () => startGame('multi'));
        document.getElementById('singleplayerBtn').addEventListener('click', () => startGame('single'));

        // Event listeners for gamepads
        window.addEventListener('gamepadconnected', (e) => {
            console.log(`Gamepad connected: ${e.gamepad.id}`);
        });

        // Collision detection
        function checkCollision(p1, p2, now) {
            if (p1.isAttacking) {
                const hitbox = p1.getAttackHitbox();
                if (hitbox.x < p2.x + p2.width &&
                    hitbox.x + hitbox.width > p2.x &&
                    hitbox.y < p2.y + p2.height &&
                    hitbox.y + hitbox.height > p2.y) {
                    let damage = ATTACK_DAMAGE + (p1.comboCount * 2); // Increase damage with combo
                    if (p1.attackType === 'super') damage *= 1.5;
                    p2.takeDamage(damage, p1);
                    addParticles(p2.x + 20, p2.y + 40);
                    p1.isAttacking = false;
                    if (p2.health <= 0) {
                        if (mode === 'single') {
                            currentOpponent++;
                            projectiles = []; // Clear projectiles on switch
                            if (currentOpponent < opponents.length) {
                                player2 = opponents[currentOpponent];
                                player2.health = player2.isBoss ? 150 : 100;
                                player2.x = canvas.width - 140;
                                player2.y = canvas.height - player2.height;
                            } else {
                                gameOver = true;
                                winner = 'Player 1 Wins Tournament!';
                            }
                        } else {
                            gameOver = true;
                            winner = 'Player 1';
                        }
                    }
                }
            }
            if (p2.isAttacking) {
                const hitbox = p2.getAttackHitbox();
                if (hitbox.x < p1.x + p1.width &&
                    hitbox.x + hitbox.width > p1.x &&
                    hitbox.y < p1.y + p1.height &&
                    hitbox.y + hitbox.height > p1.y) {
                    let damage = ATTACK_DAMAGE + (p2.comboCount * 2);
                    if (p2.attackType === 'super') damage *= 1.5;
                    p1.takeDamage(damage, p2);
                    addParticles(p1.x + 20, p1.y + 40);
                    p2.isAttacking = false;
                    if (p1.health <= 0) {
                        gameOver = true;
                        winner = mode === 'single' ? 'You Lose!' : 'Player 2';
                    }
                }
            }
        }

        function checkProjectileCollisions() {
            for (let i = projectiles.length - 1; i >= 0; i--) {
                let p = projectiles[i];
                p.update();
                if (p.x < 0 || p.x > canvas.width) {
                    projectiles.splice(i, 1);
                    continue;
                }
                // Check hit with player1
                if (p.x - p.radius < player1.x + player1.width &&
                    p.x + p.radius > player1.x &&
                    p.y - p.radius < player1.y + player1.height &&
                    p.y + p.radius > player1.y) {
                    player1.takeDamage(p.damage, player2);
                    addParticles(player1.x + 20, player1.y + 40);
                    projectiles.splice(i, 1);
                    continue;
                }
            }
        }

        // Draw health bars
        function drawHealthBars() {
            ctx.font = 'bold 16px Arial';
            ctx.textAlign = 'center';

            // Player 1
            ctx.strokeStyle = 'white';
            ctx.lineWidth = 2;
            ctx.strokeRect(20, 20, 200, 20);
            ctx.fillStyle = 'gray';
            ctx.fillRect(20, 20, 200, 20);
            ctx.fillStyle = player1.health > 50 ? 'green' : player1.health > 20 ? 'yellow' : 'red';
            ctx.fillRect(20, 20, (player1.health / player1.maxHealth) * 200, 20);
            ctx.fillStyle = 'white';
            ctx.fillText('Player 1', 120, 15);
            ctx.fillStyle = 'black';
            ctx.fillText(Math.round(player1.health), 120, 36);

            // Player 2
            ctx.strokeRect(canvas.width - 220, 20, 200, 20);
            ctx.fillStyle = 'gray';
            ctx.fillRect(canvas.width - 220, 20, 200, 20);
            ctx.fillStyle = player2.health > 50 ? 'green' : player2.health > 20 ? 'yellow' : 'red';
            ctx.fillRect(canvas.width - 220, 20, (player2.health / player2.maxHealth) * 200, 20);
            ctx.fillStyle = 'white';
            ctx.fillText(mode === 'multi' ? 'Player 2' : player2.isBoss ? 'Final Boss' : `Opponent ${currentOpponent + 1}`, canvas.width - 120, 15);
            ctx.fillStyle = 'black';
            ctx.fillText(Math.round(player2.health), canvas.width - 120, 36);
        }

        // Draw timer
        function drawTimer() {
            ctx.fillStyle = 'white';
            ctx.font = 'bold 30px Arial';
            ctx.fillText(timer, canvas.width / 2, 40);
        }

        // Update timer
        function updateTimer(now) {
            if (now - lastTimerUpdate >= 1000) {
                timer--;
                lastTimerUpdate = now;
                if (timer <= 0) {
                    gameOver = true;
                    if (player1.health > player2.health) {
                        winner = 'Player 1 Wins by Time!';
                    } else if (player2.health > player1.health) {
                        winner = mode === 'single' ? 'You Lose by Time!' : 'Player 2 Wins by Time!';
                    } else {
                        winner = 'Draw!';
                    }
                }
            }
        }

        // Draw background
        function drawBackground() {
            const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
            gradient.addColorStop(0, '#87CEEB');
            gradient.addColorStop(1, '#E0FFFF');
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.fillStyle = 'yellow';
            ctx.beginPath();
            ctx.arc(700, 100, 50, 0, Math.PI * 2);
            ctx.fill();

            function drawCloud(x, y, scale) {
                ctx.fillStyle = 'white';
                ctx.beginPath();
                ctx.arc(x, y, 30 * scale, 0, 2 * Math.PI);
                ctx.arc(x + 40 * scale, y, 25 * scale, 0, 2 * Math.PI);
                ctx.arc(x - 40 * scale, y, 25 * scale, 0, 2 * Math.PI);
                ctx.arc(x + 20 * scale, y - 20 * scale, 20 * scale, 0, 2 * Math.PI);
                ctx.fill();
            }
            drawCloud(100, 100, 1);
            drawCloud(300, 150, 0.8);
            drawCloud(600, 80, 1.2);

            ctx.fillStyle = '#808080';
            ctx.beginPath();
            ctx.moveTo(0, canvas.height - 50);
            ctx.lineTo(150, canvas.height - 250);
            ctx.lineTo(300, canvas.height - 50);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(250, canvas.height - 50);
            ctx.lineTo(400, canvas.height - 300);
            ctx.lineTo(550, canvas.height - 50);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(500, canvas.height - 50);
            ctx.lineTo(650, canvas.height - 200);
            ctx.lineTo(800, canvas.height - 50);
            ctx.fill();

            ctx.fillStyle = '#228B22';
            ctx.fillRect(0, canvas.height - 50, canvas.width, 50);
        }

        // Pause screen
        function drawPauseScreen() {
            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.fillStyle = 'white';
            ctx.font = '40px Arial';
            ctx.textAlign = 'center';

            if (pauseScreen === 'main') {
                ctx.fillText('Paused', canvas.width / 2, canvas.height / 2 - 100);
                ctx.font = '30px Arial';
                ctx.fillText('R - Resume', canvas.width / 2, canvas.height / 2 - 50);
                ctx.fillText('C - Combos Page', canvas.width / 2, canvas.height / 2);
                ctx.fillText('M - Rematch', canvas.width / 2, canvas.height / 2 + 50);
                ctx.fillText('Q - Main Menu', canvas.width / 2, canvas.height / 2 + 100);
            } else if (pauseScreen === 'combos') {
                ctx.fillText('Combos', canvas.width / 2, canvas.height / 2 - 100);
                ctx.font = '20px Arial';
                ctx.fillText('Basic Combo: Punch -> Kick (Increased damage on consecutive hits)', canvas.width / 2, canvas.height / 2 - 50);
                ctx.fillText('Jump Attack: Jump + Punch/Kick', canvas.width / 2, canvas.height / 2);
                ctx.fillText('Build combos by landing hits within 1 second', canvas.width / 2, canvas.height / 2 + 50);
                ctx.fillText('Press B to go back', canvas.width / 2, canvas.height / 2 + 100);
            }
        }

        // Handle pause inputs
        function handlePauseInputs() {
            if (keys.has('escape')) {
                isPaused = !isPaused;
                pauseScreen = 'main';
                keys.delete('escape');
            }
            if (isPaused) {
                if (pauseScreen === 'main') {
                    if (keys.has('r')) {
                        isPaused = false;
                        keys.delete('r');
                    } else if (keys.has('c')) {
                        pauseScreen = 'combos';
                        keys.delete('c');
                    } else if (keys.has('m')) {
                        startGame(mode);
                        keys.delete('m');
                    } else if (keys.has('q')) {
                        modeSelect.style.display = 'block';
                        canvas.style.display = 'none';
                        instructions.style.display = 'none';
                        isPaused = false;
                        player1 = null;
                        gameState = 'menu';
                        keys.delete('q');
                    }
                } else if (pauseScreen === 'combos') {
                    if (keys.has('b')) {
                        pauseScreen = 'main';
                        keys.delete('b');
                    }
                }
            }
            // God mode toggle
            if (keys.has('control') && keys.has('g')) {
                godMode = !godMode;
                keys.delete('g');
            }
        }

        // Rematch
        function rematch() {
            if (mode === 'single') {
                currentOpponent = 0;
            }
            projectiles = []; // Clear projectiles on rematch
            player1 = new Player(100, 'blue', true);
            player2 = mode === 'multi' ? new Player(canvas.width - 140, 'red', false) : opponents[0];
            timer = MATCH_TIME;
            gameOver = false;
            winner = null;
            gameState = 'countdown';
            countdownStart = Date.now();
            countdownTimer = COUNTDOWN_TIME;
        }

        // Draw countdown
        function drawCountdown(count) {
            ctx.fillStyle = 'white';
            ctx.font = 'bold 60px Arial';
            ctx.textAlign = 'center';
            ctx.fillText(count > 0 ? count : 'FIGHT!', canvas.width / 2, canvas.height / 2);
        }

        // Game loop
        function gameLoop() {
            const now = Date.now();

            if (!player1) {
                requestAnimationFrame(gameLoop);
                return;
            }

            ctx.clearRect(0, 0, canvas.width, canvas.height);
            drawBackground();

            handlePauseInputs();

            if (gameState === 'countdown') {
                const elapsed = (now - countdownStart) / 1000;
                const count = Math.ceil(COUNTDOWN_TIME - elapsed);
                if (count <= 0) {
                    gameState = 'playing';
                    lastTimerUpdate = now;
                }
                drawCountdown(count);
            } else if (gameState === 'playing' && !isPaused && !gameOver) {
                player1.update(player2, now);
                player2.update(player1, now);
                checkCollision(player1, player2, now);
                checkProjectileCollisions();
                updateParticles();
                updateTimer(now);
            }

            player1.draw();
            player2.draw();
            projectiles.forEach(p => p.draw());
            drawParticles();
            drawHealthBars();
            drawTimer();

            if (gameOver) {
                ctx.fillStyle = 'white';
                ctx.font = '40px Arial';
                ctx.textAlign = 'center';
                ctx.fillText(`${winner} Wins!`, canvas.width / 2, canvas.height / 2 - 50);
                ctx.font = '30px Arial';
                ctx.fillText('Press M for Rematch', canvas.width / 2, canvas.height / 2 + 50);
                if (keys.has('m')) {
                    rematch();
                    keys.delete('m');
                }
            }

            if (isPaused) {
                drawPauseScreen();
            }

            requestAnimationFrame(gameLoop);
        }

        gameLoop();
    </script>
</body>
</html>