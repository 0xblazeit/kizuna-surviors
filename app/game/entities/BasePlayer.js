const BLEND_MODE_ADD = 1;

class BasePlayer {
  constructor(scene, x, y, texture, config = {}) {
    this.scene = scene;

    this.sprite = scene.add.sprite(x, y, texture);
    this.sprite.setScale(config.scale || 1);
    this.sprite.setDepth(10);

    scene.physics.add.existing(this.sprite);
    if (this.sprite.body) {
      this.sprite.body.setCollideWorldBounds(true);
    }

    this.movementState = {
      direction: "right",
      isMoving: false,
    };

    const initialDamage = config.attackDamage ?? config.damage ?? 10;
    const initialMaxHealth = config.maxHealth ?? 100;

    this.stats = {
      moveSpeed: config.moveSpeed ?? 3,
      maxHealth: initialMaxHealth,
      currentHealth: initialMaxHealth,
      damage: initialDamage,
      attackDamage: initialDamage,
      defense: config.defense ?? 0,
    };

    this.isStunned = false;
    this.lastTrailTime = 0;
    this.lastX = x;
    this.lastY = y;
    this.trailConfig = {
      spawnInterval: config.trailSpawnInterval || 120,
      fadeSpeed: config.trailFadeSpeed || 350,
      startAlpha: config.trailStartAlpha || 0.6,
      tint: config.trailTint || 0xffffff,
    };
  }

  get body() {
    return this.sprite?.body ?? null;
  }

  get x() {
    return this.sprite ? this.sprite.x : 0;
  }

  get y() {
    return this.sprite ? this.sprite.y : 0;
  }

  set x(value) {
    if (this.sprite) {
      this.sprite.x = value;
    }
  }

  set y(value) {
    if (this.sprite) {
      this.sprite.y = value;
    }
  }

  handleMovement(input) {
    if (this.isStunned || !input || !this.sprite || !this.sprite.active) return;

    let dx = 0;
    let dy = 0;

    if (input.left) dx -= 1;
    if (input.right) dx += 1;
    if (input.up) dy -= 1;
    if (input.down) dy += 1;

    if (dx !== 0 && dy !== 0) {
      dx *= Math.SQRT1_2;
      dy *= Math.SQRT1_2;
    }

    const bounds = this.scene?.physics?.world?.bounds;
    const nextX = this.sprite.x + dx * this.stats.moveSpeed;
    const nextY = this.sprite.y + dy * this.stats.moveSpeed;

    if (bounds) {
      const pad = 20;
      this.sprite.x = Math.min(Math.max(nextX, pad), bounds.width - pad);
      this.sprite.y = Math.min(Math.max(nextY, pad), bounds.height - pad);
    } else {
      this.sprite.x = nextX;
      this.sprite.y = nextY;
    }

    if (dx < 0) {
      this.sprite.setFlipX(true);
    } else if (dx > 0) {
      this.sprite.setFlipX(false);
    }
  }

  update() {
    if (!this.sprite?.active) return;

    const hasMoved = this.lastX !== this.sprite.x || this.lastY !== this.sprite.y;
    if (hasMoved) {
      const currentTime = this.scene?.time?.now ?? Date.now();
      if (currentTime - this.lastTrailTime >= this.trailConfig.spawnInterval) {
        this.createTrailEffect();
        this.lastTrailTime = currentTime;
      }
    }

    this.lastX = this.sprite.x;
    this.lastY = this.sprite.y;

    if (this.healthBar?.container) {
      this.healthBar.container.setPosition(this.sprite.x, this.sprite.y + this.healthBar.spacing);
    }
  }

  updateHealthBar() {
    if (!this.healthBar?.bar) return;

    const maxHealth = Math.max(1, this.stats.maxHealth);
    const healthPercent = Math.max(0, Math.min(1, this.stats.currentHealth / maxHealth));
    this.healthBar.bar.width = this.healthBar.width * healthPercent;

    let color = 0xff4444;
    if (healthPercent > 0.6) {
      color = 0x00ff00;
    } else if (healthPercent > 0.3) {
      color = 0xffff00;
    }
    this.healthBar.bar.setFillStyle(color);
  }

  createTrailEffect() {
    if (!this.scene || !this.sprite?.active) return;

    const trail = this.scene.add.sprite(this.sprite.x, this.sprite.y, this.sprite.texture.key, this.sprite.frame?.name);

    trail.setScale(this.sprite.scaleX);
    trail.setFlipX(this.sprite.flipX);
    trail.setOrigin(this.sprite.originX, this.sprite.originY);
    trail.setDepth(this.sprite.depth - 1);
    trail.setAlpha(this.trailConfig.startAlpha * 0.6);
    trail.setTint(this.trailConfig.tint);
    trail.setBlendMode(BLEND_MODE_ADD);

    this.scene.tweens.add({
      targets: trail,
      alpha: 0,
      duration: this.trailConfig.fadeSpeed,
      ease: "Linear",
      onComplete: () => {
        if (trail?.scene) {
          trail.destroy();
        }
      },
    });
  }

  takeDamage(amount) {
    const damage = Math.max(1, Number(amount) || 1);
    const damageAfterDefense = Math.max(1, Math.round(damage - (this.stats.defense || 0)));
    this.stats.currentHealth = Math.max(0, this.stats.currentHealth - damageAfterDefense);
    return damageAfterDefense;
  }

  heal(amount) {
    const healAmount = Math.max(0, Number(amount) || 0);
    this.stats.currentHealth = Math.min(this.stats.maxHealth, this.stats.currentHealth + healAmount);
  }

  onDeath() {
    if (this.sprite) {
      this.sprite.destroy();
      this.sprite = null;
    }
  }

  destroy() {
    if (this.healthBar?.container) {
      this.healthBar.container.destroy();
      this.healthBar = null;
    }
    if (this.sprite) {
      this.sprite.destroy();
      this.sprite = null;
    }
  }
}

export default BasePlayer;
