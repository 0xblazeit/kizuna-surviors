import { computeLevelUpStatGains, computeNextLevelXP } from "@/lib/game-logic";
import { maskWalletAddress } from "@/lib/validation";
import BasePlayer from "./BasePlayer";

const BLEND_MODE_ADD = 1;

class MainPlayer extends BasePlayer {
  constructor(scene, x, y, texture, config = {}) {
    const mainPlayerConfig = {
      maxHealth: 100,
      moveSpeed: 2.8,
      defense: 0,
      attackSpeed: 1,
      attackDamage: 10,
      scale: 1,
      trailTint: 0xff8c42,
      ...config,
    };

    super(scene, x, y, texture, mainPlayerConfig);

    this.sprite.setDepth(10);

    this.isStaggered = false;
    this.hitFlashDuration = 120;
    this.isDead = false;
    this.movementEnabled = true;

    const spriteHeight = this.sprite.height * mainPlayerConfig.scale;
    const healthBarWidth = spriteHeight * 0.8;
    const healthBarHeight = Math.max(5, spriteHeight * 0.1);
    const healthBarSpacing = spriteHeight * 0.4;

    this.healthBar = {
      width: healthBarWidth,
      height: healthBarHeight,
      spacing: healthBarSpacing,
      container: scene.add.container(x, y + healthBarSpacing),
      background: scene.add.rectangle(0, 0, healthBarWidth, healthBarHeight, 0x000000),
      bar: scene.add.rectangle(0, 0, healthBarWidth, healthBarHeight, 0x00ff00),
    };

    const label = scene.userInfo?.username || maskWalletAddress(scene.userInfo?.userAddress) || "";
    this.usernameText = scene.add
      .text(0, healthBarHeight + 5, label, {
        fontFamily: "VT323",
        fontSize: "14px",
        color: "#ffffff",
      })
      .setOrigin(0.5, 0);

    this.healthBar.container.add([this.healthBar.background, this.healthBar.bar, this.usernameText]);
    this.healthBar.container.setDepth(11);
    this.healthBar.background.setStrokeStyle(1, 0x000000);

    this.experience = {
      current: 0,
      toNextLevel: 100,
      level: 1,
    };

    this.inventory = {
      gold: 0,
      items: [],
    };
  }

  playHitEffects() {
    if (this.isStaggered || this.isDead || !this.sprite || !this.sprite.active) return;

    this.isStaggered = true;
    this.sprite.setTint(0xff6666);

    const angle = Math.random() * Math.PI * 2;
    const knockX = Math.cos(angle) * 6;
    const knockY = Math.sin(angle) * 6;

    this.scene.tweens.add({
      targets: this.sprite,
      scaleX: this.sprite.scaleX * 0.9,
      scaleY: this.sprite.scaleY * 0.9,
      duration: 60,
      yoyo: true,
      ease: "Quad.easeOut",
    });

    const bounds = this.scene?.physics?.world?.bounds;
    const targetX = this.sprite.x + knockX;
    const targetY = this.sprite.y + knockY;
    if (bounds) {
      this.sprite.x = Math.min(Math.max(targetX, 20), bounds.width - 20);
      this.sprite.y = Math.min(Math.max(targetY, 20), bounds.height - 20);
    }

    this.scene.time.delayedCall(this.hitFlashDuration, () => {
      if (this.sprite?.active && !this.isDead) {
        this.sprite.clearTint();
      }
      this.isStaggered = false;
    });
  }

  handleMovement(input) {
    if (this.isDead || !this.movementEnabled) return;
    super.handleMovement(input);

    if (this.healthBar?.container && this.sprite) {
      this.healthBar.container.setPosition(this.sprite.x, this.sprite.y + this.healthBar.spacing);
    }
  }

  update() {
    if (this.isDead || !this.sprite || !this.sprite.active) return;
    super.update();
  }

