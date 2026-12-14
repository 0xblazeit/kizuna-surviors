import { distanceSquared } from "@/lib/game-logic";
import { BaseWeapon } from "./BaseWeapon.js";

class FlyingAxeWeapon extends BaseWeapon {
  constructor(scene, player) {
    super(scene, player);

    this.name = "Reverb Reaper";
    this.trailMaxSize = 6;

    this.levelConfigs = {
      1: {
        damage: 10,
        pierce: 2,
        cooldown: 2400,
        range: 400,
        speed: 220,
        rotationSpeed: 4,
        scale: 0.5,
        orbitRadius: 120,
        orbitSpeed: 2.5,
        projectileCount: 1,
      },
      2: {
        damage: 15,
        pierce: 2,
        cooldown: 2100,
        range: 420,
        speed: 240,
        rotationSpeed: 4.5,
        scale: 0.53,
        orbitRadius: 135,
        orbitSpeed: 2.7,
        projectileCount: 1,
      },
      3: {
        damage: 22,
        pierce: 2,
        cooldown: 1850,
        range: 450,
        speed: 260,
        rotationSpeed: 5,
        scale: 0.56,
        orbitRadius: 145,
        orbitSpeed: 2.9,
        projectileCount: 2,
      },
      4: {
        damage: 34,
        pierce: 3,
        cooldown: 1600,
        range: 480,
        speed: 280,
        rotationSpeed: 5.5,
        scale: 0.59,
        orbitRadius: 155,
        orbitSpeed: 3.1,
        projectileCount: 2,
      },
      5: {
        damage: 55,
        pierce: 3,
        cooldown: 1300,
        range: 510,
        speed: 300,
        rotationSpeed: 6,
        scale: 0.62,
        orbitRadius: 165,
        orbitSpeed: 3.3,
        projectileCount: 3,
      },
      6: {
        damage: 85,
        pierce: 3,
        cooldown: 1050,
        range: 540,
        speed: 320,
        rotationSpeed: 6.5,
        scale: 0.65,
        orbitRadius: 175,
        orbitSpeed: 3.5,
        projectileCount: 3,
      },
      7: {
        damage: 130,
        pierce: 4,
        cooldown: 850,
        range: 570,
        speed: 340,
        rotationSpeed: 7,
        scale: 0.68,
        orbitRadius: 185,
        orbitSpeed: 3.7,
        projectileCount: 4,
      },
      8: {
        damage: 210,
        pierce: 4,
        cooldown: 650,
        range: 600,
        speed: 360,
        rotationSpeed: 7.5,
        scale: 0.71,
        orbitRadius: 195,
        orbitSpeed: 3.9,
        projectileCount: 5,
        maxOrbitTime: 2.0,
        trailAlpha: 0.55,
        trailScale: 0.94,
        trailSpacing: 0.06,
        glowTint: 0xffff99,
        isMaxLevel: true,
      },
    };

    const maxProjectiles = Math.max(...Object.values(this.levelConfigs).map((c) => c.projectileCount));
    this.projectilePool = {
      objects: [],
      maxSize: maxProjectiles * 2,
      get() {
        return this.objects.find((obj) => !obj.active);
      },
      return(proj) {
        if (!proj) return;
        proj.active = false;
        proj.hitEnemies.clear();
        proj.trailPositions = [];
        if (proj.sprite?.scene) {
          proj.sprite.setActive(false).setVisible(false);
          if (proj.sprite.body) {
            proj.sprite.body.setVelocity(0, 0);
            proj.sprite.body.enable = false;
          }
          if (proj.trailSprites) {
            proj.trailSprites.forEach((s) => {
              if (s?.scene) s.setActive(false).setVisible(false);
            });
          }
        }
      },
    };

    this.currentLevel = 1;
    this.maxLevel = 8;
    this.stats = { ...this.levelConfigs[1] };
    this.createProjectilePool();
  }

