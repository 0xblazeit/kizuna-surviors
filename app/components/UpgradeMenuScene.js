const WEAPON_ICON_MAP = {
  "Taco Doggie": "weapon-dog-projectile",
  "Shamir's Shard": "weapon-wand-icon",
  "Glizzy Blaster": "weapon-hotdog-projectile",
  "Reverb Reaper": "weapon-axe-projectile",
  WattWhacker: "weapon-hammer-projectile",
  GooBoo: "weapon-magic-milk",
  Shapebinder: "weapon-shapecraft-key",
  Awakened: "weapon-awaken",
  "Shapecraft Survivors Genesis": "weapon-ss-icon",
};

export function createUpgradeMenuScene(Phaser) {
  return class UpgradeMenuScene extends Phaser.Scene {
    constructor() {
      super({ key: "UpgradeMenu" });
    }

    init(data) {
      this.parentScene = data?.parentScene;
      this.selectedWeapons = Array.isArray(data?.selectedWeapons) ? data.selectedWeapons : [];
    }

    create() {
      if (this.selectedWeapons.length === 0) {
        this.scene.stop();
        this.parentScene?.scene?.resume();
        return;
      }

      const { width, height } = this.scale;
      const centerX = width / 2;
      const centerY = height / 2;

      const overlay = this.add.rectangle(centerX, centerY, width, height, 0x000000, 0).setOrigin(0.5);
      this.tweens.add({
        targets: overlay,
        alpha: 0.75,
        duration: 280,
        ease: "Power2",
      });

      const levelUpText = this.add
        .text(centerX, 82, "LEVEL UP! CHOOSE AN UPGRADE", {
          fontFamily: "VT323",
          fontSize: "42px",
          color: "#ffff00",
          stroke: "#000000",
          strokeThickness: 4,
          align: "center",
        })
        .setOrigin(0.5);

      this.add
        .text(centerX, height - 38, "A/D or Arrows to browse • Enter / Space / Click to confirm", {
          fontFamily: "VT323",
          fontSize: "20px",
          color: "#cccccc",
          stroke: "#000000",
          strokeThickness: 2,
        })
        .setOrigin(0.5);

      this.tweens.add({
        targets: levelUpText,
        scaleX: 1.05,
        scaleY: 1.05,
        duration: 700,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });

      const cardWidth = 200;
      const cardHeight = 300;
      const cardSpacing = 22;
      const startX = -((cardWidth + cardSpacing) * this.selectedWeapons.length) / 2 + cardWidth / 2;

      this.selectedCardIndex = 0;
      this.cards = [];
      this.cardIndicators = [];
      this.isSelecting = false;

      const offScreenY = height + cardHeight;

      this.selectedWeapons.forEach((weapon, index) => {
        const x = centerX + startX + (cardWidth + cardSpacing) * index;
        const y = centerY;

        const container = this.add.container(x, offScreenY);

        const glow = this.add.rectangle(0, 0, cardWidth + 10, cardHeight + 10, 0x00ff00, 0.25);
        glow.setVisible(index === 0);

        const card = this.add.rectangle(0, 0, cardWidth, cardHeight, 0x222222);
        card.setStrokeStyle(2, index === 0 ? 0x00ff00 : 0xffffff);
        card.setInteractive({ useHandCursor: true });

        const carrot = this.add
          .text(0, -cardHeight / 2 - 20, "▼", {
            fontSize: "24px",
            color: "#00ff00",
          })
          .setOrigin(0.5);
        carrot.setVisible(index === 0);

        this.cards.push(card);
        this.cardIndicators.push({ glow, carrot, container });

        const iconKey = WEAPON_ICON_MAP[weapon.name] || "weapon-dog-projectile";
        const icon = this.add.image(0, -82, iconKey);
        const scale = 52 / Math.max(icon.width || 52, icon.height || 52);
        icon.setScale(scale);

        const nameText = this.add
          .text(0, -10, weapon.name, {
            fontFamily: "VT323",
            fontSize: "24px",
            color: "#ffffff",
            align: "center",
            wordWrap: { width: cardWidth - 20 },
          })
          .setOrigin(0.5);

        container.add([glow, card, carrot, icon, nameText]);

        const maxLevel = weapon.maxLevel || 8;
        const starsPerRow = 4;
        const starSpacing = 20;
        const rowSpacing = 20;
        const startStarX = -((starsPerRow - 1) * starSpacing) / 2;
        const startStarY = 28;

        for (let row = 0; row < 2; row++) {
          for (let col = 0; col < starsPerRow; col++) {
            const starIndex = row * starsPerRow + col;
            const starSymbol = starIndex < weapon.currentLevel ? "★" : "☆";
            const starColor = starIndex < weapon.currentLevel ? "#ffff00" : "#666666";

            const star = this.add
              .text(startStarX + col * starSpacing, startStarY + row * rowSpacing, starSymbol, {
                fontFamily: "VT323",
                fontSize: "22px",
                color: starColor,
              })
              .setOrigin(0.5);

            container.add(star);
          }
        }

        const levelText = this.add
          .text(
            0,
            startStarY + rowSpacing * 2 + 8,
            `Lv ${weapon.currentLevel} → ${Math.min(maxLevel, weapon.currentLevel + 1)}`,
            {
              fontFamily: "VT323",
              fontSize: "18px",
              color: "#88ff88",
            },
          )
          .setOrigin(0.5);
        container.add(levelText);

        const stats = weapon.stats || {};
        const statsLines = [];
        if (stats.damage) statsLines.push(`DMG: ${stats.damage}`);
        if (stats.pierce) statsLines.push(`Pierce: ${stats.pierce}`);
        if (stats.cooldown) statsLines.push(`Rate: ${(1000 / stats.cooldown).toFixed(1)}/s`);

        const statsTextObj = this.add
          .text(0, startStarY + rowSpacing * 2 + 52, statsLines.join("\n"), {
            fontFamily: "VT323",
            fontSize: "17px",
            color: "#bbbbbb",
            align: "center",
            lineSpacing: 4,
          })
          .setOrigin(0.5);
        container.add(statsTextObj);

        card.on("pointerover", () => {
          if (!this.isSelecting) {
            this.setSelection(index);
          }
        });

        card.on("pointerdown", () => {
          this.selectCard(index);
        });

        this.tweens.add({
          targets: container,
          y: { from: offScreenY, to: y },
          duration: 240,
          delay: index * 40,
          ease: "Back.out",
        });
      });

      this.input.keyboard?.on("keydown", (event) => {
        if (this.isSelecting) return;
        switch (event.code) {
          case "ArrowLeft":
          case "KeyA":
            this.moveSelection(-1);
            break;
          case "ArrowRight":
          case "KeyD":
            this.moveSelection(1);
            break;
          case "Enter":
          case "Space":
            this.selectCard(this.selectedCardIndex);
            break;
          case "Digit1":
            if (this.cards[0]) this.selectCard(0);
            break;
          case "Digit2":
            if (this.cards[1]) this.selectCard(1);
            break;
          case "Digit3":
            if (this.cards[2]) this.selectCard(2);
            break;
        }
      });
    }

    setSelection(index) {
      if (index < 0 || index >= this.cards.length) return;
      this.cardIndicators[this.selectedCardIndex].glow.setVisible(false);
      this.cardIndicators[this.selectedCardIndex].carrot.setVisible(false);
      this.cards[this.selectedCardIndex].setStrokeStyle(2, 0xffffff);

      this.selectedCardIndex = index;

      this.cardIndicators[this.selectedCardIndex].glow.setVisible(true);
      this.cardIndicators[this.selectedCardIndex].carrot.setVisible(true);
      this.cards[this.selectedCardIndex].setStrokeStyle(3, 0x00ff00);
    }

    moveSelection(direction) {
      if (this.isSelecting || this.cards.length === 0) return;
      const nextIndex = (this.selectedCardIndex + direction + this.cards.length) % this.cards.length;
      this.setSelection(nextIndex);
    }

    selectCard(index) {
      if (this.isSelecting || !this.selectedWeapons[index]) return;
      this.isSelecting = true;

      this.setSelection(index);
      const card = this.cards[index];
      const weapon = this.selectedWeapons[index];

      this.tweens.add({
        targets: card,
        scaleX: 1.08,
        scaleY: 1.08,
        duration: 120,
        yoyo: true,
        ease: "Back.easeOut",
        onComplete: () => {
          weapon.levelUp();
          this.parentScene?.updateStatsDisplay?.();
          this.scene.stop();
          this.parentScene?.scene?.resume();
          this.isSelecting = false;
        },
      });
    }
  };
}

export default createUpgradeMenuScene;
