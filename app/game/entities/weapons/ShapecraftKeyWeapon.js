import { distanceSquared } from "@/lib/game-logic";
import BaseWeapon from "./BaseWeapon";

const SHAPE_SIDES = {
  triangle: 3,
  square: 4,
  pentagon: 5,
  hexagon: 6,
  octagon: 8,
};

const SHAPE_COLORS = {
  triangle: { primary: 0x00ffff, energy: 0xaaffff },
  square: { primary: 0xff00ff, energy: 0xffaaff },
  pentagon: { primary: 0xffff00, energy: 0xffffaa },
  hexagon: { primary: 0x00ff00, energy: 0xaaffaa },
  octagon: { primary: 0xff0000, energy: 0xffaaaa },
};

// Precomputed 36-step rainbow palette (zero per-frame allocations)
const RAINBOW_COLORS = Array.from({ length: 36 }, (_, i) => {
  const hue = (i / 36) * 360;
  const c = 1;
  const x = 1 - Math.abs(((hue / 60) % 2) - 1);
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return (Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255);
});

export default class ShapecraftKeyWeapon extends BaseWeapon {
  constructor(scene, player) {
    super(scene, player);

    this.name = "Shapebinder";
    this.description = "Conjures geometric shapes with neon trails that seek out enemies";
    this.shapeColors = SHAPE_COLORS;
    this.maxLevelColors = { primary: 0xffffff, energy: 0xffffff };

    this.levelConfigs = {
      1: {
        damage: 6,
        pierce: 2,
        cooldown: 1200,
        range: 350,
        speed: 250,
        scale: 0.45,
        projectileCount: 2,
        shapeTypes: ["triangle"],
        trailAlpha: 0.6,
        trailScale: 0.95,
        trailSpacing: 0.05,
        trailLength: 5,
        rotationSpeed: 3,
        seekingSpeed: 190,
      },
      2: {
        damage: 9,
        pierce: 2,
        cooldown: 1100,
        range: 375,
        speed: 260,
        scale: 0.5,
        projectileCount: 2,
        shapeTypes: ["triangle", "square"],
        trailAlpha: 0.65,
        trailScale: 0.95,
        trailSpacing: 0.05,
        trailLength: 6,
        rotationSpeed: 3.2,
        seekingSpeed: 200,
      },
      3: {
        damage: 12,
        pierce: 3,
        cooldown: 1000,
        range: 400,
        speed: 270,
        scale: 0.55,
        projectileCount: 3,
        shapeTypes: ["triangle", "square", "pentagon"],
        trailAlpha: 0.7,
        trailScale: 0.95,
        trailSpacing: 0.05,
        trailLength: 6,
        rotationSpeed: 3.4,
        seekingSpeed: 210,
      },
      4: {
        damage: 16,
        pierce: 3,
        cooldown: 900,
        range: 425,
        speed: 280,
        scale: 0.6,
        projectileCount: 3,
        shapeTypes: ["triangle", "square", "pentagon", "hexagon"],
        trailAlpha: 0.75,
        trailScale: 0.95,
        trailSpacing: 0.045,
        trailLength: 7,
        rotationSpeed: 3.6,
        seekingSpeed: 220,
      },
      5: {
        damage: 20,
        pierce: 4,
        cooldown: 800,
        range: 450,
        speed: 290,
        scale: 0.62,
        projectileCount: 4,
        shapeTypes: ["triangle", "square", "pentagon", "hexagon", "octagon"],
        trailAlpha: 0.8,
        trailScale: 0.95,
        trailSpacing: 0.04,
        trailLength: 7,
        rotationSpeed: 3.8,
        seekingSpeed: 230,
      },
      6: {
        damage: 25,
        pierce: 4,
        cooldown: 700,
        range: 475,
        speed: 300,
        scale: 0.65,
        projectileCount: 4,
        shapeTypes: ["triangle", "square", "pentagon", "hexagon", "octagon"],
        trailAlpha: 0.85,
        trailScale: 0.96,
        trailSpacing: 0.04,
        trailLength: 8,
        rotationSpeed: 4.0,
        seekingSpeed: 240,
      },
      7: {
        damage: 30,
        pierce: 5,
        cooldown: 600,
        range: 500,
        speed: 310,
        scale: 0.7,
        projectileCount: 5,
        shapeTypes: ["triangle", "square", "pentagon", "hexagon", "octagon"],
        trailAlpha: 0.9,
        trailScale: 0.96,
        trailSpacing: 0.04,
        trailLength: 8,
        rotationSpeed: 4.2,
        seekingSpeed: 250,
      },
      8: {
        damage: 42,
        pierce: 6,
        cooldown: 450,
        range: 550,
        speed: 340,
        scale: 0.8,
        projectileCount: 5,
        shapeTypes: ["triangle", "square", "pentagon", "hexagon", "octagon"],
        trailAlpha: 0.95,
        trailScale: 0.97,
        trailSpacing: 0.05,
        trailLength: 8,
        rotationSpeed: 5.0,
        seekingSpeed: 280,
        isMaxLevel: true,
        geometricConvergence: true,
        convergenceBurstCount: 4,
        convergenceDamage: 40,
        convergenceRange: 200,
        convergenceScale: 0.65,
        convergenceLifetime: 350,
        rainbowTrail: true,
      },
    };

    this.currentLevel = 1;
    this.maxLevel = 8;
    this.stats = { ...this.levelConfigs[this.currentLevel] };
    this.maxProjectiles = 10;
    this.activeProjectiles = [];
    this.trailPools = [];

    this.ensureSharedShapeTextures();
    this.createProjectiles();
  }