  takeDamage(amount) {
    if (this.isDead || !this.sprite || !this.sprite.active) return 0;

    const rawDamage = Math.max(1, Number(amount) || 1);
    const damageAfterDefense = super.takeDamage(rawDamage);
    const blockedDamage = Math.max(0, Math.round(rawDamage) - damageAfterDefense);

    if (damageAfterDefense > 0 && this.scene) {
      const damageText = this.scene.add
        .text(this.sprite.x, this.sprite.y - 20, `-${damageAfterDefense}`, {
          fontSize: "20px",
          fontFamily: "VT323",
          fill: "#ff4444",
          stroke: "#000000",
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(120);

      this.scene.tweens.add({
        targets: damageText,
        y: damageText.y - 30,
        alpha: 0,
        duration: 800,
        ease: "Cubic.easeOut",
        onComplete: () => {
          if (damageText.scene) damageText.destroy();
        },
      });

      if (blockedDamage > 0) {
        const blockedText = this.scene.add
          .text(this.sprite.x + 22, this.sprite.y - 20, `(${blockedDamage} blocked)`, {
            fontSize: "16px",
            fontFamily: "VT323",
            fill: "#44ff88",
            stroke: "#000000",
            strokeThickness: 3,
          })
          .setOrigin(0, 0.5)
          .setDepth(120);

        this.scene.tweens.add({
          targets: blockedText,
          y: blockedText.y - 26,
          alpha: 0,
          duration: 800,
          ease: "Cubic.easeOut",
          onComplete: () => {
            if (blockedText.scene) blockedText.destroy();
          },
        });
      }
    }

    this.updateHealthBar();
    this.scene?.updateStatsDisplay?.();

    if (this.stats.currentHealth <= 0 && !this.isDead) {
      // Mark dead BEFORE calling onDeath to guarantee single execution
      this.isDead = true;
      this.movementEnabled = false;
      this.onDeath();
    } else {
      this.playHitEffects();
    }

    return damageAfterDefense;
  }

  heal(amount) {
    if (this.isDead) return;
    super.heal(amount);
    this.updateHealthBar();
    this.scene?.updateStatsDisplay?.();
  }

  onDeath() {
    if (this.scene?.weapons) {
      this.scene.weapons.forEach((weapon) => {
        if (weapon && typeof weapon.destroy === "function") {
          weapon.destroy();
        }
      });
    }

    if (this.healthBar?.container) {
      this.healthBar.container.destroy();
      this.healthBar = null;
    }

    if (this.sprite) {
      this.sprite.setTint(0x666666);
      this.sprite.setActive(false);
      if (this.sprite.body) {
        this.sprite.body.setVelocity(0, 0);
        this.sprite.body.enable = false;
      }
    }

    this.scene?.events?.emit("playerDeath", {
      level: this.experience.level,
      gold: this.inventory.gold,
    });
  }

  gainXP(amount) {
    if (this.isDead) return;
    const safeAmount = Math.max(0, Number(amount) || 0);
    if (safeAmount === 0) return;

    this.experience.current += safeAmount;

    let leveledUp = false;
    while (this.experience.current >= this.experience.toNextLevel) {
      this.levelUp();
      leveledUp = true;
    }

    this.scene?.events?.emit("playerXPGained", {
      current: this.experience.current,
      toNext: this.experience.toNextLevel,
      level: this.experience.level,
    });

    if (leveledUp) {
      this.showLevelUpEffect(() => {
        if (!this.isDead && this.scene?.sys?.isActive()) {
          this.scene.events.emit("showWeaponUpgradeMenu");
        }
      });
    }
  }

  levelUp() {
    this.experience.current -= this.experience.toNextLevel;
    this.experience.level += 1;
    this.experience.toNextLevel = computeNextLevelXP(this.experience.level);

    const { healthIncrease, damageIncrease, defenseIncrease, speedIncrease } = computeLevelUpStatGains(
      this.experience.level,
    );

    this.stats.maxHealth += healthIncrease;
    this.stats.currentHealth = this.stats.maxHealth;
    this.stats.damage += damageIncrease;
    this.stats.attackDamage = this.stats.damage;
    this.stats.defense += defenseIncrease;
    this.stats.moveSpeed += speedIncrease;

    this.updateHealthBar();
    this.scene?.updateStatsDisplay?.();
  }

  showLevelUpEffect(onComplete) {
    if (!this.scene || !this.sprite?.active) {
      onComplete?.();
      return;
    }

    const levelText = this.scene.add
      .text(this.sprite.x, this.sprite.y - 40, `LEVEL UP! ${this.experience.level}`, {
        fontSize: "32px",
        fontFamily: "VT323",
        fill: "#ffd700",
        stroke: "#000000",
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(150);

    levelText.setBlendMode(BLEND_MODE_ADD);

    const ring = this.scene.add.circle(this.sprite.x, this.sprite.y, 20, 0x00ffff, 0.25).setDepth(149);
    ring.setStrokeStyle(3, 0x00ffff, 0.9);

    this.scene.tweens.add({
      targets: ring,
      scale: 4.5,
      alpha: 0,
      duration: 450,
      ease: "Power2",
      onComplete: () => {
        if (ring.scene) ring.destroy();
      },
    });

    this.scene.tweens.add({
      targets: levelText,
      y: levelText.y - 30,
      alpha: 0,
      duration: 500,
      ease: "Power2",
      onComplete: () => {
        if (levelText.scene) levelText.destroy();
        onComplete?.();
      },
    });
  }

  collectGold(amount) {
    this.inventory.gold += Math.max(0, Number(amount) || 0);
    this.scene?.events?.emit("goldCollected", this.inventory.gold);
  }

  getStats() {
    return {
      ...this.stats,
      experience: this.experience,
      gold: this.inventory.gold,
    };
  }
}

export default MainPlayer;
