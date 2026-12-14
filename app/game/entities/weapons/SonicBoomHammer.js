import { distanceSquared } from "@/lib/game-logic";
import { BaseWeapon } from "./BaseWeapon.js";

const BLEND_MODE_ADD = 1;

export class SonicBoomHammer extends BaseWeapon {
  constructor(scene, player) {
    super(scene, player);

    this.name = "WattWhacker";

    this.levelConfigs = {
      1: { damage: 65, pierce: 2, cooldown: 1900, knockback: 160, accuracy: 0.35, scale: 0.82 },
      2: { damage: 80, pierce: 2, cooldown: 1800, knockback: 170, accuracy: 0.38, scale: 0.84 },
      3: { damage: 95, pierce: 3, cooldown: 1700, knockback: 180, accuracy: 0.4, scale: 0.86 },
      4: { damage: 110, pierce: 3, cooldown: 1600, knockback: 190, accuracy: 0.42, scale: 0.88 },
      5: { damage: 130, pierce: 3, cooldown: 1500, knockback: 200, accuracy: 0.45, scale: 0.9 },
      6: { damage: 150, pierce: 4, cooldown: 1400, knockback: 220, accuracy: 0.48, scale: 0.92 },
      7: { damage: 175, pierce: 4, cooldown: 1300, knockback: 240, accuracy: 0.5, scale: 0.94 },
      8: { damage: 200, pierce: 5, cooldown: 1200, knockback: 260, accuracy: 0.55, scale: 1.05 },
    };

    this.currentLevel = 1;
    this.maxLevel = 8;
    this.stats = {
      range: 400,
      speed: 240,
      criticalChance: 0.12,
      shockRange: 150,
      shockDamage: 15,
      stunDuration: 800,
      ...this.levelConfigs[this.currentLevel],
    };

    this.effectColors = {
      primary: 0xd4d4d4,
      secondary: 0xffd700,
      energy: 0x87ceeb,
      maxLevel: 0xff4d4d,
      electric: 0x00ffff,
      lightning: 0x40e0ff,
    };

    this.maxProjectiles = 5;
    this.activeProjectiles = [];
    this.createProjectiles();
  }

  createProjectiles() {
    this.activeProjectiles.forEach((proj) => {
      if (proj.sprite) {
        if (proj.sprite.shockwave?.scene) proj.sprite.shockwave.destroy();
        if (proj.sprite.groundEffect?.scene) proj.sprite.groundEffect.destroy();
        if (proj.sprite.electricEffect?.scene) proj.sprite.electricEffect.destroy();
        if (proj.sprite.scene) proj.sprite.destroy();
      }
    });
    this.activeProjectiles = [];

    for (let i = 0; i < this.maxProjectiles; i++) {
      const sprite = this.scene.add.sprite(-1000, -1000, "weapon-hammer-projectile");
      sprite.setScale(this.stats.scale);
      sprite.setActive(false);
      sprite.setVisible(false);
      sprite.setTint(this.effectColors.primary);
      sprite.setDepth(6);

      const shockwave = this.scene.add.sprite(-1000, -1000, "weapon-hammer-projectile");
      shockwave.setScale(this.stats.scale * 1.4);
      shockwave.setAlpha(0.3);
      shockwave.setVisible(false);
      shockwave.setTint(this.effectColors.secondary);
      shockwave.setBlendMode(BLEND_MODE_ADD);
      shockwave.setDepth(5);
      sprite.shockwave = shockwave;

      if (this.currentLevel === this.maxLevel) {
        const electricEffect = this.scene.add.particles(0, 0, "weapon-hammer-projectile", {
          speed: { min: 60, max: 140 },
          angle: { min: 0, max: 360 },
          scale: { start: 0.35, end: 0.08 },
          alpha: { start: 0.85, end: 0 },
          lifespan: 400,
          quantity: 2,
          frequency: 60,
          tint: this.effectColors.electric,
          blendMode: BLEND_MODE_ADD,
          emitting: false,
        });
        electricEffect.setVisible(false);
        sprite.electricEffect = electricEffect;
      }

      this.activeProjectiles.push({
        sprite,
        active: false,
        angle: 0,
        pierceCount: this.stats.pierce,
        lastShockTime: 0,
        hitEnemies: new Set(),
      });
    }
  }

