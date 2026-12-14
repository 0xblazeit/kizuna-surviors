import { distanceSquared } from "@/lib/game-logic";
import { BaseWeapon } from "./BaseWeapon.js";

const BLEND_MODE_ADD = 1;

export class MagicWandWeapon extends BaseWeapon {
  constructor(scene, player) {
    super(scene, player);

    this.name = "Shamir's Shard";

    this.effectColors = {
      primary: 0x00ffff,
      secondary: 0xff00ff,
      energy: 0xf0f0ff,
    };

    this.levelConfigs = {
      1: {
        damage: 8,
        pierce: 2,
        cooldown: 800,
        magicPower: 15,
        criticalChance: 0.08,
        range: 300,
        scale: 0.45,
        speed: 260,
        elementalDamage: 2,
      },
      2: {
        damage: 12,
        pierce: 3,
        cooldown: 700,
        magicPower: 20,
        criticalChance: 0.1,
        range: 350,
        scale: 0.5,
        speed: 280,
        elementalDamage: 3,
      },
      3: {
        damage: 16,
        pierce: 3,
        cooldown: 600,
        magicPower: 25,
        criticalChance: 0.12,
        range: 400,
        scale: 0.55,
        speed: 300,
        elementalDamage: 4,
      },
      4: {
        damage: 20,
        pierce: 4,
        cooldown: 500,
        magicPower: 30,
        criticalChance: 0.15,
        range: 450,
        scale: 0.6,
        speed: 320,
        elementalDamage: 5,
      },
      5: {
        damage: 25,
        pierce: 4,
        cooldown: 400,
        magicPower: 35,
        criticalChance: 0.17,
        range: 500,
        scale: 0.6,
        speed: 340,
        elementalDamage: 6,
      },
      6: {
        damage: 30,
        pierce: 5,
        cooldown: 300,
        magicPower: 40,
        criticalChance: 0.2,
        range: 550,
        scale: 0.61,
        speed: 360,
        elementalDamage: 8,
      },
      7: {
        damage: 35,
        pierce: 5,
        cooldown: 220,
        magicPower: 45,
        criticalChance: 0.22,
        range: 600,
        scale: 0.62,
        speed: 380,
        elementalDamage: 10,
      },
      8: {
        damage: 45,
        pierce: 6,
        cooldown: 160,
        magicPower: 60,
        criticalChance: 0.3,
        range: 700,
        scale: 0.65,
        speed: 420,
        elementalDamage: 15,
        explosionRadius: 120,
        explosionDamage: 30,
      },
    };

    this.currentLevel = 1;
    this.maxLevel = 8;
    this.stats = { ...this.levelConfigs[this.currentLevel] };
    this.lastDirection = { x: 1, y: 0 };

    const maxProjectilesNeeded = Math.max(...Object.values(this.levelConfigs).map((c) => c.pierce * 2));

    this.projectilePool = {
      objects: [],
      maxSize: Math.min(36, maxProjectilesNeeded * 2),
      get() {
        return this.objects.find((obj) => !obj.active);
      },
      return(obj) {
        if (!obj) return;
        obj.active = false;
        obj.hitEnemies.clear();
        if (obj.sprite?.scene) {
          obj.sprite.setActive(false).setVisible(false);
          if (obj.sprite.body) {
            obj.sprite.body.setVelocity(0, 0);
            obj.sprite.body.enable = false;
          }
          if (obj.sprite.glow?.scene) {
            obj.sprite.glow.setActive(false).setVisible(false);
          }
        }
      },
    };

    this.createProjectilePool();
  }

  createProjectilePool() {
    // Destroy existing pooled sprites before recreating (prevents sprite leak on levelUp)
    this.projectilePool.objects.forEach((proj) => {
      if (proj.sprite?.glow?.scene) proj.sprite.glow.destroy();
      if (proj.sprite?.scene) proj.sprite.destroy();
    });
    this.projectilePool.objects = [];

    for (let i = 0; i < this.projectilePool.maxSize; i++) {
      const sprite = this.scene.physics.add.sprite(-1000, -1000, "weapon-wand-projectile");
      sprite.setScale(this.stats.scale);
      sprite.setActive(false).setVisible(false);
      sprite.setTint(this.effectColors.primary);
      sprite.setDepth(6);

      if (sprite.body) {
        sprite.body.setCircle(15);
        sprite.body.setCollideWorldBounds(false);
        sprite.body.setAllowGravity(false);
        sprite.body.setImmovable(true);
        sprite.body.enable = false;
      }

      const glowSprite = this.scene.add.sprite(-1000, -1000, "weapon-wand-projectile");
      glowSprite.setScale(this.stats.scale * 1.35);
      glowSprite.setAlpha(0.28);
      glowSprite.setVisible(false);
      glowSprite.setTint(this.effectColors.secondary);
      glowSprite.setBlendMode(BLEND_MODE_ADD);
      glowSprite.setDepth(5);
      sprite.glow = glowSprite;

      this.projectilePool.objects.push({
        sprite,
        active: false,
        angle: 0,
        pierceCount: this.stats.pierce,
        hitEnemies: new Set(),
      });
    }
  }

