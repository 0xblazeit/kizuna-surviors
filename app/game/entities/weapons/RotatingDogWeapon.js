import { distanceSquared } from "@/lib/game-logic";
import { BaseWeapon } from "./BaseWeapon.js";

export class RotatingDogWeapon extends BaseWeapon {
  constructor(scene, player) {
    super(scene, player);
    this.name = "Taco Doggie";

    this.levelConfigs = {
      1: {
        damage: 6,
        pierce: 1,
        count: 1,
        cooldown: 900,
        range: 90,
        speed: 300,
        detectionRange: 180,
        guardDistance: 170,
        scale: 0.4,
      },
      2: {
        damage: 9,
        pierce: 1,
        count: 2,
        cooldown: 850,
        range: 95,
        speed: 320,
        detectionRange: 190,
        guardDistance: 175,
        scale: 0.45,
      },
      3: {
        damage: 13,
        pierce: 2,
        count: 3,
        cooldown: 800,
        range: 100,
        speed: 340,
        detectionRange: 200,
        guardDistance: 180,
        scale: 0.5,
      },
      4: {
        damage: 18,
        pierce: 2,
        count: 3,
        cooldown: 750,
        range: 105,
        speed: 360,
        detectionRange: 210,
        guardDistance: 185,
        scale: 0.55,
      },
      5: {
        damage: 24,
        pierce: 3,
        count: 4,
        cooldown: 700,
        range: 110,
        speed: 380,
        detectionRange: 220,
        guardDistance: 190,
        scale: 0.58,
      },
      6: {
        damage: 32,
        pierce: 3,
        count: 5,
        cooldown: 650,
        range: 115,
        speed: 400,
        detectionRange: 230,
        guardDistance: 195,
        scale: 0.6,
      },
      7: {
        damage: 40,
        pierce: 4,
        count: 6,
        cooldown: 600,
        range: 120,
        speed: 420,
        detectionRange: 240,
        guardDistance: 200,
        scale: 0.66,
      },
      8: {
        damage: 52,
        pierce: 5,
        count: 7,
        cooldown: 500,
        range: 130,
        speed: 440,
        detectionRange: 250,
        guardDistance: 210,
        scale: 0.72,
        isMaxLevel: true,
      },
    };

    this.currentLevel = 1;
    this.maxLevel = 8;
    this.stats = {
      ...this.levelConfigs[this.currentLevel],
      attackDuration: 200,
      returnSpeed: 450,
    };

    this.effectColors = {
      primary: 0xffffff,
      secondary: 0x0099ff,
      energy: 0xaaddff,
      maxLevel: {
        primary: 0xffd700,
        secondary: 0xffa500,
        energy: 0xffff00,
      },
    };

    this.activeProjectiles = [];
  }

  initialize() {
    this.spawnDogs();
  }

  spawnDogs() {
    this.activeProjectiles.forEach((dog) => {
      if (dog.sprite) {
        if (dog.sprite.particles?.scene) dog.sprite.particles.destroy();
        if (dog.sprite.preFX) dog.sprite.preFX.clear();
        if (dog.sprite.scene) dog.sprite.destroy();
      }
    });
    this.activeProjectiles = [];

    if (!this.player?.sprite || this.isDestroyed) return;

    const count = this.stats.count;
    const guardDistance = this.stats.guardDistance;

    for (let i = 0; i < count; i++) {
      const randomAngle = (i / count) * Math.PI * 2;
      const randomDistance = guardDistance * (0.85 + Math.random() * 0.3);

      const sprite = this.scene.add.sprite(
        this.player.x + Math.cos(randomAngle) * randomDistance,
        this.player.y + Math.sin(randomAngle) * randomDistance,
        "weapon-dog-projectile",
      );
      sprite.setScale(this.stats.scale);
      sprite.setOrigin(0.5, 0.5);
      sprite.setDepth(6);

      if (this.currentLevel === this.maxLevel) {
        sprite.setTint(this.effectColors.maxLevel.primary);
        this.addMaxLevelEffects(sprite);
      }

      this.activeProjectiles.push({
        sprite,
        currentAngle: randomAngle,
        targetAngle: randomAngle,
        distance: randomDistance,
        targetDistance: randomDistance,
        state: "guarding",
        lastAttackTime: 0,
        attackStartTime: 0,
        targetEnemy: null,
        originalScale: this.stats.scale,
        nextPatrolTime: 0,
        nextRotationTime: 0,
        patrolSpeed: 0.6 + Math.random() * 0.4,
        avoidanceRadius: 40,
        facingAngle: randomAngle,
        targetFacingAngle: randomAngle,
      });
    }
  }