  createProjectilePool() {
    this.projectilePool.objects.forEach((proj) => {
      if (proj.trailSprites) {
        proj.trailSprites.forEach((s) => {
          if (s?.scene) s.destroy();
        });
      }
      if (proj.sprite?.scene) proj.sprite.destroy();
    });
    this.projectilePool.objects = [];

    for (let i = 0; i < this.projectilePool.maxSize; i++) {
      const sprite = this.scene.physics.add.sprite(-1000, -1000, "weapon-axe-projectile");
      sprite.setScale(this.stats.scale);
      sprite.setDepth(5);
      sprite.setVisible(false);
      sprite.setActive(false);
      if (sprite.body) {
        sprite.body.setSize(sprite.width * 0.6, sprite.height * 0.6);
        sprite.body.enable = false;
      }

      let trailSprites = null;
      if (this.currentLevel === this.maxLevel) {
        trailSprites = [];
        for (let j = 0; j < this.trailMaxSize; j++) {
          const trailSprite = this.scene.add.sprite(-1000, -1000, "weapon-axe-projectile");
          trailSprite.setDepth(4);
          trailSprite.setScale(this.stats.scale);
          trailSprite.setActive(false).setVisible(false);
          trailSprites.push(trailSprite);
        }
      }

      this.projectilePool.objects.push({
        sprite,
        trailSprites,
        active: false,
        phase: "orbit",
        pierceCount: this.stats.pierce,
        startX: 0,
        startY: 0,
        orbitAngle: 0,
        rotation: 0,
        orbitTime: 0,
        trailPositions: [],
        lastTrailTime: 0,
        targetEnemy: null,
        hitEnemies: new Set(),
      });
    }
  }