  ensureSharedShapeTextures() {
    // Generate at most 5 reusable procedural textures once per Phaser texture manager
    const size = 28;
    for (const [shapeType, sides] of Object.entries(SHAPE_SIDES)) {
      const textureKey = `shapebinder_${shapeType}`;
      if (this.scene.textures.exists(textureKey)) continue;

      const graphics = this.scene.add.graphics();
      graphics.lineStyle(2, SHAPE_COLORS[shapeType].primary);
      graphics.fillStyle(SHAPE_COLORS[shapeType].energy, 0.5);

      const center = size;
      graphics.beginPath();
      for (let i = 0; i < sides; i++) {
        const angle = (i * 2 * Math.PI) / sides - Math.PI / 2;
        const px = center + (size - 2) * Math.cos(angle);
        const py = center + (size - 2) * Math.sin(angle);
        if (i === 0) graphics.moveTo(px, py);
        else graphics.lineTo(px, py);
      }
      graphics.closePath();
      graphics.fillPath();
      graphics.strokePath();

      graphics.generateTexture(textureKey, size * 2, size * 2);
      graphics.destroy();
    }
  }

  createShapeSprite(shapeType, withPhysics = true) {
    const textureKey = `shapebinder_${shapeType}`;
    const sprite = this.scene.add.sprite(-1000, -1000, textureKey);
    sprite.setVisible(false);
    sprite.setActive(false);
    sprite.setDepth(withPhysics ? 6 : 5);

    if (withPhysics) {
      this.scene.physics.world.enable(sprite);
      if (sprite.body) {
        sprite.body.setCollideWorldBounds(true);
        sprite.body.setBounce(1, 1);
        sprite.body.enable = false;
      }
    }

    return sprite;
  }

  createProjectiles() {
    // Properly destroy old sprites on levelUp (no leaked display objects!)
    this.activeProjectiles.forEach((proj) => {
      if (proj.sprite?.scene) proj.sprite.destroy();
    });
    this.trailPools.forEach((pool) => {
      pool.forEach((sprite) => {
        if (sprite?.scene) sprite.destroy();
      });
    });
    this.activeProjectiles = [];
    this.trailPools = [];

    for (let i = 0; i < this.maxProjectiles; i++) {
      const shapeType = this.stats.shapeTypes[i % this.stats.shapeTypes.length];
      const sprite = this.createShapeSprite(shapeType, true);

      this.activeProjectiles.push({
        sprite,
        shapeType,
        active: false,
        pierceCount: this.stats.pierce,
        trailPositions: [],
        lastTrailTime: 0,
        rotation: 0,
        targetEnemy: null,
        hitEnemies: new Set(),
      });

      const trailPool = [];
      for (let j = 0; j < this.stats.trailLength; j++) {
        trailPool.push(this.createShapeSprite(shapeType, false));
      }
      this.trailPools.push(trailPool);
    }
  }

