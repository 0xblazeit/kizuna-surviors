import { distanceSquared } from "@/lib/game-logic";
import { BaseWeapon } from "./BaseWeapon.js";

class ShurikenStormWeapon extends BaseWeapon {
  constructor(scene, player) {
    super(scene, player);

    this.name = "Shapecraft Survivors Genesis";
    this.description = "Unleash a barrage of homing shurikens that slice through enemies";

    this.levelConfigs = {
      1: {
        damage: 15,
        pierce: 1,
        cooldown: 1200,
        range: 300,
        speed: 400,
        scale: 0.4,
        knockbackForce: 100,
        rotationSpeed: 10,
        projectileCount: 1,
        spreadAngle: 0,
        homingSpeed: 0.1,
        orbitTime: 0.5,
      },
      2: {
        damage: 20,
        pierce: 1,
        cooldown: 1100,
        range: 320,
        speed: 420,
        scale: 0.45,
        knockbackForce: 110,
        rotationSpeed: 12,
        projectileCount: 1,
        spreadAngle: 0,
        homingSpeed: 0.15,
        orbitTime: 0.5,
      },
      3: {
        damage: 28,
        pierce: 2,
        cooldown: 1000,
        range: 340,
        speed: 440,
        scale: 0.5,
        knockbackForce: 120,
        rotationSpeed: 14,
        projectileCount: 2,
        spreadAngle: 15,
        homingSpeed: 0.2,
        orbitTime: 0.5,
      },
      4: {
        damage: 38,
        pierce: 2,
        cooldown: 900,
        range: 360,
        speed: 460,
        scale: 0.55,
        knockbackForce: 130,
        rotationSpeed: 16,
        projectileCount: 2,
        spreadAngle: 20,
        homingSpeed: 0.25,
        orbitTime: 0.5,
      },
      5: {
        damage: 50,
        pierce: 2,
        cooldown: 800,
        range: 380,
        speed: 480,
        scale: 0.6,
        knockbackForce: 140,
        rotationSpeed: 18,
        projectileCount: 3,
        spreadAngle: 25,
        homingSpeed: 0.3,
        orbitTime: 0.5,
      },
      6: {
        damage: 65,
        pierce: 3,
        cooldown: 700,
        range: 400,
        speed: 500,
        scale: 0.65,
        knockbackForce: 150,
        rotationSpeed: 20,
        projectileCount: 3,
        spreadAngle: 30,
        homingSpeed: 0.35,
        orbitTime: 0.5,
      },
      7: {
        damage: 83,
        pierce: 3,
        cooldown: 600,
        range: 420,
        speed: 520,
        scale: 0.7,
        knockbackForce: 160,
        rotationSpeed: 22,
        projectileCount: 4,
        spreadAngle: 35,
        homingSpeed: 0.4,
        orbitTime: 0.5,
      },
      8: {
        damage: 103,
        pierce: 4,
        cooldown: 500,
        range: 450,
        speed: 550,
        scale: 0.75,
        knockbackForce: 175,
        rotationSpeed: 25,
        projectileCount: 4,
        spreadAngle: 40,
        homingSpeed: 0.45,
        orbitTime: 0.5,
        isMaxLevel: true,
        shadowClone: true,
        cloneDamage: 50,
        cloneRadius: 150,
      },
    };

    this.currentLevel = 1;
    this.maxLevel = 8;
    this.stats = { ...this.levelConfigs[this.currentLevel] };

    const maxProjectilesNeeded = Math.max(...Object.values(this.levelConfigs).map((c) => c.projectileCount));

    this.projectilePool = {
      objects: [],
      maxSize: maxProjectilesNeeded * 3,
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
        }
      },
    };

    this.createProjectilePool();
  }

  createProjectilePool() {
    for (let i = 0; i < this.projectilePool.maxSize; i++) {
      const sprite = this.scene.physics.add.sprite(-1000, -1000, "weapon-ss-projectile");
      sprite.setScale(this.stats.scale);
      sprite.setDepth(5);
      sprite.setVisible(false);
      sprite.setActive(false);
      if (sprite.body) {
        sprite.body.enable = false;
      }

      this.projectilePool.objects.push({
        sprite,
        active: false,
        pierceCount: this.stats.pierce,
        rotationAngle: 0,
        phase: "orbit",
        orbitAngle: 0,
        orbitTime: 0,
        targetEnemy: null,
        startX: 0,
        startY: 0,
        hitEnemies: new Set(),
      });
    }
  }

  deactivateProjectile(proj) {
    this.projectilePool.return(proj);
  }

  fireProjectile(angleOffset) {
    const proj = this.projectilePool.get();
    if (!proj?.sprite?.scene || !this.player?.sprite) return;

    const startX = this.player.sprite.x;
    const startY = this.player.sprite.y;

    proj.active = true;
    proj.hitEnemies.clear();
    proj.sprite.setActive(true).setVisible(true);
    proj.sprite.setPosition(startX, startY);
    proj.sprite.setScale(this.stats.scale);
    if (proj.sprite.body) {
      proj.sprite.body.enable = true;
      proj.sprite.body.setVelocity(Math.cos(angleOffset) * this.stats.speed, Math.sin(angleOffset) * this.stats.speed);
    }

    proj.phase = "orbit";
    proj.startX = startX;
    proj.startY = startY;
    proj.orbitAngle = angleOffset;
    proj.orbitTime = 0;
    proj.rotationAngle = 0;
    proj.pierceCount = this.stats.pierce;
    proj.targetEnemy = null;
  }

  update(time, delta) {
    if (!super.update(time, delta)) return;

    const step = delta / 1000;
    const enemies = this.scene.enemies || [];
    const collisionThresholdSq = 45 * 45;
    const rangeSq = this.stats.range * this.stats.range;

    for (let p = 0; p < this.projectilePool.objects.length; p++) {
      const proj = this.projectilePool.objects[p];
      if (!proj.active || !proj.sprite?.active) continue;

      proj.rotationAngle += this.stats.rotationSpeed * step;
      proj.sprite.setRotation(proj.rotationAngle);

      if (proj.phase === "orbit") {
        proj.orbitTime += step;
        proj.startX = this.player.sprite.x;
        proj.startY = this.player.sprite.y;
        proj.orbitAngle += this.stats.rotationSpeed * step;
        proj.sprite.setPosition(
          proj.startX + Math.cos(proj.orbitAngle) * 50,
          proj.startY + Math.sin(proj.orbitAngle) * 50,
        );

        if (proj.orbitTime >= this.stats.orbitTime) {
          const closestEnemy = this.findClosestEnemy(proj.sprite.x, proj.sprite.y);
          if (closestEnemy) {
            proj.phase = "seeking";
            proj.targetEnemy = closestEnemy;
          } else {
            this.deactivateProjectile(proj);
          }
        }
        continue;
      }

      if (proj.phase === "seeking") {
        if (
          !proj.targetEnemy ||
          proj.targetEnemy.isDead ||
          !proj.targetEnemy.active ||
          !proj.targetEnemy.sprite?.active
        ) {
          proj.targetEnemy = this.findClosestEnemy(proj.sprite.x, proj.sprite.y);
          if (!proj.targetEnemy) {
            this.deactivateProjectile(proj);
            continue;
          }
        }

        const dx = proj.targetEnemy.sprite.x - proj.sprite.x;
        const dy = proj.targetEnemy.sprite.y - proj.sprite.y;
        const angle = Math.atan2(dy, dx);

        if (proj.sprite.body) {
          const vx = proj.sprite.body.velocity.x;
          const vy = proj.sprite.body.velocity.y;
          proj.sprite.body.setVelocity(
            vx + (Math.cos(angle) * this.stats.speed - vx) * this.stats.homingSpeed,
            vy + (Math.sin(angle) * this.stats.speed - vy) * this.stats.homingSpeed,
          );
        }

        for (let i = 0; i < enemies.length; i++) {
          if (!proj.active || proj.pierceCount <= 0) break;
          const enemy = enemies[i];
          if (!enemy || enemy.isDead || !enemy.active || !enemy.sprite?.active) continue;
          if (proj.hitEnemies.has(enemy.id)) continue;

          if (distanceSquared(proj.sprite.x, proj.sprite.y, enemy.sprite.x, enemy.sprite.y) < collisionThresholdSq) {
            this.handleHit(enemy, proj);
          }
        }

        if (proj.active && distanceSquared(proj.sprite.x, proj.sprite.y, proj.startX, proj.startY) > rangeSq) {
          this.deactivateProjectile(proj);
        }
      }
    }
  }

  findClosestEnemy(x, y) {
    const enemies = this.scene.enemies || [];
    let closest = null;
    let closestDistSq = Infinity;

    for (let i = 0; i < enemies.length; i++) {
      const enemy = enemies[i];
      if (!enemy || enemy.isDead || !enemy.active || !enemy.sprite?.active) continue;
      const distSq = distanceSquared(x, y, enemy.sprite.x, enemy.sprite.y);
      if (distSq < closestDistSq) {
        closest = enemy;
        closestDistSq = distSq;
      }
    }

    return closest;
  }

  handleHit(enemy, proj) {
    if (!enemy || enemy.isDead || !enemy.active || !enemy.sprite?.active) return;

    proj.hitEnemies.add(enemy.id);
    const hitX = enemy.sprite.x;
    const hitY = enemy.sprite.y;

    enemy.takeDamage(this.stats.damage);
    this.scene.cameras?.main?.shake(40, 0.0015);
    this.createHitEffect(hitX, hitY);

    if (!enemy.isDead && enemy.active && enemy.sprite?.active && enemy.sprite.body) {
      const hitAngle = Math.atan2(hitY - proj.sprite.y, hitX - proj.sprite.x);
      enemy.sprite.body.velocity.x += Math.cos(hitAngle) * this.stats.knockbackForce;
      enemy.sprite.body.velocity.y += Math.sin(hitAngle) * this.stats.knockbackForce;
    }

    if (this.currentLevel === this.maxLevel && this.stats.shadowClone) {
      this.createShadowClone(enemy, hitX, hitY);
    }

    proj.pierceCount--;
    if (proj.pierceCount <= 0) {
      this.deactivateProjectile(proj);
    } else if (enemy === proj.targetEnemy) {
      proj.targetEnemy = this.findClosestEnemy(proj.sprite.x, proj.sprite.y);
    }
  }

  createHitEffect(x, y) {
    if (!this.scene?.sys?.isActive()) return;
    const colors = [0xff00ff, 0x00ffff, 0xff4466, 0x4488ff];

    // Pure tint/scale glitch effect without unregistered custom WebGL pipelines
    for (let i = 0; i < 3; i++) {
      const glitchSprite = this.scene.add.sprite(x, y, "weapon-ss-projectile");
      glitchSprite.setScale(0.45);
      glitchSprite.setAlpha(0.75);
      glitchSprite.setTint(colors[i % colors.length]);
      glitchSprite.setDepth(9);

      this.scene.tweens.add({
        targets: glitchSprite,
        x: x + (Math.random() - 0.5) * 44,
        y: y + (Math.random() - 0.5) * 44,
        scaleX: 0.12,
        scaleY: 0.12,
        alpha: 0,
        duration: 240,
        ease: "Power2",
        onComplete: () => {
          if (glitchSprite.scene) glitchSprite.destroy();
        },
      });
    }
  }

  createShadowClone(sourceEnemy, originX, originY) {
    const enemies = this.scene.enemies || [];
    const radiusSq = this.stats.cloneRadius * this.stats.cloneRadius;

    for (let i = 0; i < enemies.length; i++) {
      const targetEnemy = enemies[i];
      if (
        !targetEnemy ||
        targetEnemy === sourceEnemy ||
        targetEnemy.isDead ||
        !targetEnemy.active ||
        !targetEnemy.sprite?.active
      ) {
        continue;
      }

      if (distanceSquared(originX, originY, targetEnemy.sprite.x, targetEnemy.sprite.y) <= radiusSq) {
        const tx = targetEnemy.sprite.x;
        const ty = targetEnemy.sprite.y;
        targetEnemy.takeDamage(this.stats.cloneDamage);

        const shadow = this.scene.add.sprite(tx, ty, "weapon-ss-projectile");
        shadow.setScale(this.stats.scale);
        shadow.setAlpha(0.5);
        shadow.setTint(0x4b0082);
        shadow.setDepth(9);

        this.scene.tweens.add({
          targets: shadow,
          alpha: 0,
          scale: this.stats.scale * 1.8,
          duration: 260,
          ease: "Power2",
          onComplete: () => {
            if (shadow.scene) shadow.destroy();
          },
        });
      }
    }
  }

  attack(time) {
    this.lastFiredTime = time;
    for (let i = 0; i < this.stats.projectileCount; i++) {
      const angleOffset = (i - (this.stats.projectileCount - 1) / 2) * ((this.stats.spreadAngle * Math.PI) / 180);
      this.fireProjectile(angleOffset);
    }
  }

  levelUp() {
    if (this.currentLevel >= this.maxLevel) return false;
    this.currentLevel++;
    this.stats = { ...this.levelConfigs[this.currentLevel] };
    this.projectilePool.objects.forEach((proj) => {
      if (proj.sprite?.scene) {
        proj.sprite.setScale(this.stats.scale);
      }
    });
    return true;
  }
}

export default ShurikenStormWeapon;
