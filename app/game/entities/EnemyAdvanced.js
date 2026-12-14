import EnemyBasic from "./EnemyBasic";

class EnemyAdvanced extends EnemyBasic {
  constructor(scene, x, y, texture, config = {}) {
    const advancedConfig = {
      maxHealth: 200,
      moveSpeed: 1.9 + Math.random() * 0.3,
      defense: 2,
      attackSpeed: 1.2,
      attackDamage: 12,
      scale: 0.45,
      trailTint: 0xffff00,
      attackRange: 80,
      ...config,
    };

    super(scene, x, y, texture, advancedConfig);

    this.type = "advanced";
    this.separationRadius = 75;
    this.baseSeparationForce = 0.6;
    this.maxSeparationForce = 2.2;
  }

  getRewardConfig() {
    return {
      coinChance: 0.35,
      coinValue: 50,
      xpChance: 0.6,
      xpValue: 100,
      xpScale: 0.14,
    };
  }
}

export default EnemyAdvanced;