  deactivateProjectile(proj) {
    this.projectilePool.return(proj);
  }

  updateProjectile(proj) {
    if (!proj.active || !proj.sprite?.active) return;

    const speed = this.stats.speed;
    if (proj.sprite.body) {
      proj.sprite.setVelocity(Math.cos(proj.angle) * speed, Math.sin(proj.angle) * speed);
    }

    if (proj.sprite.glow?.scene) {
      proj.sprite.glow.setPosition(proj.sprite.x, proj.sprite.y);
    }

    const rangeSq = this.stats.range * this.stats.range;
    if (distanceSquared(proj.sprite.x, proj.sprite.y, this.player.x, this.player.y) > rangeSq) {
      this.deactivateProjectile(proj);
      return;
    }

    const camera = this.scene.cameras?.main;
    if (camera) {
      const margin = 100;
      if (
        proj.sprite.x < camera.scrollX - margin ||
        proj.sprite.x > camera.scrollX + camera.width + margin ||
        proj.sprite.y < camera.scrollY - margin ||
        proj.sprite.y > camera.scrollY + camera.height + margin
      ) {
        this.deactivateProjectile(proj);
      }
    }
  }

  update(time, delta) {
    if (!super.update(time, delta)) return;

    const enemies = this.scene.enemies || [];
    const hitRadiusSq = 32 * 32;

    for (let p = 0; p < this.projectilePool.objects.length; p++) {
      const proj = this.projectilePool.objects[p];
      if (!proj.active) continue;

      this.updateProjectile(proj);
      if (!proj.active || proj.pierceCount <= 0) continue;

      for (let i = 0; i < enemies.length; i++) {
        if (!proj.active || proj.pierceCount <= 0) break;
        const enemy = enemies[i];
        if (!enemy || enemy.isDead || !enemy.active || !enemy.sprite?.active) continue;
        if (proj.hitEnemies.has(enemy.id)) continue;

        if (distanceSquared(proj.sprite.x, proj.sprite.y, enemy.sprite.x, enemy.sprite.y) < hitRadiusSq) {
          proj.hitEnemies.add(enemy.id);
          this.handleHit(enemy, proj);
        }
      }
    }
  }

  handleHit(enemy, proj) {
    if (!enemy || enemy.isDead || !enemy.active || !enemy.sprite?.active) return;

    const isCritical = Math.random() < this.stats.criticalChance;
    let finalDamage = this.stats.damage * (isCritical ? 2 : 1);
    finalDamage += this.stats.elementalDamage || 0;
    finalDamage *= 1 + (this.stats.magicPower || 0) / 100;

    const hitX = enemy.sprite.x;
    const hitY = enemy.sprite.y;
    const projX = proj.sprite.x;
    const projY = proj.sprite.y;

    enemy.takeDamage(Math.round(finalDamage), projX, projY);
    this.createHitEffect(hitX, hitY, isCritical);

    if (this.currentLevel === this.maxLevel) {
      this.createArcaneExplosion(projX, projY);
    }

    proj.pierceCount--;
    if (proj.pierceCount <= 0) {
      this.deactivateProjectile(proj);
    }
  }

  createArcaneExplosion(x, y) {
    if (!this.scene?.sys?.isActive()) return;

    const burst = this.scene.add.sprite(x, y, "weapon-wand-projectile");
    burst.setScale(0.4);
    burst.setTint(this.effectColors.primary);
    burst.setBlendMode(BLEND_MODE_ADD);
    burst.setDepth(8);

    this.scene.tweens.add({
      targets: burst,
      scaleX: 1.5,
      scaleY: 1.5,
      alpha: { from: 0.7, to: 0 },
      duration: 320,
      ease: "Quad.easeOut",
      onComplete: () => {
        if (burst.scene) burst.destroy();
      },
    });

    const radius = (this.stats.explosionRadius || 120) * 0.8;
    const radiusSq = radius * radius;
    const enemies = this.scene.enemies || [];

    for (let i = 0; i < enemies.length; i++) {
      const enemy = enemies[i];
      if (!enemy || enemy.isDead || !enemy.active || !enemy.sprite?.active) continue;
      if (distanceSquared(x, y, enemy.sprite.x, enemy.sprite.y) <= radiusSq) {
        enemy.takeDamage(this.stats.explosionDamage || 30, x, y);
      }
    }
  }

