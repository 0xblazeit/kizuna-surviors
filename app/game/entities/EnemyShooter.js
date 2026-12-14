import EnemyBasic from "./EnemyBasic";

class EnemyShooter extends EnemyBasic {
  constructor(scene, x, y, texture, config = {}) {
    const shooterConfig = {
      maxHealth: 110,
      moveSpeed: 1.2 + Math.random() * 0.25,
      defense: 0,
      attackSpeed: 1,
      attackDamage: 12,
      scale: 0.5,
      trailTint: 0xff4d4d,
      attackRange: 420,
      ...config,
    };

    super(scene, x, y, texture, shooterConfig);

    this.type = "shooter";
    this.separationRadius = 110;
    this.baseSeparationForce = 0.7;
    this.maxSeparationForce = 2.4;

    this.projectiles = new Set();
    this.projectilePool = [];
    this.projectileTimers = new Map();
    this.projectileSpeed = 280;
    this.projectileLifetime = 3500;
    this.attackCooldown = 2200;
    this.minAttackDistance = 120;

    if (this.sprite) {
      this.sprite.setDepth(8);
      if (this.sprite.body) {
        this.sprite.body.setCollideWorldBounds(true);
        this.sprite.body.setCircle(18);
        this.sprite.body.setOffset(10, 10);
        this.sprite.body.setBounce(0.1);
        this.sprite.body.setDrag(100);
      }
    }

    this.initProjectilePool();
  }

  initProjectilePool() {
    const poolSize = 4;

    for (let i = 0; i < poolSize; i++) {
      const projectile = this.scene.add.sprite(-1000, -1000, "weapon-skull-projectile");
      projectile.setActive(false);
      projectile.setVisible(false);
      projectile.setScale(0.55);
      projectile.setDepth(7);

      this.scene.physics.add.existing(projectile);
      if (projectile.body) {
        projectile.body.setCircle(8);
        projectile.body.setOffset(8, 8);
        projectile.body.enable = false;
      }

      // Register ONE overlap collider per pooled projectile instead of per shot
      let collider = null;
      if (this.scene.player?.sprite) {
        collider = this.scene.physics.add.overlap(
          projectile,
          this.scene.player.sprite,
          this.onProjectileHitPlayer,
          (proj) => proj.active && !this.scene?.player?.isDead,
          this,
        );
      }
      projectile._playerCollider = collider;

      this.projectilePool.push(projectile);
    }
  }

  getProjectile() {
    return this.projectilePool.find((p) => p && !p.active && p.scene) || null;
  }

  shootProjectile() {
    if (!this.targetPlayer?.sprite || this.targetPlayer.isDead || !this.sprite) return;

    const projectile = this.getProjectile();
    if (!projectile) return;

    const dx = this.targetPlayer.sprite.x - this.sprite.x;
    const dy = this.targetPlayer.sprite.y - this.sprite.y;
    const angle = Math.atan2(dy, dx);

    projectile.setPosition(this.sprite.x, this.sprite.y);
    projectile.setActive(true);
    projectile.setVisible(true);
    projectile.rotation = angle;

    if (projectile.body) {
      projectile.body.enable = true;
      projectile.body.setVelocity(Math.cos(angle) * this.projectileSpeed, Math.sin(angle) * this.projectileSpeed);
    }

    this.projectiles.add(projectile);

    const existingTimer = this.projectileTimers.get(projectile);
    if (existingTimer) {
      existingTimer.remove(false);
    }

    const timer = this.scene.time.delayedCall(this.projectileLifetime, () => {
      this.projectileTimers.delete(projectile);
      this.deactivateProjectile(projectile);
    });
    this.projectileTimers.set(projectile, timer);

    this.playShootEffect();
  }