  fireProjectile(angleOffset = 0) {
    const currentActiveCount = this.projectilePool.objects.filter((p) => p.active).length;
    if (currentActiveCount >= this.stats.projectileCount) return;

    const proj = this.projectilePool.get();
    if (!proj?.sprite?.scene || !this.player?.sprite) return;

    const player = this.player.sprite;
    proj.active = true;
    proj.sprite.setActive(true).setVisible(true);
    if (proj.sprite.body) {
      proj.sprite.body.enable = true;
      proj.sprite.body.setVelocity(0, 0);
    }

    proj.pierceCount = this.stats.pierce;
    proj.phase = "orbit";
    proj.startX = player.x;
    proj.startY = player.y;
    proj.orbitAngle = angleOffset;
    proj.orbitTime = 0;
    proj.rotation = 0;
    proj.trailPositions = [];
    proj.lastTrailTime = 0;
    proj.targetEnemy = null;
    proj.hitEnemies.clear();

    const radius = this.stats.orbitRadius;
    proj.sprite.setPosition(player.x + Math.cos(angleOffset) * radius, player.y + Math.sin(angleOffset) * radius);
    proj.sprite.setScale(this.stats.scale);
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

  update(time, delta) {
    if (!super.update(time, delta)) return;

    const step = delta / 1000;
    const enemies = this.scene.enemies || [];
    const hitRadiusSq = 46 * 46;

    for (let p = 0; p < this.projectilePool.objects.length; p++) {
      const proj = this.projectilePool.objects[p];
      if (!proj.active || !proj.sprite?.active) continue;

      proj.rotation += this.stats.rotationSpeed * step;
      proj.sprite.setRotation(proj.rotation);

      switch (proj.phase) {
        case "orbit": {
          proj.orbitTime += step;
          proj.startX = this.player.sprite.x;
          proj.startY = this.player.sprite.y;
          proj.orbitAngle += this.stats.orbitSpeed * step;

          proj.sprite.setPosition(
            proj.startX + Math.cos(proj.orbitAngle) * this.stats.orbitRadius,
            proj.startY + Math.sin(proj.orbitAngle) * this.stats.orbitRadius,
          );

          if (proj.orbitTime >= (this.stats.maxOrbitTime || 2.0)) {
            const closestEnemy = this.findClosestEnemy(proj.sprite.x, proj.sprite.y);
            if (closestEnemy) {
              proj.phase = "seeking";
              proj.targetEnemy = closestEnemy;
            } else {
              this.deactivateProjectile(proj);
            }
          }
          break;
        }
        case "seeking": {
          if (
            !proj.targetEnemy ||
            proj.targetEnemy.isDead ||
            !proj.targetEnemy.active ||
            !proj.targetEnemy.sprite?.active
          ) {
            proj.phase = "return";
            break;
          }
          const angle = Math.atan2(
            proj.targetEnemy.sprite.y - proj.sprite.y,
            proj.targetEnemy.sprite.x - proj.sprite.x,
          );
          proj.sprite.body?.setVelocity(Math.cos(angle) * this.stats.speed, Math.sin(angle) * this.stats.speed);
          break;
        }
        case "return": {
          const toPlayerAngle = Math.atan2(this.player.y - proj.sprite.y, this.player.x - proj.sprite.x);
          proj.sprite.body?.setVelocity(
            Math.cos(toPlayerAngle) * this.stats.speed,
            Math.sin(toPlayerAngle) * this.stats.speed,
          );
          if (distanceSquared(this.player.x, this.player.y, proj.sprite.x, proj.sprite.y) < 24 * 24) {
            this.deactivateProjectile(proj);
          }
          break;
        }
      }

      if (!proj.active) continue;

      if (this.currentLevel === this.maxLevel && proj.trailSprites) {
        proj.sprite.setTint(this.stats.glowTint);
        if (time - proj.lastTrailTime >= this.stats.trailSpacing * 1000) {
          proj.trailPositions.unshift({ x: proj.sprite.x, y: proj.sprite.y, rotation: proj.rotation });
          proj.lastTrailTime = time;
          if (proj.trailPositions.length > this.trailMaxSize) {
            proj.trailPositions.pop();
          }
        }
        proj.trailSprites.forEach((trailSprite, i) => {
          if (i < proj.trailPositions.length) {
            const pos = proj.trailPositions[i];
            trailSprite.setActive(true).setVisible(true);
            trailSprite.setPosition(pos.x, pos.y);
            trailSprite.setRotation(pos.rotation);
            trailSprite.setAlpha(this.stats.trailAlpha * (1 - i / this.trailMaxSize));
            trailSprite.setScale(proj.sprite.scale * this.stats.trailScale ** i);
            trailSprite.setTint(this.stats.glowTint);
          } else {
            trailSprite.setActive(false).setVisible(false);
          }
        });
      }

      // Enforce per-throw hitEnemies Set so each enemy isn't struck 60 times/sec
      if (proj.pierceCount > 0) {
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
  }

  handleHit(enemy, proj) {
    if (!enemy || enemy.isDead || !enemy.active || !enemy.sprite?.active) return;

    const projX = proj.sprite.x;
    const projY = proj.sprite.y;
    enemy.takeDamage(this.stats.damage, projX, projY);
    this.createHitEffect(projX, projY);

    proj.pierceCount--;
    if (proj.pierceCount <= 0) {
      proj.phase = "return";
      const angle = Math.atan2(this.player.y - projY, this.player.x - projX);
      proj.sprite.body?.setVelocity(Math.cos(angle) * this.stats.speed, Math.sin(angle) * this.stats.speed);
    }
  }

  createHitEffect(x, y) {
    if (!this.scene?.sys?.isActive()) return;

    const flash = this.scene.add.sprite(x, y, "weapon-axe-projectile");
    flash.setScale(this.stats.scale * 1.3);
    flash.setAlpha(0.6);
    flash.setTint(0xffffff);
    flash.setDepth(9);

    this.scene.tweens.add({
      targets: flash,
      alpha: 0,
      scale: this.stats.scale * 1.8,
      duration: 180,
      ease: "Power2",
      onComplete: () => {
        if (flash.scene) flash.destroy();
      },
    });
  }

  deactivateProjectile(proj) {
    this.projectilePool.return(proj);
  }

  attack(time) {
    this.lastFiredTime = time;

    const currentActiveCount = this.projectilePool.objects.filter((p) => p.active).length;
    const availableSlots = this.stats.projectileCount - currentActiveCount;
    if (availableSlots <= 0) return;

    for (let i = 0; i < availableSlots; i++) {
      const angleOffset = ((i * 360) / this.stats.projectileCount) * (Math.PI / 180);
      this.fireProjectile(angleOffset);
    }
  }

  levelUp() {
    if (this.currentLevel >= this.maxLevel) return false;

    this.currentLevel++;
    this.stats = { ...this.stats, ...this.levelConfigs[this.currentLevel] };
    this.createProjectilePool();

    if (this.scene?.sys?.isActive() && this.player?.sprite) {
      const burst = this.scene.add.sprite(this.player.x, this.player.y, "weapon-axe-projectile");
      burst.setScale(0.2);
      burst.setAlpha(0.7);
      burst.setTint(0xff6b00);
      burst.setDepth(12);

      this.scene.tweens.add({
        targets: burst,
        scaleX: 1.8,
        scaleY: 1.8,
        alpha: 0,
        duration: 420,
        ease: "Quad.easeOut",
        onComplete: () => {
          if (burst.scene) burst.destroy();
        },
      });
    }

    return true;
  }
}

export default FlyingAxeWeapon;
