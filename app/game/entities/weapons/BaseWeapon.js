export class BaseWeapon {
  constructor(scene, player) {
    this.scene = scene;
    this.player = player;
    this.stats = {
      damage: 10,
      pierce: 1,
      count: 1,
      cooldown: 1000,
      range: 200,
      speed: 200,
    };
    this.lastFiredTime = 0;
    this.projectiles = this.scene.add.group();
    this.isDestroyed = false;
  }

  update(time, delta) {
    if (this.isDestroyed) {
      return false;
    }

    if (!this.player || this.player.isDead) {
      this.destroy();
      return false;
    }

    if (time - this.lastFiredTime >= this.stats.cooldown) {
      this.attack(time);
    }

    if (this.projectiles?.scene) {
      this.projectiles.getChildren().forEach((projectile) => {
        this.updateProjectile(projectile, delta);
      });
    }

    return true;
  }

  attack(time) {
    this.lastFiredTime = time;
  }

  updateProjectile(_projectile, _delta) {}

  stop() {
    this.destroy();
  }

  destroy() {
    if (this.isDestroyed) return;
    this.isDestroyed = true;

    if (this.projectiles?.scene) {
      this.projectiles.clear(true, true);
    }

    if (Array.isArray(this.activeProjectiles)) {
      this.activeProjectiles.forEach((proj) => {
        if (proj?.sprite) {
          if (proj.sprite.shockwave?.scene) proj.sprite.shockwave.destroy();
          if (proj.sprite.groundEffect?.scene) proj.sprite.groundEffect.destroy();
          if (proj.sprite.electricEffect?.scene) proj.sprite.electricEffect.destroy();
          if (proj.sprite.lightningEffect?.scene) proj.sprite.lightningEffect.destroy();
          if (proj.sprite.particles?.scene) proj.sprite.particles.destroy();
          if (proj.sprite.glow?.scene) proj.sprite.glow.destroy();
          if (proj.sprite.scene) proj.sprite.destroy();
        }
        if (proj?.particles?.scene) proj.particles.destroy();
        if (proj?.energyField?.scene) proj.energyField.destroy();
      });
      this.activeProjectiles = [];
    }

    if (this.projectilePool?.objects) {
      this.projectilePool.objects.forEach((proj) => {
        if (proj?.trailSprites) {
          proj.trailSprites.forEach((s) => {
            if (s?.scene) s.destroy();
          });
        }
        if (proj?.trailEffects) {
          proj.trailEffects.forEach((e) => {
            if (e?.sprite?.scene) e.sprite.destroy();
          });
        }
        if (proj?.sprite?.glow?.scene) proj.sprite.glow.destroy();
        if (proj?.sprite?.scene) proj.sprite.destroy();
      });
      this.projectilePool.objects = [];
    }

    if (Array.isArray(this.trailPools)) {
      this.trailPools.forEach((pool) => {
        pool?.forEach((sprite) => {
          if (sprite?.scene) sprite.destroy();
        });
      });
      this.trailPools = [];
    }

    if (this.effectPools) {
      Object.values(this.effectPools).forEach((pool) => {
        pool?.objects?.forEach((obj) => {
          if (obj?.sprite?.scene) obj.sprite.destroy();
        });
        if (pool) pool.objects = [];
      });
    }

    if (Array.isArray(this.activePuddles)) {
      this.activePuddles.forEach((puddle) => {
        puddle?.timer?.remove?.(false);
        puddle?.sprite?.auraLayers?.forEach((aura) => {
          if (aura?.scene) aura.destroy();
        });
        if (puddle?.sprite?.scene) puddle.sprite.destroy();
      });
      this.activePuddles = [];
    }
  }

  levelUp() {
    return false;
  }
}

export default BaseWeapon;
