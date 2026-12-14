import { distanceSquared } from "@/lib/game-logic";
import EnemyAdvanced from "../entities/EnemyAdvanced";
import EnemyBasic from "../entities/EnemyBasic";
import EnemyEpic from "../entities/EnemyEpic";
import EnemyShooter from "../entities/EnemyShooter";

const BLEND_MODE_NORMAL = 0;

const ENEMY_SPRITES = [
  "enemy-basic-one",
  "enemy-basic-two",
  "enemy-basic-three",
  "enemy-basic-four",
  "enemy-basic-five",
  "enemy-basic-six",
];

const ENEMY_ADVANCED_SPRITES = [
  "enemy-advanced-one",
  "enemy-advanced-two",
  "enemy-advanced-three",
  "enemy-advanced-four",
  "enemy-advanced-five",
  "enemy-advanced-six",
];

const ENEMY_EPIC_SPRITES = [
  "enemy-epic-one",
  "enemy-epic-two",
  "enemy-epic-three",
  "enemy-epic-four",
  "enemy-epic-five",
  "enemy-epic-six",
];

const INITIAL_POOL_SIZES = {
  basic: 24,
  advanced: 12,
  epic: 6,
  shooter: 10,
};

const MAX_POOL_SIZES = {
  basic: 120,
  advanced: 60,
  epic: 30,
  shooter: 40,
};

export class EnemyPool {
  constructor(scene) {
    this.scene = scene;
    this.pools = {
      basic: [],
      advanced: [],
      epic: [],
      shooter: [],
    };
    this.activeEnemies = {
      basic: new Set(),
      advanced: new Set(),
      epic: new Set(),
      shooter: new Set(),
    };
    this.lastCleanupTime = 0;
    this.cleanupInterval = 5000;
    this.cleanupThreshold = 1800;
    this.maxCleanupPerInterval = 40;
  }

  initialize() {
    for (const [type, size] of Object.entries(INITIAL_POOL_SIZES)) {
      for (let i = 0; i < size; i++) {
        this._createEnemy(type);
      }
    }
  }

  _createEnemy(type) {
    let enemy;
    const offscreenX = -1000;
    const offscreenY = -1000;

    switch (type) {
      case "basic":
        enemy = new EnemyBasic(
          this.scene,
          offscreenX,
          offscreenY,
          ENEMY_SPRITES[Math.floor(Math.random() * ENEMY_SPRITES.length)],
        );
        break;
      case "advanced":
        enemy = new EnemyAdvanced(
          this.scene,
          offscreenX,
          offscreenY,
          ENEMY_ADVANCED_SPRITES[Math.floor(Math.random() * ENEMY_ADVANCED_SPRITES.length)],
        );
        break;
      case "epic":
        enemy = new EnemyEpic(
          this.scene,
          offscreenX,
          offscreenY,
          ENEMY_EPIC_SPRITES[Math.floor(Math.random() * ENEMY_EPIC_SPRITES.length)],
        );
        break;
      case "shooter":
        enemy = new EnemyShooter(this.scene, offscreenX, offscreenY, "enemy-shooter");
        break;
      default:
        return null;
    }

    enemy.active = false;
    enemy.isDead = false;
    if (enemy.sprite) {
      enemy.sprite.setActive(false);
      enemy.sprite.setVisible(false);
      if (enemy.sprite.body) {
        enemy.sprite.body.setVelocity(0, 0);
        enemy.sprite.body.enable = false;
      }
    }

    this.pools[type].push(enemy);
    return enemy;
  }

  spawn(type, x, y, config = {}) {
    const pool = this.pools[type];
    if (!pool) return null;

    const now = this.scene?.time?.now ?? Date.now();
    if (now - this.lastCleanupTime > this.cleanupInterval) {
      this._cleanupInactiveEnemies();
      this.lastCleanupTime = now;
    }

    let enemy = pool.find((e) => !e.active && !e.isDead && e.sprite?.scene);

    if (!enemy) {
      this._cleanupInactiveEnemies();
      enemy = pool.find((e) => !e.active && !e.isDead && e.sprite?.scene);
    }

    if (!enemy && pool.length < MAX_POOL_SIZES[type]) {
      enemy = this._createEnemy(type);
    }

    if (!enemy) {
      return null;
    }

    this._configureEnemy(enemy, type, x, y, config);
    return enemy;
  }