  update(time, delta) {
    if (!super.update(time, delta)) return;
    if (!this.player?.sprite) return;

    const enemies = this.scene.enemies || [];
    const detectionRangeSq = this.stats.detectionRange * this.stats.detectionRange;
    const maxChaseDistSq = (this.stats.detectionRange * 1.5) ** 2;
    const maxPlayerDistSq = (this.stats.guardDistance * 2) ** 2;

    for (let d = 0; d < this.activeProjectiles.length; d++) {
      const dog = this.activeProjectiles[d];
      if (!dog.sprite?.active) continue;

      if (dog.targetEnemy && (dog.targetEnemy.isDead || !dog.targetEnemy.active || !dog.targetEnemy.sprite?.active)) {
        dog.targetEnemy = null;
        dog.state = "seeking";
      }

      if (dog.state === "attacking" && time - dog.attackStartTime > 800) {
        dog.state = "seeking";
        dog.targetEnemy = null;
      }

      if (distanceSquared(dog.sprite.x, dog.sprite.y, this.player.x, this.player.y) > maxPlayerDistSq) {
        dog.state = "seeking";
        dog.targetEnemy = null;
      }

      if (dog.state !== "attacking" && time - dog.lastAttackTime >= this.stats.cooldown) {
        let nearestEnemy = null;
        let nearestDistSq = detectionRangeSq;

        for (let i = 0; i < enemies.length; i++) {
          const enemy = enemies[i];
          if (!enemy || enemy.isDead || !enemy.active || !enemy.sprite?.active) continue;
          const distSq = distanceSquared(dog.sprite.x, dog.sprite.y, enemy.sprite.x, enemy.sprite.y);
          if (distSq < nearestDistSq) {
            nearestDistSq = distSq;
            nearestEnemy = enemy;
          }
        }

        if (nearestEnemy) {
          dog.targetEnemy = nearestEnemy;
          dog.state = "chasing";
        }
      }

      switch (dog.state) {
        case "seeking":
        case "guarding": {
          if (time > dog.nextPatrolTime) {
            dog.targetAngle = dog.currentAngle + ((Math.random() - 0.5) * Math.PI) / 2;
            dog.targetDistance = this.stats.guardDistance * (0.8 + Math.random() * 0.4);
            dog.nextPatrolTime = time + 2000 + Math.random() * 2000;
          }

          if (time > dog.nextRotationTime) {
            dog.targetFacingAngle = dog.facingAngle + (Math.random() - 0.5) * Math.PI;
            dog.nextRotationTime = time + 1000 + Math.random() * 1500;
          }

          dog.currentAngle = this.lerpAngle(dog.currentAngle, dog.targetAngle, 0.02);
          dog.distance = this.lerp(dog.distance, dog.targetDistance, 0.02);
          dog.facingAngle = this.lerpAngle(dog.facingAngle, dog.targetFacingAngle, 0.05);

          let targetX = this.player.x + Math.cos(dog.currentAngle) * dog.distance;
          let targetY = this.player.y + Math.sin(dog.currentAngle) * dog.distance;

          let avoidX = 0;
          let avoidY = 0;
          for (let j = 0; j < this.activeProjectiles.length; j++) {
            const otherDog = this.activeProjectiles[j];
            if (otherDog === dog || !otherDog.sprite?.active) continue;
            const dx = dog.sprite.x - otherDog.sprite.x;
            const dy = dog.sprite.y - otherDog.sprite.y;
            const distSq = dx * dx + dy * dy;

            // Guard dist > 0 to prevent division by zero / NaN positions
            if (distSq > 0.001 && distSq < dog.avoidanceRadius * dog.avoidanceRadius) {
              const dist = Math.sqrt(distSq);
              const force = (dog.avoidanceRadius - dist) / dog.avoidanceRadius;
              avoidX += (dx / dist) * force * 30;
              avoidY += (dy / dist) * force * 30;
            }
          }

          targetX += avoidX;
          targetY += avoidY;

          const moveSpeed = 0.1 * dog.patrolSpeed;
          dog.sprite.x = this.lerp(dog.sprite.x, targetX, moveSpeed);
          dog.sprite.y = this.lerp(dog.sprite.y, targetY, moveSpeed);
          dog.sprite.rotation = dog.facingAngle;
          break;
        }

        case "chasing": {
          if (dog.targetEnemy?.sprite?.active && !dog.targetEnemy.isDead) {
            const distSq = distanceSquared(
              dog.sprite.x,
              dog.sprite.y,
              dog.targetEnemy.sprite.x,
              dog.targetEnemy.sprite.y,
            );
            if (distSq > maxChaseDistSq) {
              dog.state = "seeking";
              dog.targetEnemy = null;
              break;
            }

            const speedMultiplier = distSq > 100 * 100 ? 2.0 : 1.5;
            this.moveTowardsPoint(dog, dog.targetEnemy.sprite.x, dog.targetEnemy.sprite.y, delta, speedMultiplier);

            if (distSq < 70 * 70 && time - dog.lastAttackTime >= this.stats.cooldown) {
              const hitX = dog.targetEnemy.sprite.x;
              const hitY = dog.targetEnemy.sprite.y;
              dog.state = "attacking";
              dog.attackStartTime = time;
              dog.lastAttackTime = time;
              this.handleHit(dog.targetEnemy, dog);
              this.createAttackEffect(hitX, hitY);
            }
          } else {
            dog.state = "seeking";
            dog.targetEnemy = null;
          }
          break;
        }

        case "attacking": {
          if (time - dog.attackStartTime >= this.stats.attackDuration) {
            dog.state = "seeking";
            dog.targetEnemy = null;
          }
          break;
        }
      }

      if (dog.sprite.particles?.scene) {
        dog.sprite.particles.setPosition(dog.sprite.x, dog.sprite.y);
      }
    }
  }

