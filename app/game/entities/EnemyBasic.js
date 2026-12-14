import { distanceSquared } from "@/lib/game-logic";
import BasePlayer from "./BasePlayer";
import Coin from "./Coin";
import XPGem from "./XPGem";

const BLEND_MODE_NORMAL = 0;
const BLEND_MODE_ADD = 1;

let nextEnemyId = 1;

class EnemyBasic extends BasePlayer {
  constructor(scene, x, y, texture, config = {}) {
    const enemyConfig = {
      maxHealth: 100,
      moveSpeed: 1.5 + Math.random() * 0.3,
      defense: 0,
      attackSpeed: 1,
      attackDamage: 8,
      scale: 0.4,
      trailTint: 0x3498db,
      attackRange: 55,
      ...config,
    };

    super(scene, x, y, texture, enemyConfig);

    this.id = nextEnemyId++;
    this.type = "basic";
    this.isStaggered = false;
    this.hitFlashDuration = 180;
    this.staggerDuration = 350;
    this.knockbackForce = 6;
    this.isDead = false;
    this.active = false;

    this.health = enemyConfig.maxHealth;
    this.maxHealth = enemyConfig.maxHealth;
    this.moveSpeed = enemyConfig.moveSpeed;
    this.attackDamage = enemyConfig.attackDamage;
    this.trailTint = enemyConfig.trailTint;

    this.targetPlayer = scene.player || null;
    this.movementEnabled = true;
    this.minDistance = 20;
    this.lastMoveTime = 0;
    this.separationRadius = 56;
    this.baseSeparationForce = 0.5;
    this.maxSeparationForce = 1.8;
    this.lastTrailTime = 0;

    this.attackRange = enemyConfig.attackRange;
    this.lastAttackTime = 0;
    this.attackCooldown = 1000;

    if (this.sprite) {
      this.sprite.setDepth(8);
    }
  }

  onSpawn() {
    this.targetPlayer = this.scene?.player || null;
    this.isStaggered = false;
    this.isStunned = false;
    this.movementEnabled = true;
    this.lastAttackTime = 0;
    this.lastTrailTime = 0;
    delete this.originalMoveSpeed;
  }

  onDespawn() {
    this.isStaggered = false;
    this.isStunned = false;
    this.movementEnabled = false;
    delete this.originalMoveSpeed;
  }

  getRewardConfig() {
    return {
      coinChance: 0.3,
      coinValue: 10,
      xpChance: 0.5,
      xpValue: 50,
      xpScale: 0.15,
    };
  }

  update(time, delta) {
    if (!this.active || this.isDead || !this.sprite || !this.movementEnabled || this.isStunned) return;

    if (!this.targetPlayer) {
      this.targetPlayer = this.scene?.player;
    }
    if (!this.targetPlayer || this.targetPlayer.isDead) return;

    if (this.isStaggered) return;

    const dx = this.targetPlayer.x - this.sprite.x;
    const dy = this.targetPlayer.y - this.sprite.y;
    const distSq = dx * dx + dy * dy;

    if (distSq <= this.attackRange * this.attackRange && time > this.lastAttackTime + this.attackCooldown) {
      this.attack();
      this.lastAttackTime = time;
    }

    if (distSq > this.minDistance * this.minDistance) {
      const distance = Math.sqrt(distSq);
      const stepScale = Math.min(2.5, delta / 16);
      const separation = this.calculateSeparation();

      const nx = dx / distance;
      const ny = dy / distance;

      this.sprite.x += (nx * this.moveSpeed + separation.x) * stepScale;
      this.sprite.y += (ny * this.moveSpeed + separation.y) * stepScale;
      this.sprite.setFlipX(dx < 0);
    }

    if (time > this.lastTrailTime + 220) {
      this.createTrailEffect();
      this.lastTrailTime = time;
    }
  }

  updateOffScreen(_time, delta) {
    if (!this.active || this.isDead || !this.sprite || !this.movementEnabled) return;
    if (!this.targetPlayer) {
      this.targetPlayer = this.scene?.player;
    }
    if (!this.targetPlayer || this.targetPlayer.isDead) return;

    const dx = this.targetPlayer.x - this.sprite.x;
    const dy = this.targetPlayer.y - this.sprite.y;
    const distSq = dx * dx + dy * dy;

    if (distSq > this.minDistance * this.minDistance) {
      const distance = Math.sqrt(distSq);
      const stepScale = Math.min(2.5, delta / 16);
      this.sprite.x += (dx / distance) * this.moveSpeed * stepScale;
      this.sprite.y += (dy / distance) * this.moveSpeed * stepScale;
      this.sprite.setFlipX(dx < 0);
    }
  }

