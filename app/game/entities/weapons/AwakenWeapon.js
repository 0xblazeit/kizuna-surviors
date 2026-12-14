import { distanceSquared } from "@/lib/game-logic";
import { BaseWeapon } from "./BaseWeapon.js";

const BLEND_MODE_ADD = 1;

export class AwakenWeapon extends BaseWeapon {
  constructor(scene, player) {
    super(scene, player);
    this.name = "Awakened";
    this.description = "Stun enemies with awakening light";
    this.type = "magic";

    this.levelConfigs = {
      1: { damage: 45, cooldown: 5000, range: 250, targetCount: 1, scale: 0.6 },
      2: { damage: 75, cooldown: 4800, range: 275, targetCount: 1, scale: 0.65 },
      3: { damage: 120, cooldown: 4600, range: 300, targetCount: 2, scale: 0.7 },
      4: { damage: 180, cooldown: 4400, range: 325, targetCount: 2, scale: 0.75 },
      5: { damage: 255, cooldown: 4200, range: 350, targetCount: 3, scale: 0.8 },
      6: { damage: 345, cooldown: 4000, range: 375, targetCount: 3, scale: 0.85 },
      7: { damage: 450, cooldown: 3800, range: 400, targetCount: 4, scale: 0.9 },
      8: { damage: 570, cooldown: 3600, range: 450, targetCount: 5, scale: 1 },
    };

    this.currentLevel = 1;
    this.maxLevel = 8;
    this.updateStats(this.currentLevel);
  }

  updateStats(level) {
    const config = this.levelConfigs[level];
    if (config) {
      this.stats = { ...config };
      this.currentLevel = level;
    }
  }

  levelUp() {
    if (this.currentLevel >= this.maxLevel) return false;
    this.currentLevel++;
    this.updateStats(this.currentLevel);
    return true;
  }

  findTargets() {
    const enemies = this.scene.enemies || [];
    const rangeSq = this.stats.range * this.stats.range;
    const validTargets = [];

    for (let i = 0; i < enemies.length; i++) {
      const enemy = enemies[i];
      if (!enemy || enemy.isDead || !enemy.active || !enemy.sprite?.active) continue;
      if (distanceSquared(this.player.sprite.x, this.player.sprite.y, enemy.sprite.x, enemy.sprite.y) <= rangeSq) {
        validTargets.push(enemy);
      }
    }

    // Fisher-Yates shuffle
    for (let i = validTargets.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [validTargets[i], validTargets[j]] = [validTargets[j], validTargets[i]];
    }

    return validTargets.slice(0, this.stats.targetCount);
  }

  createAwakenEffect(enemy) {
    if (!enemy || enemy.isDead || !enemy.active || !enemy.sprite?.active) return;

    // Cache position BEFORE takeDamage (which may kill/despawn enemy)
    const targetX = enemy.sprite.x;
    const targetY = enemy.sprite.y;
    const damage = this.stats.damage;

    const eye = this.scene.add.sprite(targetX, targetY, "weapon-awaken");
    eye.setScale(0);
    eye.setAlpha(1);
    eye.setDepth(100);
    eye.setBlendMode(BLEND_MODE_ADD);

    this.scene.tweens.add({
      targets: eye,
      scale: { from: 0, to: this.stats.scale * 3.2 },
      alpha: { from: 1, to: 0 },
      duration: 1400,
      ease: "Power2",
      onComplete: () => {
        if (eye.scene) eye.destroy();
      },
    });

    enemy.takeDamage(damage);

    // Push enemy away from player (not from eye which had zero delta!)
    if (!enemy.isDead && enemy.active && enemy.sprite?.active && enemy.sprite.body && this.player?.sprite) {
      const angle = Math.atan2(targetY - this.player.sprite.y, targetX - this.player.sprite.x);
      const knockbackForce = this.currentLevel === this.maxLevel ? 320 : 220;
      enemy.sprite.body.velocity.x += Math.cos(angle) * knockbackForce;
      enemy.sprite.body.velocity.y += Math.sin(angle) * knockbackForce;
    }

    if (this.currentLevel === this.maxLevel) {
      const chainRadiusSq = 150 * 150;
      const enemies = this.scene.enemies || [];
      const chainDamage = Math.floor(damage * 0.5);

      for (let i = 0; i < enemies.length; i++) {
        const nearbyEnemy = enemies[i];
        if (
          !nearbyEnemy ||
          nearbyEnemy === enemy ||
          nearbyEnemy.isDead ||
          !nearbyEnemy.active ||
          !nearbyEnemy.sprite?.active
        ) {
          continue;
        }
        if (distanceSquared(targetX, targetY, nearbyEnemy.sprite.x, nearbyEnemy.sprite.y) <= chainRadiusSq) {
          const nx = nearbyEnemy.sprite.x;
          const ny = nearbyEnemy.sprite.y;
          nearbyEnemy.takeDamage(chainDamage);

          const chainEye = this.scene.add.sprite(targetX, targetY, "weapon-awaken");
          chainEye.setScale(0.35);
          chainEye.setAlpha(0.75);
          chainEye.setBlendMode(BLEND_MODE_ADD);
          chainEye.setDepth(99);

          this.scene.tweens.add({
            targets: chainEye,
            x: nx,
            y: ny,
            scale: 0.1,
            alpha: 0,
            duration: 350,
            ease: "Power2",
            onComplete: () => {
              if (chainEye.scene) chainEye.destroy();
            },
          });
        }
      }

      this.scene.cameras?.main?.shake(120, 0.006);
    }

    const damageText = this.scene.add
      .text(targetX, targetY - 40, String(damage), {
        fontSize: this.currentLevel === this.maxLevel ? "38px" : "30px",
        fontFamily: "VT323",
        color: this.currentLevel === this.maxLevel ? "#FFD700" : "#ffffff",
        stroke: "#000000",
        strokeThickness: 5,
        align: "center",
      })
      .setDepth(101)
      .setOrigin(0.5);

    this.scene.tweens.add({
      targets: damageText,
      y: targetY - 90,
      scale: { from: 1.4, to: 1 },
      alpha: { from: 1, to: 0 },
      duration: 850,
      ease: "Power2",
      onComplete: () => {
        if (damageText.scene) damageText.destroy();
      },
    });
  }

  attack(time) {
    this.lastFiredTime = time;
    const targets = this.findTargets();
    for (let i = 0; i < targets.length; i++) {
      this.createAwakenEffect(targets[i]);
    }
  }
}

export default AwakenWeapon;