  _configureEnemy(enemy, type, x, y, config) {
    const baseConfig = this._getBaseConfig(type);
    const finalConfig = { ...baseConfig, ...config };

    enemy.active = true;
    enemy.isDead = false;
    enemy.isStaggered = false;
    enemy.isStunned = false;
    enemy.movementEnabled = true;

    enemy.health = finalConfig.maxHealth;
    enemy.maxHealth = finalConfig.maxHealth;
    enemy.moveSpeed = finalConfig.moveSpeed;
    enemy.attackDamage = finalConfig.attackDamage;

    if (enemy.stats) {
      enemy.stats.maxHealth = finalConfig.maxHealth;
      enemy.stats.currentHealth = finalConfig.maxHealth;
      enemy.stats.moveSpeed = finalConfig.moveSpeed;
      enemy.stats.attackDamage = finalConfig.attackDamage;
      enemy.stats.damage = finalConfig.attackDamage;
    }

    enemy.lastAttackTime = 0;
    enemy.lastMoveTime = 0;
    enemy.lastTrailTime = 0;

    if (type === "shooter") {
      enemy.attackRange = finalConfig.attackRange;
      enemy.projectileSpeed = finalConfig.projectileSpeed;
    }

    if (enemy.sprite) {
      this.scene?.tweens?.killTweensOf(enemy.sprite);
      enemy.sprite.setActive(true);
      enemy.sprite.setVisible(true);
      enemy.sprite.setPosition(x, y);
      enemy.sprite.setScale(finalConfig.scale);
      enemy.sprite.setAlpha(1);
      enemy.sprite.setBlendMode(BLEND_MODE_NORMAL);
      enemy.sprite.clearTint();

      if (!enemy.sprite.body && this.scene?.physics) {
        this.scene.physics.add.existing(enemy.sprite);
      }
      if (enemy.sprite.body) {
        enemy.sprite.body.enable = true;
        enemy.sprite.body.setVelocity(0, 0);
      }
    }

    enemy.onSpawn?.();
    this.activeEnemies[type].add(enemy);
  }

  despawn(enemy) {
    if (!enemy) return;

    enemy.isDead = false;
    enemy.active = false;
    enemy.onDespawn?.();

    if (enemy.sprite?.scene) {
      this.scene?.tweens?.killTweensOf(enemy.sprite);
      enemy.sprite.setActive(false);
      enemy.sprite.setVisible(false);
      enemy.sprite.setPosition(-1000, -1000);
      if (enemy.sprite.body) {
        enemy.sprite.body.setVelocity(0, 0);
        enemy.sprite.body.enable = false;
      }
    }

    if (this.scene?.enemies) {
      const idx = this.scene.enemies.indexOf(enemy);
      if (idx > -1) {
        this.scene.enemies.splice(idx, 1);
      }
    }

    this.activeEnemies[enemy.type]?.delete(enemy);
  }

  _getBaseConfig(type) {
    const waveScaling = this.scene?.gameState?.waveScaling || {
      healthMultiplier: 1,
      damageMultiplier: 1,
      speedMultiplier: 1,
    };
    const healthMul = Number.isFinite(waveScaling.healthMultiplier) ? waveScaling.healthMultiplier : 1;
    const damageMul = Number.isFinite(waveScaling.damageMultiplier) ? waveScaling.damageMultiplier : 1;
    const speedMul = Number.isFinite(waveScaling.speedMultiplier) ? waveScaling.speedMultiplier : 1;

    switch (type) {
      case "basic":
        return {
          maxHealth: Math.round((75 + Math.random() * 100) * healthMul),
          moveSpeed: (1.0 + Math.random() * 0.65) * speedMul,
          attackDamage: Math.round(8 * damageMul),
          scale: 0.32 + Math.random() * 0.16,
        };
      case "advanced":
        return {
          maxHealth: Math.round(240 * healthMul),
          moveSpeed: (1.0 + Math.random() * 0.45) * speedMul,
          attackDamage: Math.round(14 * damageMul),
          scale: 0.45 + Math.random() * 0.15,
        };
      case "epic":
        return {
          maxHealth: Math.round(520 * healthMul),
          moveSpeed: (1.1 + Math.random() * 0.4) * speedMul,
          attackDamage: Math.round(20 * damageMul),
          scale: 0.55 + Math.random() * 0.15,
        };
      case "shooter":
        return {
          maxHealth: Math.round(180 * healthMul),
          moveSpeed: (0.85 + Math.random() * 0.25) * speedMul,
          attackDamage: Math.round(10 * damageMul),
          scale: 0.35 + Math.random() * 0.2,
          attackRange: 280 + Math.random() * 160,
          projectileSpeed: 180 + Math.random() * 200,
        };
      default:
        return {
          maxHealth: 100,
          moveSpeed: 1.2,
          attackDamage: 8,
          scale: 0.4,
        };
    }
  }

  _cleanupInactiveEnemies() {
    if (!this.scene?.player) return;

    let totalCleaned = 0;
    const playerX = this.scene.player.x;
    const playerY = this.scene.player.y;
    const thresholdSq = this.cleanupThreshold * this.cleanupThreshold;

    for (const pool of Object.values(this.pools)) {
      for (let i = 0; i < pool.length && totalCleaned < this.maxCleanupPerInterval; i++) {
        const enemy = pool[i];
        if (!enemy?.active) continue;

        if (enemy.isDead || !enemy.sprite || !enemy.sprite.active) {
          this.despawn(enemy);
          totalCleaned++;
          continue;
        }

        const distSq = distanceSquared(enemy.sprite.x, enemy.sprite.y, playerX, playerY);
        if (distSq > thresholdSq) {
          this.despawn(enemy);
          totalCleaned++;
        }
      }
    }
  }

  cleanup() {
    for (const type of Object.keys(this.pools)) {
      for (const enemy of this.pools[type]) {
        enemy?.destroyPermanent?.();
      }
      this.pools[type] = [];
      this.activeEnemies[type].clear();
    }
  }
}

export default EnemyPool;
