import { distanceSquared } from "@/lib/game-logic";

const BLEND_MODE_ADD = 1;

class XPGem {
  static MAX_GEMS = 50;

  static calculateXPValue(scene, baseXP = 50) {
    const gameTime = scene?.gameState?.gameTimer || 0;
    const timeMultiplier = 1 + gameTime / 600;
    const cappedMultiplier = Math.min(3, timeMultiplier);
    return Math.floor(baseXP * cappedMultiplier);
  }

  static spawn(scene, x, y, baseXPValue = 50, scale = 0.15) {
    if (!scene) return null;
    if (!scene.gemCount) scene.gemCount = 0;
    if (scene.gemCount >= XPGem.MAX_GEMS) return null;
    return new XPGem(scene, x, y, baseXPValue, scale);
  }

  constructor(scene, x, y, baseXPValue = 50, scale = 0.15) {
    this.scene = scene;
    this.isCollected = false;

    scene.gemCount = (scene.gemCount || 0) + 1;
    this.xpValue = XPGem.calculateXPValue(scene, baseXPValue);

    this.sprite = scene.add.image(x, y, "powerup-xp-gem");
    this.sprite.setScale(scale);
    this.sprite.setDepth(5);

    this.glow = scene.add.image(x, y, "powerup-xp-gem");
    this.glow.setScale(scale * 1.2);
    this.glow.setAlpha(0.3);
    this.glow.setBlendMode(BLEND_MODE_ADD);
    this.glow.setDepth(4);

    // Create tweens AFTER both sprite and glow exist
    this.floatTween = scene.tweens.add({
      targets: [this.sprite, this.glow],
      y: y - 12,
      duration: 1800,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });

    this.glowTween = scene.tweens.add({
      targets: this.glow,
      alpha: 0.1,
      scale: scale * 1.4,
      duration: 1000,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });

    const valueRatio = this.xpValue / Math.max(1, baseXPValue);
    if (valueRatio >= 2.5) {
      this.sprite.setTint(0xffd700);
      this.glow.setTint(0xffd700);
    } else if (valueRatio >= 1.8) {
      this.sprite.setTint(0xff00ff);
      this.glow.setTint(0xff00ff);
    } else if (valueRatio >= 1.3) {
      this.sprite.setTint(0x00ffff);
      this.glow.setTint(0x00ffff);
    }
  }

  update(player) {
    if (this.isCollected || !this.sprite || !player?.sprite || player.isDead) return;

    const ACTIVATION_DISTANCE = 95;
    const COLLECTION_DISTANCE = 25;

    const distSq = distanceSquared(this.sprite.x, this.sprite.y, player.x, player.y);
    if (distSq > ACTIVATION_DISTANCE * ACTIVATION_DISTANCE) return;

    const distance = Math.sqrt(distSq);

    if (distance <= ACTIVATION_DISTANCE && distance > 0) {
      if (this.floatTween) {
        this.floatTween.stop();
        this.floatTween = null;
      }

      const angleToPlayer = Math.atan2(player.y - this.sprite.y, player.x - this.sprite.x);
      const speedMultiplier = (1 - distance / ACTIVATION_DISTANCE) ** 1.2;
      const currentSpeed = 1.2 + speedMultiplier * 3.2;

      const newX = this.sprite.x + Math.cos(angleToPlayer) * currentSpeed;
      const newY = this.sprite.y + Math.sin(angleToPlayer) * currentSpeed;

      this.sprite.setPosition(newX, newY);
      this.glow?.setPosition(newX, newY);
    }

    if (distance <= COLLECTION_DISTANCE) {
      this.collect(player);
    }
  }

  collect(player) {
    if (this.isCollected) return;
    this.isCollected = true;

    if (this.scene) {
      this.scene.gemCount = Math.max(0, (this.scene.gemCount || 1) - 1);
    }

    if (this.floatTween) {
      this.floatTween.stop();
      this.floatTween = null;
    }
    if (this.glowTween) {
      this.glowTween.stop();
      this.glowTween = null;
    }

    const xpValue = this.xpValue;
    const gemX = this.sprite.x;
    const gemY = this.sprite.y;

    player.gainXP(xpValue);

    const targets = [this.sprite, this.glow].filter(Boolean);
    this.scene?.tweens?.add({
      targets,
      scale: 0,
      alpha: 0,
      angle: 360,
      y: gemY - 20,
      duration: 240,
      ease: "Back.easeIn",
      onComplete: () => this.destroySprites(),
    });

    if (this.scene?.sys?.isActive()) {
      const floatingText = this.scene.add
        .text(gemX, gemY, `+${xpValue} XP`, {
          fontFamily: "VT323",
          fontSize: "20px",
          color: "#4CAF50",
        })
        .setOrigin(0.5)
        .setDepth(150);

      this.scene.tweens.add({
        targets: floatingText,
        y: gemY - 36,
        alpha: 0,
        duration: 700,
        ease: "Power2",
        onComplete: () => {
          if (floatingText.scene) floatingText.destroy();
        },
      });
    }
  }

  destroySprites() {
    if (this.sprite) {
      if (this.sprite.scene) this.sprite.destroy();
      this.sprite = null;
    }
    if (this.glow) {
      if (this.glow.scene) this.glow.destroy();
      this.glow = null;
    }
  }

  destroy() {
    if (!this.isCollected && this.scene) {
      this.scene.gemCount = Math.max(0, (this.scene.gemCount || 1) - 1);
    }
    this.isCollected = true;
    if (this.floatTween) {
      this.floatTween.stop();
      this.floatTween = null;
    }
    if (this.glowTween) {
      this.glowTween.stop();
      this.glowTween = null;
    }
    this.destroySprites();
  }
}

export default XPGem;