  fireProjectile(proj, time) {
    if (!proj?.sprite?.scene) return;

    const target = this.getTargetPosition();
    if (!target) {
      this.deactivateProjectile(proj);
      return;
    }

    proj.pierceCount = this.stats.pierce;
    proj.hitEnemies.clear();
    proj.active = true;
    proj.angle = Math.atan2(target.y - this.player.y, target.x - this.player.x);

    proj.sprite.setPosition(this.player.x, this.player.y);
    proj.sprite.setRotation(proj.angle);
    proj.sprite.setActive(true).setVisible(true);
    if (proj.sprite.body) {
      proj.sprite.body.enable = true;
    }

    if (proj.sprite.glow?.scene) {
      proj.sprite.glow.setPosition(this.player.x, this.player.y);
      proj.sprite.glow.rotation = proj.angle;
      proj.sprite.glow.setActive(true).setVisible(true);
    }

    this.lastFiredTime = time;
  }

  getTargetPosition() {
    const enemies = this.scene.enemies;
    if (!Array.isArray(enemies) || enemies.length === 0) {
      return this.getDefaultTarget();
    }

    const maxRangeSq = (this.stats.range * 1.2) ** 2;
    let bestTarget = null;
    let bestDistSq = maxRangeSq;

    for (let i = 0; i < enemies.length; i++) {
      const enemy = enemies[i];
      if (!enemy || enemy.isDead || !enemy.active || !enemy.sprite?.active) continue;

      const distSq = distanceSquared(this.player.x, this.player.y, enemy.sprite.x, enemy.sprite.y);
      if (distSq <= bestDistSq) {
        bestDistSq = distSq;
        bestTarget = enemy;
      }
    }

    if (bestTarget?.sprite) {
      return { x: bestTarget.sprite.x, y: bestTarget.sprite.y };
    }
    return this.getDefaultTarget();
  }

  getDefaultTarget() {
    const targetDistance = Math.min(120, this.stats.range * 0.5);
    return {
      x: this.player.x + this.lastDirection.x * targetDistance,
      y: this.player.y + this.lastDirection.y * targetDistance,
    };
  }

  levelUp() {
    if (this.currentLevel >= this.maxLevel) return false;

    this.currentLevel++;
    this.stats = { ...this.stats, ...this.levelConfigs[this.currentLevel] };

    // Use loaded texture key "weapon-wand-icon" (fixes broken "weapon-magic-wand" key)
    if (this.scene?.sys?.isActive() && this.player?.sprite) {
      const burst = this.scene.add.sprite(this.player.x, this.player.y, "weapon-wand-icon");
      burst.setScale(0.2);
      burst.setAlpha(0.7);
      burst.setTint(0x00ffff);
      burst.setDepth(12);

      this.scene.tweens.add({
        targets: burst,
        scaleX: 1.8,
        scaleY: 1.8,
        alpha: 0,
        duration: 400,
        ease: "Quad.easeOut",
        onComplete: () => {
          if (burst.scene) burst.destroy();
        },
      });
    }

    this.projectilePool.objects.forEach((proj) => {
      if (proj.sprite?.scene) {
        proj.sprite.setScale(this.stats.scale);
        if (proj.sprite.glow?.scene) {
          proj.sprite.glow.setScale(this.stats.scale * 1.35);
        }
      }
    });

    return true;
  }

  createHitEffect(x, y, isCritical) {
    if (!this.scene?.sys?.isActive()) return;
    const hitEffect = this.scene.add.sprite(x, y, "weapon-wand-icon");
    hitEffect.setScale(isCritical ? 0.4 : 0.28);
    hitEffect.setAlpha(0.65);
    hitEffect.setDepth(9);

    this.scene.tweens.add({
      targets: hitEffect,
      scaleX: 0.75,
      scaleY: 0.75,
      alpha: 0,
      duration: 150,
      ease: "Quad.easeOut",
      onComplete: () => {
        if (hitEffect.scene) hitEffect.destroy();
      },
    });
  }

  attack(time) {
    const availableProj = this.projectilePool.get();
    if (availableProj) {
      this.fireProjectile(availableProj, time);
    } else {
      this.lastFiredTime = time;
    }
  }
}

export default MagicWandWeapon;
