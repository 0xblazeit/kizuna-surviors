import { distanceSquared } from "@/lib/game-logic";
import { BaseWeapon } from "./BaseWeapon.js";

export class GlizzyBlasterWeapon extends BaseWeapon {
  constructor(scene, player) {
    super(scene, player);

    this.name = "Glizzy Blaster";

    this.levelConfigs = {
      1: {
        damage: 8,
        pierce: 1,
        projectileCount: 1,
        spreadAngle: 0,
        cooldown: 1000,
        range: 700,
        speed: 260,
        scale: 0.4,
      },
      2: {
        damage: 10,
        pierce: 1,
        projectileCount: 2,
        spreadAngle: 15,
        cooldown: 950,
        range: 750,
        speed: 285,
        scale: 0.45,
      },
      3: {
        damage: 12,
        pierce: 2,
        projectileCount: 2,
        spreadAngle: 20,
        cooldown: 900,
        range: 800,
        speed: 310,
        scale: 0.5,
      },
      4: {
        damage: 14,
        pierce: 2,
        projectileCount: 3,
        spreadAngle: 25,
        cooldown: 850,
        range: 850,
        speed: 350,
        scale: 0.5,
      },
      5: {
        damage: 16,
        pierce: 2,
        projectileCount: 3,
        spreadAngle: 30,
        cooldown: 780,
        range: 900,
        speed: 400,
        scale: 0.52,
      },
      6: {
        damage: 18,
        pierce: 3,
        projectileCount: 4,
        spreadAngle: 35,
        cooldown: 700,
        range: 950,
        speed: 450,
        scale: 0.55,
      },
      7: {
        damage: 20,
        pierce: 3,
        projectileCount: 4,
        spreadAngle: 40,
        cooldown: 600,
        range: 1000,
        speed: 500,
        scale: 0.57,
      },
      8: {
        damage: 26,
        pierce: 4,
        projectileCount: 5,
        spreadAngle: 45,
        range: 1100,
        cooldown: 520,
        speed: 540,
        scale: 0.6,
        isMaxLevel: true,
        mustardExplosion: true,
        explosionDamage: 18,
        explosionRadius: 120,
      },
    };

    this.currentLevel = 1;
    this.maxLevel = 8;
    this.stats = { ...this.levelConfigs[this.currentLevel] };
    this.lastDirection = { x: 1, y: 0 };

    this.projectilePool = {
      objects: [],
      maxSize: 30,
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

    this.effectPools = {
      particles: {
        objects: [],
        maxSize: 40,
        get() {
          return this.objects.find((obj) => !obj.active);
        },
        return(obj) {
          if (!obj) return;
          obj.active = false;
          if (obj.sprite?.scene) {
            obj.sprite.setActive(false).setVisible(false);
            obj.sprite.setAlpha(0);
          }
        },
      },
    };

    this.createPools();
  }

  createPools() {
    for (let i = 0; i < this.projectilePool.maxSize; i++) {
      const sprite = this.scene.add.sprite(-1000, -1000, "weapon-hotdog-projectile");
      sprite.setScale(this.stats.scale);
      sprite.setActive(false).setVisible(false);
      sprite.setDepth(6);

      this.scene.physics.world.enable(sprite);
      if (sprite.body) {
        sprite.body.setSize(sprite.width * 0.7, sprite.height * 0.7);
        sprite.body.enable = false;
      }

      this.projectilePool.objects.push({
        sprite,
        active: false,
        pierceCount: this.stats.pierce,
        startX: 0,
        startY: 0,
        hitEnemies: new Set(),
      });
    }

    for (let i = 0; i < this.effectPools.particles.maxSize; i++) {
      const sprite = this.scene.add.sprite(-1000, -1000, "weapon-hotdog-projectile");
      sprite.setActive(false).setVisible(false);
      sprite.setDepth(8);
      this.effectPools.particles.objects.push({ sprite, active: false });
    }
  }

  deactivateProjectile(proj) {
    this.projectilePool.return(proj);
  }

  update(time, delta) {
    // Guarded with super.update so weapon stops cleanly on player death / destroy
    if (!super.update(time, delta)) return;

    this.getPlayerDirection();

    const enemies = this.scene.enemies || [];
    const rangeSq = this.stats.range * this.stats.range;
    const hitRadiusSq = 34 * 34;

    for (let p = 0; p < this.projectilePool.objects.length; p++) {
      const proj = this.projectilePool.objects[p];
      if (!proj.active || !proj.sprite?.scene) continue;

      if (distanceSquared(proj.startX, proj.startY, proj.sprite.x, proj.sprite.y) > rangeSq) {
        this.deactivateProjectile(proj);
        continue;
      }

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

  attack(time) {
    this.lastFiredTime = time;
    this.fireProjectiles();
  }

  fireProjectiles() {
    if (!this.player?.sprite) return;

    const startX = this.player.sprite.x;
    const startY = this.player.sprite.y;
    const direction = this.getPlayerDirection();
    const baseAngle = Math.atan2(direction.y, direction.x);

    const count = this.stats.projectileCount;
    const totalSpreadRad = (this.stats.spreadAngle * Math.PI) / 180;
    const angleStep = count > 1 ? totalSpreadRad / (count - 1) : 0;
    const startAngle = count > 1 ? baseAngle - totalSpreadRad / 2 : baseAngle;

    for (let i = 0; i < count; i++) {
      const proj = this.projectilePool.get();
      if (!proj?.sprite?.scene) continue;

      const projectileAngle = startAngle + angleStep * i;
      proj.active = true;
      proj.pierceCount = this.stats.pierce;
      proj.startX = startX;
      proj.startY = startY;
      proj.hitEnemies.clear();

      proj.sprite.setPosition(startX, startY);
      proj.sprite.setScale(this.stats.scale);
      proj.sprite.setVisible(true);
      proj.sprite.setActive(true);
      proj.sprite.setRotation(projectileAngle);

      if (proj.sprite.body) {
        proj.sprite.body.enable = true;
        proj.sprite.body.setVelocity(
          Math.cos(projectileAngle) * this.stats.speed,
          Math.sin(projectileAngle) * this.stats.speed,
        );
      }
    }
  }

  getPlayerDirection() {
    const cursors = this.scene.cursors;
    const wasd = this.scene.wasd;
    if (!cursors || !wasd) return this.lastDirection;

    let dirX = 0;
    let dirY = 0;

    if (cursors.left.isDown || wasd.left.isDown) dirX = -1;
    else if (cursors.right.isDown || wasd.right.isDown) dirX = 1;

    if (cursors.up.isDown || wasd.up.isDown) dirY = -1;
    else if (cursors.down.isDown || wasd.down.isDown) dirY = 1;

    if (dirX === 0 && dirY === 0) {
      return this.lastDirection;
    }

    const length = Math.sqrt(dirX * dirX + dirY * dirY);
    this.lastDirection = { x: dirX / length, y: dirY / length };
    return this.lastDirection;
  }

  levelUp() {
    if (this.currentLevel >= this.maxLevel) return false;
    this.currentLevel++;
    this.stats = { ...this.levelConfigs[this.currentLevel] };
    return true;
  }

  handleHit(enemy, proj) {
    if (!enemy || enemy.isDead || !enemy.active || !enemy.sprite?.active) return;

    const projX = proj.sprite.x;
    const projY = proj.sprite.y;
    enemy.takeDamage(Math.round(this.stats.damage), projX, projY);

    this.createHitEffect(projX, projY);

    if (this.currentLevel === this.maxLevel && this.stats.mustardExplosion) {
      this.createMustardExplosion(projX, projY);
    }

    proj.pierceCount--;
    if (proj.pierceCount <= 0) {
      this.deactivateProjectile(proj);
    }
  }

  createHitEffect(x, y) {
    const hitSprite = this.effectPools.particles.get();
    if (!hitSprite?.sprite?.scene) return;

    hitSprite.active = true;
    hitSprite.sprite.setPosition(x, y);
    hitSprite.sprite.setScale(0.3);
    hitSprite.sprite.setAlpha(0.8);
    hitSprite.sprite.setTint(0xffd700);
    hitSprite.sprite.setActive(true).setVisible(true);

    this.scene.tweens.add({
      targets: hitSprite.sprite,
      scaleX: 0.6,
      scaleY: 0.6,
      alpha: 0,
      duration: 180,
      ease: "Power2",
      onComplete: () => this.effectPools.particles.return(hitSprite),
    });
  }

  createMustardExplosion(centerX, centerY) {
    const explosionRadius = this.stats.explosionRadius || 120;
    const radiusSq = explosionRadius * explosionRadius;

    const burst = this.effectPools.particles.get();
    if (burst?.sprite?.scene) {
      burst.active = true;
      burst.sprite.setPosition(centerX, centerY);
      burst.sprite.setScale(0.5);
      burst.sprite.setAlpha(0.9);
      burst.sprite.setTint(0xffdb58);
      burst.sprite.setActive(true).setVisible(true);

      this.scene.tweens.add({
        targets: burst.sprite,
        scaleX: 2.2,
        scaleY: 2.2,
        alpha: 0,
        duration: 320,
        ease: "Cubic.easeOut",
        onComplete: () => this.effectPools.particles.return(burst),
      });
    }

    const enemies = this.scene.enemies || [];
    for (let i = 0; i < enemies.length; i++) {
      const enemy = enemies[i];
      if (!enemy || enemy.isDead || !enemy.active || !enemy.sprite?.active) continue;
      if (distanceSquared(centerX, centerY, enemy.sprite.x, enemy.sprite.y) <= radiusSq) {
        enemy.takeDamage(this.stats.explosionDamage || 18, centerX, centerY);
      }
    }
  }
}

export default GlizzyBlasterWeapon;