  lerp(start, end, factor) {
    return start + (end - start) * factor;
  }

  lerpAngle(start, end, t) {
    let diff = end - start;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return start + diff * t;
  }

  moveTowardsPoint(dog, targetX, targetY, delta, speedMultiplier = 1) {
    const dx = targetX - dog.sprite.x;
    const dy = targetY - dog.sprite.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance <= 0.001) return;

    const speed = this.stats.speed * speedMultiplier;
    const movement = (speed * delta) / 1000;
    const ratio = Math.min(movement / distance, 1);

    dog.sprite.x += dx * ratio;
    dog.sprite.y += dy * ratio;
    dog.sprite.rotation = Math.atan2(dy, dx);
  }

  createAttackEffect(targetX, targetY) {
    if (!this.scene?.sys?.isActive()) return;
    const energyBurst = this.scene.add.sprite(targetX, targetY, "weapon-dog-projectile");
    energyBurst.setScale(0.15);
    energyBurst.setAlpha(0.45);
    energyBurst.setTint(
      this.currentLevel === this.maxLevel ? this.effectColors.maxLevel.energy : this.effectColors.energy,
    );
    energyBurst.setDepth(8);

    this.scene.tweens.add({
      targets: energyBurst,
      scaleX: 0.85,
      scaleY: 0.85,
      alpha: 0,
      duration: 160,
      ease: "Quad.easeOut",
      onComplete: () => {
        if (energyBurst.scene) energyBurst.destroy();
      },
    });
  }

  handleHit(enemy, dog) {
    if (!enemy || enemy.isDead || !enemy.active || !enemy.sprite?.active) return;

    const sourceX = dog.sprite.x;
    const sourceY = dog.sprite.y;
    const hitX = enemy.sprite.x;
    const hitY = enemy.sprite.y;

    if (this.currentLevel === this.maxLevel && Math.random() < 0.3) {
      const critDamage = Math.floor(this.stats.damage * 1.5);
      enemy.takeDamage(critDamage, sourceX, sourceY);

      if (this.scene?.sys?.isActive()) {
        const critText = this.scene.add
          .text(hitX, hitY - 22, `CRIT! ${critDamage}`, {
            fontSize: "20px",
            fontFamily: "VT323",
            fill: "#ffd700",
            stroke: "#000000",
            strokeThickness: 3,
          })
          .setOrigin(0.5)
          .setDepth(120);

        this.scene.tweens.add({
          targets: critText,
          y: critText.y - 28,
          alpha: 0,
          duration: 700,
          ease: "Cubic.easeOut",
          onComplete: () => {
            if (critText.scene) critText.destroy();
          },
        });
      }
      return;
    }

    enemy.takeDamage(this.stats.damage, sourceX, sourceY);
  }

  levelUp() {
    if (this.currentLevel >= this.maxLevel) return false;

    const oldCount = this.stats.count;
    this.currentLevel++;
    const newStats = this.levelConfigs[this.currentLevel];
    this.stats = { ...this.stats, ...newStats };

    if (newStats.count > oldCount || this.currentLevel === this.maxLevel) {
      this.spawnDogs();
    } else {
      this.activeProjectiles.forEach((dog) => {
        dog.originalScale = this.stats.scale;
        if (dog.sprite?.scene) {
          dog.sprite.setScale(this.stats.scale);
        }
      });
    }

    return true;
  }

  destroy() {
    if (this.isDestroyed) return;
    this.activeProjectiles.forEach((dog) => {
      if (dog.sprite) {
        if (dog.sprite.particles?.scene) dog.sprite.particles.destroy();
        if (dog.sprite.preFX) dog.sprite.preFX.clear();
        if (dog.sprite.scene) dog.sprite.destroy();
      }
    });
    this.activeProjectiles = [];
    super.destroy();
  }

  addMaxLevelEffects(sprite) {
    if (sprite.preFX) {
      const glowFX = sprite.preFX.addGlow();
      glowFX.color = this.effectColors.maxLevel.energy;
      glowFX.outerStrength = 3;
      glowFX.innerStrength = 1;
    }

    const particles = this.scene.add.particles(sprite.x, sprite.y, "weapon-dog-projectile", {
      scale: { start: 0.16, end: 0 },
      alpha: { start: 0.55, end: 0 },
      tint: [this.effectColors.maxLevel.primary, this.effectColors.maxLevel.secondary],
      speed: 20,
      lifespan: 200,
      quantity: 1,
      frequency: 80,
      blendMode: "ADD",
    });

    sprite.particles = particles;
  }
}