  calculateSeparation() {
    let sepX = 0;
    let sepY = 0;
    let neighborCount = 0;

    const enemies = this.scene?.enemies;
    if (!enemies || enemies.length <= 1) {
      return { x: 0, y: 0 };
    }

    const radius = this.separationRadius;
    const radiusSq = radius * radius;
    const myX = this.sprite.x;
    const myY = this.sprite.y;

    for (let i = 0; i < enemies.length; i++) {
      const other = enemies[i];
      if (!other || other === this || other.isDead || !other.active || !other.sprite?.active) continue;

      const dx = myX - other.sprite.x;
      const dy = myY - other.sprite.y;
      const distSq = dx * dx + dy * dy;

      if (distSq > 0.001 && distSq < radiusSq) {
        const dist = Math.sqrt(distSq);
        const force = (radius - dist) / radius;
        sepX += (dx / dist) * force;
        sepY += (dy / dist) * force;
        neighborCount++;
      }
    }

    if (neighborCount > 0) {
      sepX = (sepX / neighborCount) * this.baseSeparationForce;
      sepY = (sepY / neighborCount) * this.baseSeparationForce;

      if (this.targetPlayer) {
        const playerDistSq = distanceSquared(myX, myY, this.targetPlayer.x, this.targetPlayer.y);
        const rangeLimit = this.attackRange * 2;
        if (playerDistSq < rangeLimit * rangeLimit) {
          const playerDist = Math.sqrt(playerDistSq);
          const proximityScale = Math.max(1, ((rangeLimit - playerDist) / rangeLimit) * this.maxSeparationForce);
          sepX *= proximityScale;
          sepY *= proximityScale;
        }
      }
    }

    return { x: sepX, y: sepY };
  }

  createTrailEffect() {
    if (!this.scene || !this.sprite || !this.active || this.isDead) return;

    const trail = this.scene.add.sprite(this.sprite.x, this.sprite.y, this.sprite.texture.key);
    trail.setAlpha(0.22);
    trail.setScale(this.sprite.scaleX, this.sprite.scaleY);
    trail.setTint(this.trailTint);
    trail.setDepth(this.sprite.depth - 1);
    trail.setFlipX(this.sprite.flipX);

    this.scene.tweens.add({
      targets: trail,
      alpha: 0,
      duration: 180,
      ease: "Power2",
      onComplete: () => {
        if (trail.scene) trail.destroy();
      },
    });
  }

  attack() {
    if (this.isDead || !this.active || !this.targetPlayer || this.targetPlayer.isDead) return;

    const distSq = distanceSquared(this.sprite.x, this.sprite.y, this.targetPlayer.x, this.targetPlayer.y);
    if (distSq <= this.attackRange * this.attackRange) {
      const dmg = this.attackDamage || this.stats.attackDamage || this.stats.damage || 8;
      this.targetPlayer.takeDamage(dmg);

      if (this.sprite?.active) {
        const baseScaleX = this.sprite.scaleX;
        const baseScaleY = this.sprite.scaleY;
        this.scene.tweens.add({
          targets: this.sprite,
          scaleX: baseScaleX * 1.15,
          scaleY: baseScaleY * 1.15,
          duration: 90,
          yoyo: true,
          ease: "Quad.easeInOut",
        });
      }
    }
  }

  onBeforeDie() {
    // Subclass hook for extra cleanup before returning to pool
  }

