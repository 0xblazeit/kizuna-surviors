import EnemyAdvanced from "./EnemyAdvanced";

class EnemyEpic extends EnemyAdvanced {
  constructor(scene, x, y, texture, config = {}) {
    const epicConfig = {
      maxHealth: 600,
      moveSpeed: 2.3 + Math.random() * 0.3,
      defense: 6,
      attackSpeed: 1.4,
      attackDamage: 20,
      scale: 0.55,
      trailTint: 0xff0000,
      attackRange: 100,
      ...config,
    };

    super(scene, x, y, texture, epicConfig);

    this.type = "epic";
    this.separationRadius = 110;
    this.baseSeparationForce = 0.9;
    this.maxSeparationForce = 3.0;
    this.minAttackDistance = 45;

    if (this.sprite) {
      this.sprite.setDepth(9);
      if (this.sprite.body) {
        this.sprite.body.setCollideWorldBounds(true);
        this.sprite.body.setCircle(20);
        this.sprite.body.setOffset(12, 12);
        this.sprite.body.setBounce(0.1);
        this.sprite.body.setDrag(100);
      }
    }

    this.createAura();
  }

  createAura() {
    if (!this.scene || !this.sprite) return;
    this.aura = this.scene.add.circle(this.sprite.x, this.sprite.y, 24, 0xff3333, 0.25);
    this.aura.setDepth(this.sprite.depth - 1);
    this.aura.setVisible(false);

    this.auraTween = this.scene.tweens.add({
      targets: this.aura,
      scale: { from: 0.85, to: 1.25 },
      alpha: { from: 0.28, to: 0.1 },
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
      paused: true,
    });
  }

  onSpawn() {
    super.onSpawn();
    if (this.aura && this.sprite) {
      this.aura.setPosition(this.sprite.x, this.sprite.y);
      this.aura.setVisible(true);
      this.auraTween?.resume();
    }
  }

  onDespawn() {
    super.onDespawn();
    if (this.aura) {
      this.aura.setVisible(false);
      this.aura.setPosition(-1000, -1000);
      this.auraTween?.pause();
    }
  }

  onBeforeDie() {
    if (this.aura) {
      this.aura.setVisible(false);
      this.auraTween?.pause();
    }
  }

  getRewardConfig() {
    return {
      coinChance: 0.5,
      coinValue: 120,
      xpChance: 0.8,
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

    if (this.aura) {
      this.aura.setPosition(this.sprite.x, this.sprite.y);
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

    if (!this.isStaggered && distance <= this.attackRange && time - this.lastAttackTime >= this.attackCooldown) {
      this.attack();
      this.lastAttackTime = time;
    }
  }

  destroyPermanent() {
    if (this.auraTween) {
      this.auraTween.stop();
      this.auraTween = null;
    }
    if (this.aura) {
      if (this.aura.scene) this.aura.destroy();
      this.aura = null;
    }
    super.destroyPermanent();
  }
}

export default EnemyEpic;