  update(time, delta) {
    if (!super.update(time, delta)) return;

    const step = delta / 1000;
    const enemies = this.scene.enemies || [];
    const hitRadiusSq = 32 * 32;
    const rangeSq = this.stats.range * this.stats.range;
    const rainbowColor = this.stats.rainbowTrail
      ? RAINBOW_COLORS[Math.floor((time / 80) % RAINBOW_COLORS.length)]
      : null;

    for (let index = 0; index < this.activeProjectiles.length; index++) {
      const proj = this.activeProjectiles[index];
      if (!proj.active || !proj.sprite?.active || !proj.sprite.body) continue;

      proj.rotation += this.stats.rotationSpeed * step;
      proj.sprite.setRotation(proj.rotation);

      if (
        !proj.targetEnemy ||
        proj.targetEnemy.isDead ||
        !proj.targetEnemy.active ||
        !proj.targetEnemy.sprite?.active
      ) {
        proj.targetEnemy = this.findNearestEnemy(proj.sprite.x, proj.sprite.y);
      }

      if (proj.targetEnemy?.sprite) {
        const angle = Math.atan2(proj.targetEnemy.sprite.y - proj.sprite.y, proj.targetEnemy.sprite.x - proj.sprite.x);
        proj.sprite.body.setVelocity(
          Math.cos(angle) * this.stats.seekingSpeed,
          Math.sin(angle) * this.stats.seekingSpeed,
        );
      } else {
        const angle = proj.sprite.rotation;
        proj.sprite.body.setVelocity(Math.cos(angle) * this.stats.speed, Math.sin(angle) * this.stats.speed);
      }

      if (time - proj.lastTrailTime >= this.stats.trailSpacing * 1000) {
        while (proj.trailPositions.length >= this.stats.trailLength) {
          proj.trailPositions.pop();
        }
        proj.trailPositions.unshift({ x: proj.sprite.x, y: proj.sprite.y, rotation: proj.rotation });
        proj.lastTrailTime = time;
      }

      const trailSprites = this.trailPools[index] || [];
      const glowColor =
        rainbowColor ??
        (this.currentLevel === this.maxLevel ? this.maxLevelColors.energy : this.shapeColors[proj.shapeType].energy);

      if (rainbowColor !== null) {
        proj.sprite.setTint(rainbowColor);
      }

      for (let i = 0; i < trailSprites.length; i++) {
        const trailSprite = trailSprites[i];
        if (!trailSprite?.scene) continue;
        if (i < proj.trailPositions.length) {
          const pos = proj.trailPositions[i];
          if (!trailSprite.visible) trailSprite.setActive(true).setVisible(true);
          trailSprite.setPosition(pos.x, pos.y);
          trailSprite.setRotation(pos.rotation);
          trailSprite
            .setAlpha(this.stats.trailAlpha * (1 - i / this.stats.trailLength))
            .setScale(proj.sprite.scale * this.stats.trailScale ** i)
            .setTint(glowColor);
        } else if (trailSprite.visible) {
          trailSprite.setActive(false).setVisible(false);
        }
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

      if (
        proj.active &&
        distanceSquared(proj.sprite.x, proj.sprite.y, this.player.sprite.x, this.player.sprite.y) > rangeSq
      ) {
        this.deactivateProjectile(proj);
      }
    }
  }

  attack(time) {
    this.lastFiredTime = time;
    const currentActiveCount = this.activeProjectiles.filter((p) => p.active).length;
    const maxNewProjectiles = Math.min(this.stats.projectileCount, this.maxProjectiles - currentActiveCount);

    for (let i = 0; i < maxNewProjectiles; i++) {
      const angleOffset = ((i * 360) / this.stats.projectileCount) * (Math.PI / 180);
      this.fireProjectile(angleOffset);
    }
  }

  fireProjectile(angleOffset = 0) {
    const proj = this.activeProjectiles.find((p) => !p.active);
    if (!proj?.sprite?.scene || !this.player?.sprite) return;

    const player = this.player.sprite;
    const startX = player.x + Math.cos(angleOffset) * 45;
    const startY = player.y + Math.sin(angleOffset) * 45;

    proj.active = true;
    proj.hitEnemies.clear();
    proj.sprite.setActive(true).setVisible(true);
    proj.sprite.setPosition(startX, startY);
    proj.sprite.setScale(this.stats.scale);
    if (proj.sprite.body) {
      proj.sprite.body.enable = true;
      proj.sprite.body.setVelocity(Math.cos(angleOffset) * this.stats.speed, Math.sin(angleOffset) * this.stats.speed);
    }

    proj.pierceCount = this.stats.pierce;
    proj.rotation = angleOffset;
    proj.trailPositions = [];
    proj.lastTrailTime = 0;
    proj.targetEnemy = null;

    const glowColor =
      this.currentLevel === this.maxLevel ? this.maxLevelColors.primary : this.shapeColors[proj.shapeType].primary;
    proj.sprite.setTint(glowColor);
  }

  findNearestEnemy(x, y) {
    let nearestEnemy = null;
    let nearestDistSq = Infinity;
    const enemies = this.scene.enemies || [];

    for (let i = 0; i < enemies.length; i++) {
      const enemy = enemies[i];
      if (!enemy || enemy.isDead || !enemy.active || !enemy.sprite?.active) continue;
      const distSq = distanceSquared(x, y, enemy.sprite.x, enemy.sprite.y);
      if (distSq < nearestDistSq) {
        nearestDistSq = distSq;
        nearestEnemy = enemy;
      }
    }

    return nearestEnemy;
  }

  handleHit(enemy, projectile) {
    if (!enemy || enemy.isDead || !enemy.active || !enemy.sprite?.active) return;

    // Cache coordinates BEFORE takeDamage (which may kill & despawn enemy)
    const hitX = enemy.sprite.x;
    const hitY = enemy.sprite.y;
    const textureKey = projectile.sprite.texture.key;

    enemy.takeDamage(this.stats.damage);
    projectile.pierceCount--;

    if (this.currentLevel === this.maxLevel && this.stats.geometricConvergence) {
      const burstCount = this.stats.convergenceBurstCount;
      const angleStep = (Math.PI * 2) / burstCount;
      const range = this.stats.convergenceRange;
      const damageRadiusSq = (range * 0.5) ** 2;

      for (let i = 0; i < burstCount; i++) {
        const angle = angleStep * i;
        const burst = this.scene.add.sprite(hitX, hitY, textureKey);
        burst.setScale(this.stats.convergenceScale);
        burst.setTint(this.maxLevelColors.primary);
        burst.setAlpha(0.7);
        burst.setDepth(8);

        this.scene.tweens.add({
          targets: burst,
          x: hitX + Math.cos(angle) * range,
          y: hitY + Math.sin(angle) * range,
          scale: 0.1,
          alpha: 0,
          duration: this.stats.convergenceLifetime,
          ease: "Power1",
          onComplete: () => {
            if (burst.scene) burst.destroy();
          },
        });
      }

      // Apply AoE convergence damage ONCE per nearby enemy (not burstCount times!)
      const enemies = this.scene.enemies || [];
      for (let i = 0; i < enemies.length; i++) {
        const targetEnemy = enemies[i];
        if (
          !targetEnemy ||
          targetEnemy === enemy ||
          targetEnemy.isDead ||
          !targetEnemy.active ||
          !targetEnemy.sprite?.active
        ) {
          continue;
        }
        if (distanceSquared(hitX, hitY, targetEnemy.sprite.x, targetEnemy.sprite.y) < damageRadiusSq) {
          targetEnemy.takeDamage(this.stats.convergenceDamage);
        }
      }
    }

    if (projectile.pierceCount <= 0) {
      this.deactivateProjectile(projectile);
    }
  }

  deactivateProjectile(projectile) {
    if (!projectile) return;
    projectile.active = false;
    projectile.hitEnemies.clear();
    projectile.trailPositions = [];

    if (projectile.sprite?.scene) {
      projectile.sprite.setActive(false).setVisible(false);
      if (projectile.sprite.body) {
        projectile.sprite.body.setVelocity(0, 0);
        projectile.sprite.body.enable = false;
      }
    }

    const idx = this.activeProjectiles.indexOf(projectile);
    const trailPool = idx >= 0 ? this.trailPools[idx] : null;
    if (trailPool) {
      trailPool.forEach((sprite) => {
        if (sprite?.scene) sprite.setActive(false).setVisible(false);
      });
    }
  }

  levelUp() {
    if (this.currentLevel >= this.maxLevel) return false;
    this.currentLevel++;
    this.stats = { ...this.levelConfigs[this.currentLevel] };
    this.createProjectiles();
    return true;
  }
}