  die() {
    if (this.isDead) return;

    this.isDead = true;
    this.active = false;
    this.movementEnabled = false;

    if (this.sprite?.body) {
      this.sprite.body.setVelocity(0, 0);
      this.sprite.body.enable = false;
    }

    this.onBeforeDie();

    if (this.scene) {
      if (this.scene.gameState) {
        this.scene.gameState.kills += 1;
        this.scene.killsText?.setText(`Kills: ${this.scene.gameState.kills}`);
      }

      const idx = this.scene.enemies?.indexOf(this) ?? -1;
      if (idx > -1) {
        this.scene.enemies.splice(idx, 1);
      }

      this.spawnRewards();

      // Single authoritative wave completion check
      if (
        this.scene.gameState &&
        !this.scene.gameState.isGameOver &&
        this.scene.gameState.enemiesRemainingInWave <= 0 &&
        this.scene.enemies.length === 0
      ) {
        this.scene.startNextWave();
      }
    }

    if (this.sprite && this.scene?.tweens) {
      this.scene.tweens.killTweensOf(this.sprite);
      this.scene.tweens.add({
        targets: this.sprite,
        alpha: 0,
        scaleX: this.sprite.scaleX * 1.35,
        scaleY: this.sprite.scaleY * 1.35,
        duration: 220,
        ease: "Power2",
        onComplete: () => {
          this.scene?.enemyPool?.despawn(this);
        },
      });
    } else {
      this.scene?.enemyPool?.despawn(this);
    }
  }

  takeDamage(amount, sourceX, sourceY) {
    if (this.isDead || !this.active) return;

    const rawDamage = Math.max(1, Math.round(Number(amount) || 1));
    const actualDamage = Math.max(1, rawDamage - (this.stats.defense || 0));
    this.health -= actualDamage;

    this.showDamageNumber(actualDamage);

    if (this.health <= 0) {
      this.die();
      return;
    }

    if (this.sprite?.active) {
      this.sprite.setAlpha(1);
      this.sprite.setBlendMode(BLEND_MODE_ADD);
      this.sprite.setTint(0xffffff);

      this.scene?.time?.delayedCall(this.hitFlashDuration, () => {
        if (this.sprite?.scene && this.active && !this.isDead) {
          this.sprite.setBlendMode(BLEND_MODE_NORMAL);
          this.sprite.clearTint();
        }
      });
    }

    if (sourceX !== undefined && sourceY !== undefined) {
      this.applyKnockback(sourceX, sourceY);
    }
  }

  applyKnockback(sourceX, sourceY) {
    if (!this.sprite || this.isDead || !this.active) return;

    const dx = this.sprite.x - sourceX;
    const dy = this.sprite.y - sourceY;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance === 0) return;

    this.sprite.x += (dx / distance) * this.knockbackForce;
    this.sprite.y += (dy / distance) * this.knockbackForce;

    this.movementEnabled = false;
    this.isStaggered = true;

    this.scene?.time?.delayedCall(this.staggerDuration, () => {
      if (!this.isDead && this.active) {
        this.movementEnabled = true;
        this.isStaggered = false;
      }
    });
  }

  showDamageNumber(damage) {
    if (!this.sprite || !this.scene?.sys?.isActive()) return;

    const damageText = this.scene.add
      .text(this.sprite.x, this.sprite.y - 20, String(damage), {
        fontFamily: "VT323",
        fontSize: "18px",
        fill: "#ffffff",
        stroke: "#000000",
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setDepth(100);

    this.scene.tweens.add({
      targets: damageText,
      y: damageText.y - 28,
      alpha: 0,
      duration: 550,
      ease: "Power2",
      onComplete: () => {
        if (damageText.scene) damageText.destroy();
      },
    });
  }

  spawnRewards() {
    if (!this.sprite || !this.scene) return;

    const rewards = this.getRewardConfig();

    if (Math.random() < rewards.coinChance) {
      const coins = Coin.spawnConsolidated(this.scene, this.sprite.x, this.sprite.y, rewards.coinValue);
      if (coins && this.scene.coins) {
        this.scene.coins.push(...coins);
      }
    }

    if (Math.random() < rewards.xpChance) {
      const offsetX = (Math.random() - 0.5) * 20;
      const offsetY = (Math.random() - 0.5) * 20;
      const xpGem = XPGem.spawn(
        this.scene,
        this.sprite.x + offsetX,
        this.sprite.y + offsetY,
        rewards.xpValue,
        rewards.xpScale,
      );
      if (xpGem && this.scene.xpGems) {
        this.scene.xpGems.push(xpGem);
      }
    }
  }

  destroy() {
    if (this.scene?.enemyPool) {
      this.scene.enemyPool.despawn(this);
    } else {
      this.destroyPermanent();
    }
  }

  destroyPermanent() {
    this.isDead = true;
    this.active = false;
    this.onBeforeDie();
    super.destroy();
  }
}

export default EnemyBasic;
