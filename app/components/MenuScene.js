export function createMenuScene(Phaser) {
  return class MenuScene extends Phaser.Scene {
    constructor() {
      super({ key: "MenuScene" });
    }

    preload() {
      if (!this.textures.exists("menu-background")) {
        this.load.image("menu-background", "/assets/game/menu/menu-background.png");
      }
    }

    create() {
      const { width, height } = this.scale;

      const background = this.add.image(width / 2, height / 2, "menu-background");
      const scale = Math.min(width / background.width, height / background.height);
      background.setScale(scale);

      const startText = this.add
        .text(width / 2, height * 0.76, "Click or Press Movement Keys to Start", {
          fontFamily: "VT323",
          fontSize: "32px",
          color: "#ffffff",
          stroke: "#000000",
          strokeThickness: 4,
        })
        .setOrigin(0.5);

      this.tweens.add({
        targets: startText,
        alpha: 0.2,
        duration: 1100,
        ease: "Sine.easeInOut",
        yoyo: true,
        repeat: -1,
        hold: 300,
      });

      let started = false;
      const startGame = () => {
        if (started) return;
        started = true;
        this.scene.start("GameScene");
      };

      this.input.once("pointerdown", startGame);

      const triggerKeys = ["W", "A", "S", "D", "UP", "LEFT", "DOWN", "RIGHT", "ENTER", "SPACE"];
      triggerKeys.forEach((key) => {
        this.input.keyboard?.once(`keydown-${key}`, startGame);
      });
    }
  };
}

export default createMenuScene;
