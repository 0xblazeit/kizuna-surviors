import { COIN_VALUE_TIERS, consolidateCoinValues, distanceSquared } from "@/lib/game-logic";

class Coin {
  static pool = [];
  static totalCoins = 0;
  static MAX_COINS = 60;
  static ACTIVATION_DISTANCE = 150;
  static COLLECTION_DISTANCE = 25;
  static MAGNETIC_DISTANCE = 85;
  static MAGNETIC_SPEED_MIN = 2.5;
  static MAGNETIC_SPEED_MAX = 6.5;
  static VALUE_TIERS = COIN_VALUE_TIERS;

  constructor(scene, x, y, value = 10) {
    this.scene = scene;
    this.isActive = false;
    this.isCollected = true;
    this.value = value;

    this.sprite = scene.add.sprite(x, y, "coin");
    this.sprite.setScale(0.15);
    this.sprite.setDepth(4);
    this.sprite.setVisible(false);
    this.sprite.setActive(false);
  }

  static initializePool(scene) {
    Coin.cleanupPool();
    for (let i = 0; i < Coin.MAX_COINS; i++) {
      const coin = new Coin(scene, -1000, -1000);
      Coin.pool.push(coin);
    }
  }

  static cleanupPool() {
    for (let i = 0; i < Coin.pool.length; i++) {
      const coin = Coin.pool[i];
      if (coin?.sprite?.scene) {
        coin.sprite.destroy();
      }
    }
    Coin.pool = [];
    Coin.totalCoins = 0;
  }

  static spawnConsolidated(scene, x, y, totalValue) {
    const coins = [];
    const values = consolidateCoinValues(totalValue, 5);

    for (let i = 0; i < values.length; i++) {
      const radius = 20;
      const angle = Math.random() * Math.PI * 2;
      const spawnX = x + Math.cos(angle) * radius * Math.random();
      const spawnY = y + Math.sin(angle) * radius * Math.random();

      const coin = Coin.spawn(scene, spawnX, spawnY, values[i]);
      if (coin) {
        coins.push(coin);
      } else {
        break;
      }
    }

    return coins;
  }

  static spawn(scene, x, y, value = 10) {
    const coin = Coin.pool.find((c) => !c.isActive && c.sprite && c.sprite.scene === scene);
    if (!coin) return null;

    coin.reset(x, y, value);
    Coin.totalCoins += 1;
    return coin;
  }

  reset(x, y, value) {
    this.isCollected = false;
    this.isActive = true;
    this.value = value;

    if (this.sprite) {
      this.scene?.tweens?.killTweensOf(this.sprite);
      this.sprite.setPosition(x, y);
      this.sprite.setScale(0.15);
      this.sprite.setActive(true);
      this.sprite.setVisible(true);
      this.sprite.setAlpha(0);

      this.scene?.tweens?.add({
        targets: this.sprite,
        alpha: 1,
        duration: 180,
      });
    }
  }

  deactivate() {
    if (this.isActive) {
      Coin.totalCoins = Math.max(0, Coin.totalCoins - 1);
    }
    this.isActive = false;
    this.isCollected = true;
    if (this.sprite?.scene) {
      this.sprite.setActive(false);
      this.sprite.setVisible(false);
      this.sprite.setPosition(-1000, -1000);
    }
  }

  update(player) {
    if (!this.isActive || this.isCollected || !this.sprite || !player?.sprite || player.isDead) return;

    const distSq = distanceSquared(this.sprite.x, this.sprite.y, player.sprite.x, player.sprite.y);
    if (distSq > Coin.ACTIVATION_DISTANCE * Coin.ACTIVATION_DISTANCE) return;

    const distance = Math.sqrt(distSq);

    if (distance <= Coin.MAGNETIC_DISTANCE && distance > 0) {
      const dx = (player.sprite.x - this.sprite.x) / distance;
      const dy = (player.sprite.y - this.sprite.y) / distance;
      const distanceRatio = 1 - distance / Coin.MAGNETIC_DISTANCE;
      const speed = Coin.MAGNETIC_SPEED_MIN + (Coin.MAGNETIC_SPEED_MAX - Coin.MAGNETIC_SPEED_MIN) * distanceRatio;

      this.sprite.x += dx * speed;
      this.sprite.y += dy * speed;
    }

    if (distance <= Coin.COLLECTION_DISTANCE) {
      this.collect(player);
    }
  }

  collect(player) {
    if (this.isCollected || !this.isActive) return;

    // Immediately mark collected to prevent multi-frame gold duplication
    this.isCollected = true;
    const awardedValue = this.value;

    if (this.scene?.gameState) {
      this.scene.gameState.gold += awardedValue;
      this.scene.goldText?.setText(`Gold: ${this.scene.gameState.gold}`);
    }
    player.collectGold?.(awardedValue);

    const textX = this.sprite.x;
    const textY = this.sprite.y;

    this.scene?.tweens?.add({
      targets: this.sprite,
      x: player.sprite.x,
      y: player.sprite.y,
      alpha: 0,
      scale: 0.08,
      duration: 180,
      onComplete: () => {
        if (this.scene?.sys?.isActive()) {
          const floatingText = this.scene.add
            .text(textX, textY, `+${awardedValue}`, {
              fontFamily: "VT323",
              fontSize: "20px",
              color: "#FFD700",
            })
            .setOrigin(0.5)
            .setDepth(150);

          this.scene.tweens.add({
            targets: floatingText,
            y: floatingText.y - 36,
            alpha: 0,
            duration: 450,
            ease: "Power2",
            onComplete: () => {
              if (floatingText.scene) floatingText.destroy();
            },
          });
        }

        this.deactivate();
      },
    });
  }
}

export default Coin;