  playShootEffect() {
    if (!this.scene || !this.sprite) return;
    const flash = this.scene.add.sprite(this.sprite.x, this.sprite.y, "weapon-skull-projectile");
    flash.setScale(0.3);
    flash.setAlpha(0.7);
    flash.setTint(0xff0000);
    flash.setDepth(9);

    this.scene.tweens.add({
      targets: flash,
      scale: 0.1,
      alpha: 0,
      duration: 180,
      ease: "Power2",
      onComplete: () => {
        if (flash.scene) flash.destroy();
      },
    });
  }

  deactivateProjectile(projectile) {
    if (!projectile) return;

    const timer = this.projectileTimers.get(projectile);
    if (timer) {
      timer.remove(false);
      this.projectileTimers.delete(projectile);
    }

    if (projectile.scene) {
      projectile.setActive(false);
      projectile.setVisible(false);
      projectile.setPosition(-1000, -1000);
      if (projectile.body) {
        projectile.body.setVelocity(0, 0);
        projectile.body.enable = false;
      }
    }
    this.projectiles.delete(projectile);
  }

  deactivateAllProjectiles() {
    for (const projectile of this.projectilePool) {
      this.deactivateProjectile(projectile);
    }
  }

  onProjectileHitPlayer(projectile) {
    if (!projectile?.active) return;

    const player = this.targetPlayer || this.scene?.player;
    if (player && !player.isDead) {
      const dmg = this.attackDamage || this.stats.attackDamage || this.stats.damage || 10;
      player.takeDamage(dmg);
    }

    this.deactivateProjectile(projectile);
  }

  onDespawn() {
    super.onDespawn();
    this.deactivateAllProjectiles();
  }

  onBeforeDie() {
    this.deactivateAllProjectiles();
  }

  getRewardConfig() {
    return {
      coinChance: 0.45,
      coinValue: 100,
      xpChance: 0.7,
      xpValue: 150,
      xpScale: 0.16,
    };
  }

  update(time, _delta) {
    if (!this.active || this.isDead || !this.sprite || !this.sprite.body || this.isStunned) return;

    if (!this.targetPlayer) {
      this.targetPlayer = this.scene?.player;
    }
    if (!this.targetPlayer?.sprite || this.targetPlayer.isDead) {
      this.sprite.body.setVelocity(0, 0);
      return;
    }

    const dx = this.targetPlayer.sprite.x - this.sprite.x;
    const dy = this.targetPlayer.sprite.y - this.sprite.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (this.movementEnabled && !this.isStaggered) {
      const separation = this.calculateSeparation();

      if (distance > 0.001 && distance < this.minAttackDistance) {
        this.sprite.body.setVelocity(
          ((-dx / distance) * this.moveSpeed + separation.x) * 60,
          ((-dy / distance) * this.moveSpeed + separation.y) * 60,
        );
      } else if (distance > this.attackRange) {
        this.sprite.body.setVelocity(
          ((dx / distance) * this.moveSpeed + separation.x) * 60,
          ((dy / distance) * this.moveSpeed + separation.y) * 60,
        );
      } else {
        this.sprite.body.setVelocity(separation.x * 60, separation.y * 60);
      }

      this.sprite.setFlipX(dx < 0);

      if (time > this.lastTrailTime + 220) {
        this.createTrailEffect();
        this.lastTrailTime = time;
      }
    }

    if (
      !this.isStaggered &&
      distance <= this.attackRange &&
      distance >= this.minAttackDistance &&
      time - this.lastAttackTime >= this.attackCooldown
    ) {
      this.shootProjectile();
      this.lastAttackTime = time;
    }
  }

  destroyPermanent() {
    this.deactivateAllProjectiles();
    for (const projectile of this.projectilePool) {
      if (projectile._playerCollider && this.scene?.physics?.world) {
        this.scene.physics.world.removeCollider(projectile._playerCollider);
      }
      if (projectile?.scene) {
        projectile.destroy();
      }
    }
    this.projectilePool = [];
    this.projectiles.clear();
    this.projectileTimers.clear();
    super.destroyPermanent();
  }
}

export default EnemyShooter;
