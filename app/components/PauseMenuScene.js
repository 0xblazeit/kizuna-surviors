export function createPauseMenuScene(Phaser) {
  return class PauseMenuScene extends Phaser.Scene {
    constructor() {
      super({ key: "PauseMenuScene" });
    }

    preload() {
      if (!this.textures.exists("ss-logo")) {
        this.load.svg("ss-logo", "/ss-logo.svg", { scale: 1.5 });
      }
    }

    create() {
      const { width, height } = this.scale;
      const centerX = width / 2;
      const centerY = height / 2;

      const overlay = this.add.rectangle(0, 0, width, height, 0x000000, 0.72).setOrigin(0);

      const textConfig = {
        fontFamily: "VT323",
        fontSize: "32px",
        color: "#ffffff",
        stroke: "#000000",
        strokeThickness: 4,
      };

      const pausedText = this.add
        .text(centerX, centerY - 70, "PAUSED", { ...textConfig, fontSize: "52px", color: "#f39c12" })
        .setOrigin(0.5);

      this.add
        .text(centerX, centerY - 20, "Reminder to blink", {
          ...textConfig,
          fontSize: "24px",
          color: "#a0a0a0",
        })
        .setOrigin(0.5);

      const resumeButton = this.add
        .text(centerX, centerY + 35, "[ Resume (P / ESC) ]", {
          ...textConfig,
          fontSize: "30px",
          color: "#44ff88",
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });

      const quitButton = this.add
        .text(centerX, centerY + 80, "[ Quit to Menu (Q) ]", {
          ...textConfig,
          fontSize: "26px",
          color: "#ff6666",
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });

      if (this.textures.exists("ss-logo")) {
        const logo = this.add
          .image(centerX, centerY + 150, "ss-logo")
          .setScale(0.14)
          .setOrigin(0.5);
        this.tweens.add({
          targets: logo,
          y: "+=5",
          duration: 1400,
          yoyo: true,
          repeat: -1,
          ease: "Sine.easeInOut",
        });
      }

      this.tweens.add({
        targets: pausedText,
        scale: 1.06,
        duration: 1000,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });

      const resumeGame = () => {
        const gameScene = this.scene.get("GameScene");
        if (gameScene?.gameState) {
          if (gameScene.gameState.pauseStartTime) {
            const pauseDuration = Date.now() - gameScene.gameState.pauseStartTime;
            gameScene.gameState.totalPauseTime = (gameScene.gameState.totalPauseTime || 0) + pauseDuration;
            gameScene.gameState.pauseStartTime = null;
          }
          gameScene.gameState.isPaused = false;
        }
        this.scene.resume("GameScene");
        this.scene.stop();
      };

      const quitToMenu = () => {
        this.scene.stop("GameScene");
        this.scene.stop();
        this.scene.start("MenuScene");
      };

      resumeButton.on("pointerdown", resumeGame);
      quitButton.on("pointerdown", quitToMenu);
      overlay.setInteractive();

      this.input.keyboard?.once("keydown-P", resumeGame);
      this.input.keyboard?.once("keydown-ESC", resumeGame);
      this.input.keyboard?.once("keydown-Q", quitToMenu);
    }
  };
}

export default createPauseMenuScene;