  getTargetPosition() {
    const enemies = this.scene.enemies || [];
    const rangeSq = this.stats.range * this.stats.range;
    const validEnemies = [];

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e || e.isDead || !e.active || !e.sprite?.active) continue;
      if (distanceSquared(this.player.x, this.player.y, e.sprite.x, e.sprite.y) <= rangeSq) {
        validEnemies.push(e);
      }
    }

    if (validEnemies.length > 0) {
      const targetEnemy = validEnemies[Math.floor(Math.random() * validEnemies.length)];
      const spread = (1 - this.stats.accuracy) * Math.PI * 0.5;
      const baseAngle = Math.atan2(targetEnemy.sprite.y - this.player.y, targetEnemy.sprite.x - this.player.x);
      const finalAngle = baseAngle + (Math.random() - 0.5) * spread;
      const targetDistance = this.stats.range * 0.8;
      return {
        x: this.player.x + Math.cos(finalAngle) * targetDistance,
        y: this.player.y + Math.sin(finalAngle) * targetDistance,
      };
    }

    const randomAngle = Math.random() * Math.PI * 2;
    return {
      x: this.player.x + Math.cos(randomAngle) * this.stats.range * 0.6,
      y: this.player.y + Math.sin(randomAngle) * this.stats.range * 0.6,
    };
  }

  fireProjectile(proj, time) {
    if (!proj?.sprite?.scene) return;

    proj.pierceCount = this.stats.pierce;
    proj.hitEnemies.clear();
    proj.active = true;

    const target = this.getTargetPosition();
    proj.angle = Math.atan2(target.y - this.player.y, target.x - this.player.x);

    proj.sprite.setActive(true);
    proj.sprite.setVisible(true);
    proj.sprite.setPosition(this.player.x, this.player.y);
    proj.sprite.rotation = proj.angle;

    if (proj.sprite.shockwave?.scene) {
      proj.sprite.shockwave.setPosition(this.player.x, this.player.y);
      proj.sprite.shockwave.setVisible(true);
      proj.sprite.shockwave.setAlpha(0.35);
    }

    if (proj.sprite.electricEffect?.scene) {
      proj.sprite.electricEffect.setPosition(this.player.x, this.player.y);
      proj.sprite.electricEffect.setVisible(true);
      proj.sprite.electricEffect.start();
    }

    this.lastFiredTime = time;
    this.scene.cameras?.main?.shake(80, 0.0018);
  }

  handleHit(enemy, proj) {
    if (!enemy || enemy.isDead || !enemy.active || !enemy.sprite?.active) return;
    if (proj.hitEnemies.has(enemy.id)) return;
    proj.hitEnemies.add(enemy.id);

    const isCritical = Math.random() < this.stats.criticalChance;
    const finalDamage = isCritical ? this.stats.damage * 2 : this.stats.damage;
    const hitX = enemy.sprite.x;
    const hitY = enemy.sprite.y;

    enemy.takeDamage(Math.round(finalDamage), proj.sprite.x, proj.sprite.y);

    if (enemy.sprite?.active && enemy.sprite.body && !enemy.isDead) {
      const angle = Math.atan2(hitY - proj.sprite.y, hitX - proj.sprite.x);
      const knockbackForce = isCritical ? this.stats.knockback * 1.4 : this.stats.knockback;
      enemy.sprite.body.velocity.x += Math.cos(angle) * knockbackForce;
      enemy.sprite.body.velocity.y += Math.sin(angle) * knockbackForce;
    }

    this.createHitEffect(hitX, hitY, isCritical);

    proj.pierceCount--;
    if (proj.pierceCount <= 0) {
      this.deactivateProjectile(proj);
    }
  }

  createHitEffect(x, y, isCritical) {
    if (!this.scene?.sys?.isActive()) return;
    const isMaxLevel = this.currentLevel === this.maxLevel;

    const impact = this.scene.add.sprite(x, y, "weapon-hammer-projectile");
    impact.setScale(0.3);
    impact.setTint(
      isMaxLevel ? this.effectColors.maxLevel : isCritical ? this.effectColors.secondary : this.effectColors.primary,
    );
    impact.setAlpha(0.8);
    impact.setDepth(9);

    this.scene.tweens.add({
      targets: impact,
      scale: isMaxLevel ? 1.5 : isCritical ? 1.25 : 0.95,
      alpha: 0,
      duration: 220,
      ease: "Power2",
      onComplete: () => {
        if (impact.scene) impact.destroy();
      },
    });

    if (isMaxLevel) {
      const particles = this.scene.add.particles(x, y, "weapon-hammer-projectile", {
        scale: { start: 0.14, end: 0 },
        speed: { min: 50, max: 140 },
        lifespan: 280,
        tint: this.effectColors.maxLevel,
        emitting: false,
      });
      particles.explode(8);
      this.scene.time.delayedCall(320, () => {
        if (particles.scene) particles.destroy();
      });
    }
  }

  levelUp() {
    if (this.currentLevel >= this.maxLevel) return false;

    this.currentLevel++;
    this.stats = { ...this.stats, ...this.levelConfigs[this.currentLevel] };
    this.createProjectiles();
    return true;
  }

  update(time, delta) {
    if (!super.update(time, delta)) return;

    const step = delta / 1000;
    const enemies = this.scene.enemies || [];
    const rangeSq = this.stats.range * this.stats.range;
    const collisionRadiusSq = 40 * 40;
    const shockRangeSq = this.stats.shockRange * this.stats.shockRange;

    for (let p = 0; p < this.activeProjectiles.length; p++) {
      const proj = this.activeProjectiles[p];
      if (!proj.active || !proj.sprite?.scene) continue;

      proj.sprite.x += Math.cos(proj.angle) * this.stats.speed * step;
      proj.sprite.y += Math.sin(proj.angle) * this.stats.speed * step;
      proj.sprite.rotation += 8 * step;

      if (proj.sprite.shockwave?.scene) {
        proj.sprite.shockwave.setPosition(proj.sprite.x, proj.sprite.y);
      }

      if (proj.sprite.electricEffect?.scene) {
        proj.sprite.electricEffect.setPosition(proj.sprite.x, proj.sprite.y);
      }

      if (this.currentLevel === this.maxLevel && time - proj.lastShockTime > 250) {
        proj.lastShockTime = time;
        for (let i = 0; i < enemies.length; i++) {
          const enemy = enemies[i];
          if (!enemy || enemy.isDead || !enemy.active || !enemy.sprite?.active) continue;

          if (distanceSquared(proj.sprite.x, proj.sprite.y, enemy.sprite.x, enemy.sprite.y) <= shockRangeSq) {
            enemy.takeDamage(this.stats.shockDamage);

            if (!enemy.isDead && enemy.active && !enemy.isStunned && enemy.sprite?.active) {
              enemy.isStunned = true;
              enemy.sprite.setTint(this.effectColors.electric);
              const line = this.scene.add
                .line(0, 0, proj.sprite.x, proj.sprite.y, enemy.sprite.x, enemy.sprite.y, this.effectColors.lightning)
                .setLineWidth(2)
                .setAlpha(0.8);

              this.scene.tweens.add({
                targets: line,
                alpha: 0,
                duration: 220,
                onComplete: () => {
                  if (line.scene) line.destroy();
                },
              });

              this.scene.time.delayedCall(this.stats.stunDuration, () => {
                enemy.isStunned = false;
                if (enemy.sprite?.scene && enemy.active && !enemy.isDead) {
                  enemy.sprite.clearTint();
                }
              });
            }
          }
        }
      }

      for (let i = 0; i < enemies.length; i++) {
        if (!proj.active) break;
        const enemy = enemies[i];
        if (!enemy || enemy.isDead || !enemy.active || !enemy.sprite?.active) continue;

        if (distanceSquared(proj.sprite.x, proj.sprite.y, enemy.sprite.x, enemy.sprite.y) < collisionRadiusSq) {
          this.handleHit(enemy, proj);
        }
      }

      if (proj.active && distanceSquared(proj.sprite.x, proj.sprite.y, this.player.x, this.player.y) > rangeSq) {
        this.deactivateProjectile(proj);
      }
    }
  }

  attack(time) {
    const proj = this.activeProjectiles.find((p) => !p.active);
    if (proj) {
      this.fireProjectile(proj, time);
    } else {
      this.lastFiredTime = time;
    }
  }

  deactivateProjectile(proj) {
    if (!proj) return;
    proj.active = false;
    proj.hitEnemies.clear();
    if (proj.sprite?.scene) {
      proj.sprite.setActive(false).setVisible(false);
      if (proj.sprite.shockwave?.scene) {
        proj.sprite.shockwave.setVisible(false);
      }
      if (proj.sprite.electricEffect?.scene) {
        proj.sprite.electricEffect.stop();
        proj.sprite.electricEffect.setVisible(false);
      }
    }
  }
}

export default SonicBoomHammer;
