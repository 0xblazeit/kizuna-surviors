import { distanceSquared } from "@/lib/game-logic";
import { BaseWeapon } from "./BaseWeapon.js";

export class MilkWeapon extends BaseWeapon {
  constructor(scene, player) {
    super(scene, player);
    this.name = "GooBoo";
    this.description = "Creates pools of damaging GooBoo wreckage on the ground.";
    this.type = "magic";

    this.levelConfigs = {
      1: {
        damage: 10,
        pierce: 1,
        cooldown: 2000,
        range: 300,
        speed: 0,
        scale: 0.5,
        criticalChance: 0.05,
        splashRadius: 45,
        puddleCount: 2,
        puddleDuration: 6000,
        slowAmount: 0.7,
      },
      2: {
        damage: 30,
        pierce: 2,
        cooldown: 1400,
        range: 375,
        speed: 0,
        scale: 0.55,
        criticalChance: 0.12,
        splashRadius: 60,
        puddleCount: 4,
        puddleDuration: 7000,
        slowAmount: 0.65,
      },
      3: {
        damage: 45,
        pierce: 3,
        cooldown: 1300,
        range: 400,
        speed: 0,
        scale: 0.6,
        criticalChance: 0.14,
        splashRadius: 70,
        puddleCount: 5,
        puddleDuration: 8000,
        slowAmount: 0.6,
      },
      4: {
        damage: 65,
        pierce: 3,
        cooldown: 1200,
        range: 425,
        speed: 0,
        scale: 0.65,
        criticalChance: 0.16,
        splashRadius: 80,
        puddleCount: 6,
        puddleDuration: 9000,
        slowAmount: 0.55,
      },
      5: {
        damage: 90,
        pierce: 4,
        cooldown: 1100,
        range: 450,
        speed: 0,
        scale: 0.7,
        criticalChance: 0.18,
        splashRadius: 90,
        puddleCount: 7,
        puddleDuration: 10000,
        slowAmount: 0.5,
      },
      6: {
        damage: 120,
        pierce: 4,
        cooldown: 1000,
        range: 475,
        speed: 0,
        scale: 0.75,
        criticalChance: 0.2,
        splashRadius: 100,
        puddleCount: 8,
        puddleDuration: 11000,
        slowAmount: 0.45,
      },
      7: {
        damage: 160,
        pierce: 5,
        cooldown: 900,
        range: 500,
        speed: 0,
        scale: 0.8,
        criticalChance: 0.22,
        splashRadius: 110,
        puddleCount: 9,
        puddleDuration: 12000,
        slowAmount: 0.4,
      },
      8: {
        damage: 200,
        pierce: 6,
        cooldown: 800,
        range: 525,
        speed: 0,
        scale: 0.85,
        criticalChance: 0.25,
        splashRadius: 120,
        puddleCount: 10,
        puddleDuration: 13000,
        slowAmount: 0.35,
        isMaxLevel: true,
      },
    };

    this.currentLevel = 1;
    this.maxLevel = 8;
    this.stats = { ...this.levelConfigs[this.currentLevel] };
    this.activePuddles = [];
  }

  attack(time) {
    this.lastFiredTime = time;
    if (this.activePuddles.length < this.stats.puddleCount) {
      this.createMilkPuddle();
    }
  }

  createMilkPuddle() {
    if (!this.player?.sprite || this.isDestroyed) return;

    while (this.activePuddles.length >= this.stats.puddleCount) {
      this.removePuddle(this.activePuddles[0]);
    }

    const angle = Math.random() * Math.PI * 2;
    const distance = 40 + Math.random() * (this.stats.range - 40);
    const x = this.player.sprite.x + Math.cos(angle) * distance;
    const y = this.player.sprite.y + Math.sin(angle) * distance;

    const puddle = this.scene.add.sprite(x, y, "weapon-magic-milk");
    puddle.setScale(0);
    puddle.setAlpha(0.9);
    puddle.setDepth(3);

    if (this.currentLevel === this.maxLevel) {
      const auraLayers = [];
      for (let i = 0; i < 2; i++) {
        const aura = this.scene.add.sprite(x, y, "weapon-magic-milk");
        aura.setScale(0);
        aura.setAlpha(0.18 - i * 0.05);
        aura.setTint(0xffffff);
        aura.setDepth(2);
        auraLayers.push(aura);

        this.scene.tweens.add({
          targets: aura,
          angle: i % 2 === 0 ? 360 : -360,
          scaleX: this.stats.scale * (1.4 + i * 0.2),
          scaleY: this.stats.scale * (1.4 + i * 0.2),
          duration: 2000 - i * 300,
          repeat: -1,
          ease: "Sine.easeInOut",
        });
      }
      puddle.auraLayers = auraLayers;
    }

    const puddleData = {
      sprite: puddle,
      x,
      y,
      radius: this.stats.splashRadius,
      lastDamageTime: new Map(),
      affectedEnemies: new Set(),
      timer: null,
    };

    this.activePuddles.push(puddleData);

    this.scene.tweens.add({
      targets: puddle,
      scaleX: this.stats.scale,
      scaleY: this.stats.scale,
      duration: 200,
      ease: "Back.easeOut",
    });

    puddleData.timer = this.scene.time.delayedCall(this.stats.puddleDuration, () => {
      this.removePuddle(puddleData);
    });
  }

  removePuddle(puddleData) {
    if (!puddleData) return;

    puddleData.timer?.remove?.(false);
    puddleData.timer = null;

    for (const enemy of puddleData.affectedEnemies) {
      this.removeSlowEffect(enemy);
    }
    puddleData.affectedEnemies.clear();
    puddleData.lastDamageTime.clear();

    const index = this.activePuddles.indexOf(puddleData);
    if (index !== -1) {
      this.activePuddles.splice(index, 1);
    }

    if (puddleData.sprite?.auraLayers) {
      puddleData.sprite.auraLayers.forEach((aura) => {
        if (aura?.scene) aura.destroy();
      });
      puddleData.sprite.auraLayers = null;
    }
    if (puddleData.sprite?.scene) {
      puddleData.sprite.destroy();
    }
  }

  removeSlowEffect(enemy) {
    if (!enemy) return;
    if (enemy.originalMoveSpeed !== undefined) {
      enemy.moveSpeed = enemy.originalMoveSpeed;
      delete enemy.originalMoveSpeed;
    }
  }

  applySlowEffect(enemy) {
    if (enemy.originalMoveSpeed === undefined) {
      enemy.originalMoveSpeed = enemy.moveSpeed;
    }
    enemy.moveSpeed = enemy.originalMoveSpeed * this.stats.slowAmount;
  }

  showDamageText(x, y, damage, isCritical) {
    if (!this.scene?.sys?.isActive()) return;
    const text = this.scene.add
      .text(x, y - 20, isCritical ? `CRIT! ${Math.floor(damage)}` : String(Math.floor(damage)), {
        fontSize: isCritical ? "20px" : "16px",
        fontFamily: "VT323",
        fill: isCritical ? "#ffd700" : "#ffffff",
        stroke: "#000000",
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(120);

    this.scene.tweens.add({
      targets: text,
      y: text.y - 26,
      alpha: 0,
      duration: 650,
      ease: "Cubic.easeOut",
      onComplete: () => {
        if (text.scene) text.destroy();
      },
    });
  }

  update(time, delta) {
    if (!super.update(time, delta)) return;
    if (this.activePuddles.length === 0) return;

    const enemies = this.scene.enemies || [];

    // Distance-based overlap check against live enemies (no leaked static Phaser colliders!)
    for (let p = 0; p < this.activePuddles.length; p++) {
      const puddle = this.activePuddles[p];
      if (!puddle?.sprite?.scene) continue;

      const radiusSq = puddle.radius * puddle.radius;
      const inPuddleNow = new Set();

      for (let i = 0; i < enemies.length; i++) {
        const enemy = enemies[i];
        if (!enemy || enemy.isDead || !enemy.active || !enemy.sprite?.active) continue;

        const distSq = distanceSquared(enemy.sprite.x, enemy.sprite.y, puddle.x, puddle.y);
        if (distSq <= radiusSq) {
          inPuddleNow.add(enemy);
          if (!puddle.affectedEnemies.has(enemy)) {
            this.applySlowEffect(enemy);
            puddle.affectedEnemies.add(enemy);
          }

          const lastTick = puddle.lastDamageTime.get(enemy.id) || 0;
          if (time - lastTick >= 500) {
            const isCritical = Math.random() < this.stats.criticalChance;
            const damage = isCritical ? this.stats.damage * 1.5 : this.stats.damage;
            const hitX = enemy.sprite.x;
            const hitY = enemy.sprite.y;

            enemy.takeDamage(damage);
            puddle.lastDamageTime.set(enemy.id, time);
            this.showDamageText(hitX, hitY, damage, isCritical);
          }
        }
      }

      for (const prevEnemy of puddle.affectedEnemies) {
        if (!inPuddleNow.has(prevEnemy) || prevEnemy.isDead || !prevEnemy.active) {
          this.removeSlowEffect(prevEnemy);
          puddle.affectedEnemies.delete(prevEnemy);
        }
      }
    }
  }

  levelUp() {
    if (this.currentLevel >= this.maxLevel) return false;

    this.currentLevel++;
    this.stats = { ...this.stats, ...this.levelConfigs[this.currentLevel] };

    this.activePuddles.forEach((puddleData) => {
      puddleData.radius = this.stats.splashRadius;
      if (puddleData.sprite?.scene) {
        puddleData.sprite.setScale(this.stats.scale);
      }
    });

    return true;
  }

  destroy() {
    while (this.activePuddles.length > 0) {
      this.removePuddle(this.activePuddles[0]);
    }
    super.destroy();
  }
}

export default MilkWeapon;
