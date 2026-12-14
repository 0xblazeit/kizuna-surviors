"use client";

import { usePrivy } from "@privy-io/react-auth";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import {
  computeWaveEnemyCount,
  computeWaveScaling,
  computeWaveSpawnIntervalMs,
  distanceSquared,
  formatRunClock,
  pickEnemyTypeForWave,
} from "@/lib/game-logic";
import { maskWalletAddress } from "@/lib/validation";
import Coin from "../game/entities/Coin";
import MainPlayer from "../game/entities/MainPlayer";
import { AwakenWeapon } from "../game/entities/weapons/AwakenWeapon";
import FlyingAxeWeapon from "../game/entities/weapons/FlyingAxeWeapon";
import { GlizzyBlasterWeapon } from "../game/entities/weapons/GlizzyBlasterWeapon";
import { MagicWandWeapon } from "../game/entities/weapons/MagicWandWeapon";
import { MilkWeapon } from "../game/entities/weapons/MilkWeapon";
import PixelatorWeapon from "../game/entities/weapons/PixelatorWeapon";
import { RotatingDogWeapon } from "../game/entities/weapons/RotatingDogWeapon";
import ShapecraftKeyWeapon from "../game/entities/weapons/ShapecraftKeyWeapon";
import SonicBoomHammer from "../game/entities/weapons/SonicBoomHammer";
import XPGem from "../game/entities/XPGem";
import EnemyPool from "../game/pools/EnemyPool";
import { createMenuScene } from "./MenuScene";
import { createPauseMenuScene } from "./PauseMenuScene";
import { createUpgradeMenuScene } from "./UpgradeMenuScene";

async function verifyAccess(getAccessToken) {
  const token = await getAccessToken();
  if (!token) return null;

  const response = await fetch("/api/verify-access", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (!response.ok) {
    throw new Error("Failed to verify access");
  }
  return response.json();
}

function createGameScene(Phaser, getUserInfo) {
  return class GameScene extends Phaser.Scene {
    constructor() {
      super({ key: "GameScene" });
    }

    init() {
      this.userInfo = getUserInfo();
      this.abortController = new AbortController();
      this.isCleanedUp = false;
      this.lastTimerDisplay = "";

      this.gameState = {
        userAddress: this.userInfo?.userAddress || "",
        username: this.userInfo?.username || "",
        gameStarted: false,
        gameTimer: 0,
        level: 1,
        xp: 0,
        xpToNextLevel: 100,
        gold: 0,
        kills: 0,
        selectedWeaponIndex: 0,
        isGameOver: false,
        isPaused: false,
        isLevelCleared: false,
        maxEnemies: 50,
        minEnemies: 14,
        forceSpawnThreshold: 8,
        waveNumber: 1,
        enemiesRemainingInWave: computeWaveEnemyCount(1),
        waveScaling: computeWaveScaling(1),
        spawnRate: computeWaveSpawnIntervalMs(1),
        gameStartTime: null,
        gameEndTime: null,
        finalTimeAlive: 0,
        finalTimeAliveMS: 0,
        gameDuration: 1_500_000, // 25 minutes
        totalPauseTime: 0,
        pauseStartTime: null,
        sessionToken: null,
      };

      this.enemies = [];
      this.coins = [];
      this.xpGems = [];
      this.weapons = [];
      this.gemCount = 0;
      this.enemyPool = new EnemyPool(this);
      this.enemySpawnTimer = null;
      this.waveTimer = null;
      this.timerEvent = null;
      this.collectibleSpawnTimer = null;
      this.overlayElements = [];
    }

    preload() {
      const loadSvgIfMissing = (key, path, config) => {
        if (!this.textures.exists(key)) {
          this.load.svg(key, path, config);
        }
      };

      loadSvgIfMissing("coin", "/assets/game/powerups/coin.svg", { scale: 0.5 });
      loadSvgIfMissing("player", "/assets/game/characters/player.svg", { scale: 0.15 });

      const basicNames = ["one", "two", "three", "four", "five", "six"];
      basicNames.forEach((name) => {
        loadSvgIfMissing(`enemy-basic-${name}`, `/assets/game/characters/enemies-basic/basic-${name}.svg`);
        loadSvgIfMissing(`enemy-advanced-${name}`, `/assets/game/characters/enemies-advanced/advanced-${name}.svg`, {
          scale: 0.5,
        });
        loadSvgIfMissing(`enemy-epic-${name}`, `/assets/game/characters/enemies-epic/epic-${name}.svg`, {
          scale: 0.5,
        });
      });

      loadSvgIfMissing("enemy-shooter", "/assets/game/characters/enemies-special/enemy-shooter.svg", { scale: 1.4 });
      loadSvgIfMissing("weapon-dog-projectile", "/assets/game/weapons/weapon-dog-projectile.svg", { scale: 0.5 });
      loadSvgIfMissing("weapon-wand-icon", "/assets/game/weapons/weapon-wand-icon.svg", { scale: 0.5 });
      loadSvgIfMissing("weapon-awaken", "/assets/game/weapons/weapon-awaken.svg", { scale: 0.2 });
      loadSvgIfMissing("weapon-wand-projectile", "/assets/game/weapons/weapon-wand-projectile.svg", { scale: 0.5 });
      loadSvgIfMissing("weapon-hotdog-projectile", "/assets/game/weapons/weapon-hotdog-projectile.svg", { scale: 0.5 });
      loadSvgIfMissing("weapon-axe-projectile", "/assets/game/weapons/weapon-axe-projectile.svg", { scale: 0.5 });
      loadSvgIfMissing("weapon-hammer-projectile", "/assets/game/weapons/weapon-hammer-projectile.svg", { scale: 0.5 });
      loadSvgIfMissing("weapon-magic-milk", "/assets/game/weapons/weapon-magic-milk.svg", { scale: 0.5 });
      loadSvgIfMissing("weapon-shapecraft-key", "/assets/game/weapons/weapon-shapecraft-key.svg", { scale: 0.5 });
      loadSvgIfMissing("weapon-ss-projectile", "/assets/game/weapons/weapon-ss-logo.svg", { scale: 0.15 });
      loadSvgIfMissing("weapon-ss-icon", "/assets/game/weapons/weapon-ss-logo.svg", { scale: 0.5 });
      loadSvgIfMissing("weapon-skull-projectile", "/assets/game/weapons/weapon-skull-projectile.svg", { scale: 1.2 });

      if (!this.textures.exists("powerup-xp-gem")) {
        this.load.image("powerup-xp-gem", "/assets/game/powerups/xp-gem.svg");
      }
    }

    async initGameSession() {
      try {
        const accessToken = await this.userInfo?.getAccessToken?.();
        if (!accessToken || this.abortController.signal.aborted) return;

        const response = await fetch("/api/game-session", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          signal: this.abortController.signal,
        });

        if (response.ok) {
          const data = await response.json();
          if (data?.token && !this.abortController.signal.aborted) {
            this.gameState.sessionToken = data.token;
          }
        }
      } catch {
        // Non-fatal: gameplay continues even if session handshake fails offline
      }
    }

    startGame() {
      if (this.gameState.gameStarted) return;

      this.gameState.gameStarted = true;
      this.gameState.gameStartTime = Date.now();
      this.initGameSession();

      // Start enemy spawning only after the player begins the run
      this.enemySpawnTimer?.remove(false);
      this.enemySpawnTimer = this.time.addEvent({
        delay: this.gameState.spawnRate,
        callback: this.spawnEnemies,
        callbackScope: this,
        loop: true,
      });

      this.waveTimer?.remove(false);
      this.waveTimer = this.time.addEvent({
        delay: 60_000,
        callback: () => {
          if (!this.gameState.isGameOver && !this.gameState.isPaused) {
            this.startNextWave();
          }
        },
        callbackScope: this,
        loop: true,
      });

      this.weapons.forEach((weapon) => {
        if (typeof weapon.initialize === "function") {
          weapon.initialize();
        }
      });

      // Spawn a small opening pack immediately so action starts promptly
      this.spawnEnemies();
    }

    startNextWave() {
      if (this.gameState.isGameOver) return;

      this.gameState.waveNumber += 1;
      this.gameState.waveScaling = computeWaveScaling(this.gameState.waveNumber);
      this.gameState.enemiesRemainingInWave = computeWaveEnemyCount(this.gameState.waveNumber);
      this.gameState.spawnRate = computeWaveSpawnIntervalMs(this.gameState.waveNumber);
      this.gameState.maxEnemies = Math.min(110, 45 + this.gameState.waveNumber * 5);

      this.waveText?.setText(`Wave: ${this.gameState.waveNumber}`);
      this.createWaveAnnouncement();

      this.enemySpawnTimer?.remove(false);
      this.enemySpawnTimer = this.time.addEvent({
        delay: this.gameState.spawnRate,
        callback: this.spawnEnemies,
        callbackScope: this,
        loop: true,
      });

      const initialBurst = Math.min(4, Math.ceil(this.gameState.waveNumber * 0.6));
      for (let i = 0; i < initialBurst; i++) {
        this.spawnEnemies();
      }
    }

    createWaveAnnouncement() {
      const { width, height } = this.scale;
      const waveBanner = this.add
        .text(width / 2, height / 2 - 60, `WAVE ${this.gameState.waveNumber}`, {
          fontFamily: "VT323",
          fontSize: "64px",
          color: "#00ff88",
          stroke: "#000000",
          strokeThickness: 5,
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(1500)
        .setAlpha(0);

      this.tweens.add({
        targets: waveBanner,
        alpha: { from: 0, to: 1 },
        y: { from: height / 2 - 90, to: height / 2 - 60 },
        duration: 400,
        yoyo: true,
        hold: 900,
        ease: "Power2",
        onComplete: () => {
          if (waveBanner.scene) waveBanner.destroy();
        },
      });
    }

    getSpawnPosition() {
      const minSpawnDistance = 420;
      const maxSpawnDistance = 720;
      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      const baseAngle = this.gameState.waveNumber * goldenAngle;
      const distance = Phaser.Math.Between(minSpawnDistance, maxSpawnDistance);
      const angle = baseAngle + Math.random() * Math.PI * 2;

      const spawnX = this.player.x + Math.cos(angle) * distance;
      const spawnY = this.player.y + Math.sin(angle) * distance;

      const padding = 50;
      return {
        x: Phaser.Math.Clamp(spawnX, padding, this.physics.world.bounds.width - padding),
        y: Phaser.Math.Clamp(spawnY, padding, this.physics.world.bounds.height - padding),
      };
    }

    spawnOneEnemy(forcedType = null) {
      if (this.enemies.length >= this.gameState.maxEnemies) return null;

      const spawnPos = this.getSpawnPosition();
      const enemyType = forcedType || pickEnemyTypeForWave(this.gameState.waveNumber, Math.random());
      const enemy = this.enemyPool.spawn(enemyType, spawnPos.x, spawnPos.y);
      if (!enemy) return null;

      if (enemy.sprite && !enemy.sprite.body) {
        this.physics.add.existing(enemy.sprite);
      }

      if (!this.enemies.includes(enemy)) {
        this.enemies.push(enemy);
      }

      return enemy;
    }

    spawnEnemies() {
      if (this.gameState.isGameOver || this.gameState.isPaused || !this.gameState.gameStarted) return;

      const wave = this.gameState.waveNumber;
      const spawnCount = 2 + Math.floor(Math.min(5, (wave - 1) * 0.35));

      for (let i = 0; i < spawnCount; i++) {
        if (this.gameState.enemiesRemainingInWave <= 0) {
          this.enemySpawnTimer?.remove(false);
          this.enemySpawnTimer = null;
          break;
        }

        const enemy = this.spawnOneEnemy();
        if (enemy) {
          this.gameState.enemiesRemainingInWave = Math.max(0, this.gameState.enemiesRemainingInWave - 1);
        }
      }
    }

    ensureMinimumEnemies() {
      if (this.gameState.isGameOver || this.gameState.isPaused || !this.gameState.gameStarted) return;
      if (this.gameState.enemiesRemainingInWave <= 0) return;

      const activeCount = this.enemies.length;
      if (activeCount > this.gameState.forceSpawnThreshold) return;

      const needToSpawn = Math.min(4, this.gameState.minEnemies - activeCount, this.gameState.enemiesRemainingInWave);
      for (let i = 0; i < needToSpawn; i++) {
        const enemy = this.spawnOneEnemy();
        if (enemy) {
          this.gameState.enemiesRemainingInWave = Math.max(0, this.gameState.enemiesRemainingInWave - 1);
        }
      }
    }

    create() {
      const { width, height } = this.scale;

      // Register real Phaser lifecycle teardown hooks so cleanup() always runs
      this.events.once("shutdown", this.cleanup, this);
      this.events.once("destroy", this.cleanup, this);

      const worldWidth = width * 2;
      const worldHeight = height * 2;
      this.physics.world.setBounds(0, 0, worldWidth, worldHeight);

      // Background & subtle grid
      const backgroundFill = this.add.graphics();
      backgroundFill.fillStyle(0x001133, 1);
      backgroundFill.fillRect(0, 0, worldWidth, worldHeight);

      const gridGraphics = this.add.graphics();
      gridGraphics.lineStyle(1, 0x4444ff, 0.25);
      const gridSize = 32;
      for (let x = 0; x <= worldWidth; x += gridSize) {
        gridGraphics.lineBetween(x, 0, x, worldHeight);
      }
      for (let y = 0; y <= worldHeight; y += gridSize) {
        gridGraphics.lineBetween(0, y, worldWidth, y);
      }

      const bounds = this.add.graphics();
      bounds.lineStyle(6, 0x333333, 1);
      bounds.strokeRect(0, 0, worldWidth, worldHeight);

      // Fixed camera HUD
      const uiContainer = this.add.container(0, 0);
      uiContainer.setScrollFactor(0);
      uiContainer.setDepth(1000);

      const xpBarWidth = width - 40;
      const xpBarHeight = 20;
      const xpBarY = 20;

      const xpBarBg = this.add.rectangle(20, xpBarY, xpBarWidth, xpBarHeight, 0x000000).setOrigin(0, 0);
      xpBarBg.setStrokeStyle(2, 0x666666);
      uiContainer.add(xpBarBg);

      this.xpBarFill = this.add.graphics();
      uiContainer.add(this.xpBarFill);

      this.xpText = this.add
        .text(width / 2, xpBarY + xpBarHeight / 2, "", {
          fontFamily: "VT323",
          fontSize: "18px",
          color: "#ffffff",
        })
        .setOrigin(0.5, 0.5);
      uiContainer.add(this.xpText);

      this.updateXPBar = () => {
        if (!this.xpBarFill?.scene || !this.xpText?.scene) return;
        const progress = Math.max(0, Math.min(1, this.gameState.xp / Math.max(1, this.gameState.xpToNextLevel)));
        const fillWidth = xpBarWidth - 4;
        this.xpBarFill.clear();
        this.xpBarFill.fillStyle(0x4444ff, 0.85);
        this.xpBarFill.fillRect(22, 22, progress * fillWidth, 16);
        this.xpText.setText(`Level ${this.gameState.level} (${this.gameState.xp}/${this.gameState.xpToNextLevel} XP)`);
      };
      this.updateXPBar();

      const timerY = xpBarY + xpBarHeight + 14;
      this.timerText = this.add
        .text(width / 2, timerY, "00:00.0", {
          fontFamily: "VT323",
          fontSize: "24px",
          color: "#ffffff",
        })
        .setOrigin(0.5, 0);
      uiContainer.add(this.timerText);

      const uiRowY = timerY + 40;

      // Weapon HUD grid
      const gridCellSize = 40;
      const gridRows = 2;
      const gridCols = 6;
      const gridX = 40;
      const gridContainer = this.add.container(0, 0);
      uiContainer.add(gridContainer);

      const iconSlots = [
        "weapon-dog-projectile",
        "weapon-wand-icon",
        "weapon-hotdog-projectile",
        "weapon-axe-projectile",
        "weapon-hammer-projectile",
        "weapon-magic-milk",
        "weapon-ss-icon",
        this.userInfo?.isShapeCraftKeyHolder ? "weapon-shapecraft-key" : null,
        this.userInfo?.isAwakenEyeHolder ? "weapon-awaken" : null,
      ];

      for (let row = 0; row < gridRows; row++) {
        for (let col = 0; col < gridCols; col++) {
          const cellIndex = row * gridCols + col;
          const cx = gridX + col * gridCellSize;
          const cy = uiRowY + row * gridCellSize;
          const cell = this.add.rectangle(cx, cy, gridCellSize - 4, gridCellSize - 4, 0x333333);
          cell.setStrokeStyle(2, 0x666666);
          gridContainer.add(cell);

          const textureKey = iconSlots[cellIndex];
          if (textureKey && this.textures.exists(textureKey)) {
            const icon = this.add.image(cx, cy, textureKey);
            const scale = (gridCellSize - 8) / Math.max(icon.width || 32, icon.height || 32);
            icon.setScale(scale);
            gridContainer.add(icon);
          }
        }
      }

      // Right-hand stats HUD
      const statsX = width - 20;
      this.goldText = this.add
        .text(statsX, uiRowY + 10, "Gold: 0", { fontFamily: "VT323", fontSize: "24px", color: "#ffdd00" })
        .setOrigin(1, 0);
      this.killsText = this.add
        .text(statsX, uiRowY + 40, "Kills: 0", { fontFamily: "VT323", fontSize: "24px", color: "#ff4444" })
        .setOrigin(1, 0);
      this.waveText = this.add
        .text(statsX, uiRowY + 70, "Wave: 1", { fontFamily: "VT323", fontSize: "24px", color: "#4488ff" })
        .setOrigin(1, 0);
      uiContainer.add([this.goldText, this.killsText, this.waveText]);

      const controlsStyle = { fontFamily: "VT323", fontSize: "18px", color: "#aaaaaa" };
      uiContainer.add([
        this.add.text(statsX, uiRowY + 108, "Move: WASD / Arrows", controlsStyle).setOrigin(1, 0),
        this.add.text(statsX, uiRowY + 130, "Pause: P / ESC", controlsStyle).setOrigin(1, 0),
      ]);

      const statsStyle = { fontFamily: "VT323", fontSize: "20px", color: "#6699ff" };
      uiContainer.add(
        this.add
          .text(statsX, uiRowY + 162, "--- Player Stats ---", { ...statsStyle, color: "#ffffff" })
          .setOrigin(1, 0),
      );

      this.statsTexts = {
        health: this.add.text(statsX, uiRowY + 186, "", statsStyle).setOrigin(1, 0),
        attack: this.add.text(statsX, uiRowY + 208, "", statsStyle).setOrigin(1, 0),
        defense: this.add.text(statsX, uiRowY + 230, "", statsStyle).setOrigin(1, 0),
        speed: this.add.text(statsX, uiRowY + 252, "", statsStyle).setOrigin(1, 0),
        leaderboardHeader: this.add
          .text(statsX, uiRowY + 288, "--- Top Runs ---", { ...statsStyle, color: "#ffffff" })
          .setOrigin(1, 0),
        leaderboardColumns: this.add
          .text(statsX, uiRowY + 312, "Rank    Gold    Kills", { ...statsStyle, color: "#ffff00" })
          .setOrigin(1, 0),
        leaderboardEntries: Array.from({ length: 5 }, (_, i) =>
          this.add.text(statsX, uiRowY + 334 + i * 22, "", statsStyle).setOrigin(1, 0),
        ),
      };
      uiContainer.add(Object.values(this.statsTexts).flat());

      this.updateStatsDisplay = () => {
        if (!this.player || !this.statsTexts?.health?.scene) return;
        const stats = this.player.stats;
        const selectedWeapon = this.weapons[this.gameState.selectedWeaponIndex];

        let attackLine = `ATK: ${stats.damage.toFixed(1)}`;
        if (selectedWeapon?.stats) {
          const weaponDmg = selectedWeapon.stats.damage || 0;
          attackLine = `ATK: ${(stats.damage + weaponDmg).toFixed(1)}`;
          if (selectedWeapon.stats.pierce) attackLine += ` P:${selectedWeapon.stats.pierce}`;
        }

        this.statsTexts.health.setText(`HP: ${Math.ceil(stats.currentHealth)}/${Math.ceil(stats.maxHealth)}`);
        this.statsTexts.attack.setText(attackLine);
        this.statsTexts.defense.setText(`DEF: ${stats.defense.toFixed(1)}`);
        this.statsTexts.speed.setText(`SPD: ${stats.moveSpeed.toFixed(1)}`);
      };

      // Non-blocking top-5 HUD fetch with abort safety
      fetch("/api/game-results", { signal: this.abortController.signal })
        .then((res) => (res.ok ? res.json() : null))
        .then((payload) => {
          if (!payload?.data || this.isCleanedUp || !this.sys?.isActive()) return;
          payload.data.slice(0, 5).forEach((entry, index) => {
            const textObj = this.statsTexts?.leaderboardEntries?.[index];
            if (textObj?.scene) {
              const rank = `#${index + 1}`.padEnd(8);
              const gold = String(entry.gold ?? 0).padEnd(8);
              const kills = String(entry.kills ?? 0);
              textObj.setText(`${rank}${gold}${kills}`);
            }
          });
        })
        .catch(() => {
          // Ignore network errors or scene aborts for HUD preview
        });

      // Player
      this.player = new MainPlayer(this, worldWidth / 2, worldHeight / 2, "player", { scale: 1 });

      // Single pool initialization for coins and enemies
      Coin.initializePool(this);
      this.enemyPool.initialize();

      // Single weapons initialization
      this.weapons = [
        new RotatingDogWeapon(this, this.player),
        new MagicWandWeapon(this, this.player),
        new GlizzyBlasterWeapon(this, this.player),
        new FlyingAxeWeapon(this, this.player),
        new SonicBoomHammer(this, this.player),
        new MilkWeapon(this, this.player),
        new PixelatorWeapon(this, this.player),
      ];
      if (this.userInfo?.isAwakenEyeHolder) {
        this.weapons.push(new AwakenWeapon(this, this.player));
      }
      if (this.userInfo?.isShapeCraftKeyHolder) {
        this.weapons.push(new ShapecraftKeyWeapon(this, this.player));
      }

      // Single initial collectibles spawn
      this.spawnCollectibles(14, 16);

      // Periodic collectibles refresh
      this.scheduleNextCollectibleSpawn(165_000);

      // Camera
      this.cameras.main.setBounds(0, 0, worldWidth, worldHeight);
      this.cameras.main.startFollow(this.player.sprite, true, 0.09, 0.09);
      this.cameras.main.setZoom(0.9);

      this.updateStatsDisplay();

      // Keyboard setup (created ONCE, reused every frame)
      this.cursors = this.input.keyboard.createCursorKeys();
      this.wasd = this.input.keyboard.addKeys({
        up: Phaser.Input.Keyboard.KeyCodes.W,
        down: Phaser.Input.Keyboard.KeyCodes.S,
        left: Phaser.Input.Keyboard.KeyCodes.A,
        right: Phaser.Input.Keyboard.KeyCodes.D,
      });

      const pauseGame = () => {
        if (!this.gameState.isGameOver && !this.gameState.isPaused && this.gameState.gameStarted) {
          this.gameState.isPaused = true;
          this.gameState.pauseStartTime = Date.now();
          this.scene.pause();
          this.scene.launch("PauseMenuScene");
        }
      };

      this.input.keyboard.on("keydown-P", pauseGame);
      this.input.keyboard.on("keydown-ESC", pauseGame);

      // Single playerDeath listener
      this.events.once("playerDeath", () => {
        this.finishRun("wasted");
      });

      this.events.on("playerXPGained", (data) => {
        this.gameState.xp = data.current;
        this.gameState.level = data.level;
        this.gameState.xpToNextLevel = data.toNext;
        this.updateXPBar();
      });

      this.events.on("showWeaponUpgradeMenu", () => {
        if (this.gameState.isGameOver) return;
        const availableWeapons = this.weapons.filter((w) => w.currentLevel < (w.maxLevel || 8));
        if (availableWeapons.length === 0) return;

        const selectedWeapons = [];
        for (let i = 0; i < 3 && availableWeapons.length > 0; i++) {
          const randomIndex = Math.floor(Math.random() * availableWeapons.length);
          selectedWeapons.push(availableWeapons.splice(randomIndex, 1)[0]);
        }

        this.scene.pause();
        this.scene.launch("UpgradeMenu", {
          parentScene: this,
          selectedWeapons,
        });
      });

      // Run clock at 10Hz — only uploads new text texture when display string changes
      this.timerEvent = this.time.addEvent({
        delay: 100,
        callback: () => {
          if (
            !this.gameState.gameStartTime ||
            this.gameState.gameEndTime ||
            this.gameState.isPaused ||
            this.gameState.isGameOver
          ) {
            return;
          }

          const elapsedMS = Math.max(
            0,
            Date.now() - this.gameState.gameStartTime - (this.gameState.totalPauseTime || 0),
          );
          this.gameState.gameTimer = Math.floor(elapsedMS / 1000);
          this.gameState.finalTimeAliveMS = elapsedMS;

          const formatted = formatRunClock(elapsedMS);
          if (formatted !== this.lastTimerDisplay) {
            this.lastTimerDisplay = formatted;
            this.timerText?.setText(formatted);
          }

          if (elapsedMS >= this.gameState.gameDuration && !this.gameState.isLevelCleared) {
            this.finishRun("cleared");
          }
        },
        callbackScope: this,
        loop: true,
      });

      this.createStartOverlay(uiContainer);
    }

    createStartOverlay(uiContainer) {
      const centerX = this.scale.width / 2;
      const centerY = this.scale.height / 2;
      const startY = centerY - 140;

      const overlayBorder = this.add
        .rectangle(centerX, centerY, 508, 390, 0x00ff00, 1)
        .setScrollFactor(0)
        .setDepth(9998);
      const startOverlay = this.add
        .rectangle(centerX, centerY, 500, 382, 0x000000, 0.88)
        .setScrollFactor(0)
        .setDepth(9999);

      const title = this.add
        .text(centerX, startY, "SHAPECRAFT SURVIVORS", {
          fontFamily: "VT323",
          fontSize: "34px",
          color: "#ffffff",
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(10000);

      const maskedAddr = maskWalletAddress(this.userInfo?.userAddress);
      const welcome = this.add
        .text(centerX, startY + 38, `Welcome, ${this.userInfo?.username || maskedAddr || "Player"}!`, {
          fontFamily: "VT323",
          fontSize: "22px",
          color: "#88ff88",
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(10000);

      const bullets = [
        "► Survive the Horde",
        "► Collect XP Gems to Upgrade Weapons",
        "► Collect Gold for the Leaderboard",
      ];
      const bulletObjs = bullets.map((line, i) =>
        this.add
          .text(centerX - 180, startY + 86 + i * 34, line, {
            fontFamily: "VT323",
            fontSize: "21px",
            color: "#33ff33",
          })
          .setScrollFactor(0)
          .setDepth(10000),
      );

      const controls = this.add
        .text(centerX, startY + 215, "CONTROLS: WASD / ARROW KEYS • P / ESC TO PAUSE", {
          fontFamily: "VT323",
          fontSize: "19px",
          color: "#ffff00",
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(10000);

      const pressStart = this.add
        .text(centerX, startY + 280, "- PRESS ANY MOVEMENT KEY TO START -", {
          fontFamily: "VT323",
          fontSize: "24px",
          color: "#ffffff",
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(10000);

      this.tweens.add({
        targets: pressStart,
        alpha: 0.25,
        duration: 1200,
        ease: "Sine.easeInOut",
        yoyo: true,
        repeat: -1,
      });

      this.overlayElements = [overlayBorder, startOverlay, title, welcome, ...bulletObjs, controls, pressStart];
      uiContainer.add(this.overlayElements);

      const startKeys = ["W", "A", "S", "D", "UP", "DOWN", "LEFT", "RIGHT"];
      let dismissed = false;

      const dismissOverlay = () => {
        if (dismissed) return;
        dismissed = true;

        startKeys.forEach((key) => {
          this.input.keyboard?.off(`keydown-${key}`, dismissOverlay);
        });

        this.startGame();

        const targets = this.overlayElements.filter((el) => el?.scene);
        this.tweens.add({
          targets,
          alpha: 0,
          duration: 300,
          ease: "Power2",
          onComplete: () => {
            targets.forEach((el) => {
              if (el?.scene) el.destroy();
            });
            this.overlayElements = [];
          },
        });
      };

      startKeys.forEach((key) => {
        this.input.keyboard?.on(`keydown-${key}`, dismissOverlay);
      });
    }

    async finishRun(mode) {
      if (this.gameState.isGameOver) return;
      this.gameState.isGameOver = true;
      if (mode === "cleared") {
        this.gameState.isLevelCleared = true;
      }

      const now = Date.now();
      this.gameState.gameEndTime = now;
      const elapsedMS = this.gameState.gameStartTime
        ? Math.max(0, now - this.gameState.gameStartTime - (this.gameState.totalPauseTime || 0))
        : 0;
      this.gameState.finalTimeAliveMS = elapsedMS;
      this.gameState.finalTimeAlive = elapsedMS / 1000;

      // Freeze timers, enemies, and weapons
      this.enemySpawnTimer?.remove(false);
      this.waveTimer?.remove(false);
      this.timerEvent?.remove(false);
      this.collectibleSpawnTimer?.remove(false);

      this.enemies.forEach((enemy) => {
        if (enemy) {
          enemy.active = false;
          enemy.sprite?.body?.setVelocity(0, 0);
        }
      });
      this.weapons.forEach((weapon) => {
        weapon?.destroy?.();
      });

      const statsSnapshot = {
        gold: this.gameState.gold,
        kills: this.gameState.kills,
        waveNumber: this.gameState.waveNumber,
        timeAliveMS: Math.round(elapsedMS),
      };

      // Always render the end-of-run overlay immediately so the player is NEVER soft-locked
      const statusText = this.renderEndOverlay(mode, statsSnapshot);

      // Submit verified score asynchronously
      try {
        const accessToken = await this.userInfo?.getAccessToken?.();
        if (!accessToken || !this.gameState.sessionToken) {
          if (statusText?.scene) {
            statusText.setText("Run complete (offline — score not uploaded)");
          }
          return;
        }

        const response = await fetch("/api/game-over", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            ...statsSnapshot,
            sessionToken: this.gameState.sessionToken,
          }),
          signal: this.abortController.signal,
        });

        if (response.ok) {
          this.userInfo?.invalidateQueries?.();
          if (statusText?.scene) {
            statusText.setText("Score saved to leaderboard!");
            statusText.setColor("#44ff88");
          }
        } else if (statusText?.scene) {
          statusText.setText("Could not save score to leaderboard");
          statusText.setColor("#ffaa44");
        }
      } catch {
        if (statusText?.scene) {
          statusText.setText("Could not save score to leaderboard");
          statusText.setColor("#ffaa44");
        }
      }
    }

    renderEndOverlay(mode, stats) {
      const { width, height } = this.scale;
      const isVictory = mode === "cleared";

      const container = this.add.container(0, 0).setDepth(2000).setScrollFactor(0);
      const backdrop = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0);
      container.add(backdrop);

      this.tweens.add({
        targets: backdrop,
        alpha: 0.82,
        duration: 600,
        ease: "Power2",
      });

      const title = this.add
        .text(width / 2, height * 0.24, isVictory ? "LEVEL CLEARED!" : "WASTED", {
          fontFamily: "VT323",
          fontSize: isVictory ? "88px" : "112px",
          color: isVictory ? "#00ff66" : "#ff2222",
          stroke: "#000000",
          strokeThickness: 8,
        })
        .setOrigin(0.5);
      container.add(title);

      const seconds = Math.floor(stats.timeAliveMS / 1000);
      const mins = Math.floor(seconds / 60);
      const remSecs = seconds % 60;
      const formattedDuration = `${mins}:${remSecs.toString().padStart(2, "0")}`;

      const lines = [
        `GOLD COLLECTED: ${stats.gold.toLocaleString()}`,
        `ENEMIES SLAIN: ${stats.kills.toLocaleString()}`,
        `WAVE REACHED: ${stats.waveNumber}`,
        `TIME SURVIVED: ${formattedDuration}`,
      ];

      lines.forEach((line, index) => {
        const text = this.add
          .text(width / 2, height * 0.44 + index * 36, line, {
            fontFamily: "VT323",
            fontSize: "30px",
            color: isVictory ? "#00ffff" : "#00ff88",
            stroke: "#000000",
            strokeThickness: 3,
          })
          .setOrigin(0.5);
        container.add(text);
      });

      const statusText = this.add
        .text(width / 2, height * 0.72, "Saving score...", {
          fontFamily: "VT323",
          fontSize: "22px",
          color: "#cccccc",
        })
        .setOrigin(0.5);
      container.add(statusText);

      const restartButton = this.add
        .text(width / 2, height * 0.83, "[ Click or Press Enter / Space to Play Again ]", {
          fontFamily: "VT323",
          fontSize: "28px",
          color: "#ffffff",
          stroke: "#000000",
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setAlpha(0)
        .setInteractive({ useHandCursor: true });
      container.add(restartButton);

      let restarted = false;
      const restart = () => {
        if (restarted) return;
        restarted = true;
        this.scene.restart();
      };

      this.time.delayedCall(900, () => {
        if (!restartButton.scene) return;
        this.tweens.add({
          targets: restartButton,
          alpha: 1,
          duration: 400,
          onComplete: () => {
            if (!restartButton.scene) return;
            restartButton.on("pointerdown", restart);
            this.input.keyboard?.once("keydown-ENTER", restart);
            this.input.keyboard?.once("keydown-SPACE", restart);
          },
        });
      });

      return statusText;
    }

    scheduleNextCollectibleSpawn(delayMs) {
      this.collectibleSpawnTimer?.remove(false);
      this.collectibleSpawnTimer = this.time.addEvent({
        delay: delayMs,
        callback: () => {
          if (!this.gameState.isGameOver && !this.gameState.isPaused && this.gameState.gameStarted) {
            this.spawnCollectibles(8, 10);
          }
          const nextDelay = Phaser.Math.Between(120_000, 240_000);
          this.scheduleNextCollectibleSpawn(nextDelay);
        },
        callbackScope: this,
      });
    }

    spawnCollectibles(gemCount = 8, coinCount = 10) {
      const { width: worldWidth, height: worldHeight } = this.physics.world.bounds;

      for (let i = 0; i < gemCount; i++) {
        const x = Phaser.Math.Between(50, worldWidth - 50);
        const y = Phaser.Math.Between(50, worldHeight - 50);
        const gem = XPGem.spawn(this, x, y);
        if (gem) {
          this.xpGems.push(gem);
        }
      }

      const tiers = Object.values(Coin.VALUE_TIERS);
      for (let i = 0; i < coinCount; i++) {
        const x = Phaser.Math.Between(50, worldWidth - 50);
        const y = Phaser.Math.Between(50, worldHeight - 50);
        const randomTier = tiers[Math.floor(Math.random() * tiers.length)];
        Coin.spawnConsolidated(this, x, y, randomTier);
      }
    }

    update(time, delta) {
      if (this.gameState.isGameOver || this.gameState.isPaused || !this.gameState.gameStarted) {
        return;
      }

      const input = {
        left: this.cursors.left.isDown || this.wasd.left.isDown,
        right: this.cursors.right.isDown || this.wasd.right.isDown,
        up: this.cursors.up.isDown || this.wasd.up.isDown,
        down: this.cursors.down.isDown || this.wasd.down.isDown,
      };

      if (this.player && !this.player.isDead) {
        this.player.handleMovement(input);
        this.player.update();
      }

      // Update active coins
      for (let i = 0; i < Coin.pool.length; i++) {
        const coin = Coin.pool[i];
        if (coin.isActive) {
          coin.update(this.player);
        }
      }

      // Update and prune collected XP gems
      for (let i = this.xpGems.length - 1; i >= 0; i--) {
        const gem = this.xpGems[i];
        if (!gem || gem.isCollected) {
          this.xpGems.splice(i, 1);
          continue;
        }
        gem.update(this.player);
      }

      // Update active enemies
      const maxDistSq = 1600 * 1600;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const enemy = this.enemies[i];
        if (!enemy || enemy.isDead || !enemy.active || !enemy.sprite?.active) {
          this.enemies.splice(i, 1);
          continue;
        }

        const distSq = distanceSquared(enemy.sprite.x, enemy.sprite.y, this.player.x, this.player.y);
        if (distSq > maxDistSq) {
          this.enemyPool.despawn(enemy);
          continue;
        }

        const dx = Math.abs(enemy.sprite.x - this.player.x);
        const dy = Math.abs(enemy.sprite.y - this.player.y);
        if (dx < 820 && dy < 660) {
          enemy.update(time, delta);
        } else {
          enemy.updateOffScreen(time, delta);
        }
      }

      // Update weapons
      for (let i = 0; i < this.weapons.length; i++) {
        const weapon = this.weapons[i];
        if (weapon && !weapon.isDestroyed) {
          weapon.update(time, delta);
        }
      }

      this.ensureMinimumEnemies();
    }

    cleanup() {
      if (this.isCleanedUp) return;
      this.isCleanedUp = true;

      this.abortController?.abort();

      this.enemySpawnTimer?.remove(false);
      this.waveTimer?.remove(false);
      this.timerEvent?.remove(false);
      this.collectibleSpawnTimer?.remove(false);

      this.weapons?.forEach((weapon) => {
        weapon?.destroy?.();
      });
      this.weapons = [];

      this.xpGems?.forEach((gem) => {
        gem?.destroy?.();
      });
      this.xpGems = [];
      this.gemCount = 0;

      this.enemyPool?.cleanup?.();
      this.enemies = [];

      Coin.cleanupPool();

      this.player?.destroy?.();
      this.player = null;
    }
  };
}

export default function Game() {
  const { ready, user, getAccessToken } = usePrivy();
  const userAddress = user?.wallet?.address || null;
  const username = user?.twitter?.username || null;
  const gameRef = useRef(null);
  const gameInstanceRef = useRef(null);
  const queryClient = useQueryClient();

  const {
    data: accessData,
    isLoading: isAccessLoading,
    isError: isAccessError,
    refetch: refetchAccess,
  } = useQuery({
    queryKey: ["accessVerification", userAddress],
    queryFn: () => verifyAccess(getAccessToken),
    enabled: Boolean(ready && userAddress),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  // Keep latest user/access data in a ref so refetches never destroy an active Phaser session
  const userInfoRef = useRef(null);
  userInfoRef.current = {
    userAddress,
    username,
    isShapeCraftKeyHolder: Boolean(accessData?.isShapeCraftKeyHolder),
    isAwakenEyeHolder: Boolean(accessData?.isAwakenEyeHolder),
    isSSGHolder: Boolean(accessData?.isSSGHolder),
    getAccessToken,
    invalidateQueries: () => {
      queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
      queryClient.invalidateQueries({ queryKey: ["memberCount"] });
      queryClient.invalidateQueries({ queryKey: ["gameTotalPlays"] });
      queryClient.invalidateQueries({ queryKey: ["nfts"] });
    },
  };

  const canBootGame = Boolean(ready && (!userAddress || !isAccessLoading));

  useEffect(() => {
    if (!canBootGame || !gameRef.current || gameInstanceRef.current) {
      return undefined;
    }

    let cancelled = false;

    const initializeGame = async () => {
      try {
        const phaserModule = await import("phaser");
        const Phaser = phaserModule.default ?? phaserModule;
        if (cancelled || !gameRef.current || gameInstanceRef.current) return;

        const MenuScene = createMenuScene(Phaser);
        const GameScene = createGameScene(Phaser, () => userInfoRef.current);
        const UpgradeMenuScene = createUpgradeMenuScene(Phaser);
        const PauseMenuScene = createPauseMenuScene(Phaser);

        gameInstanceRef.current = new Phaser.Game({
          type: Phaser.AUTO,
          parent: gameRef.current,
          width: 800,
          height: 600,
          backgroundColor: "#001133",
          scale: {
            mode: Phaser.Scale.FIT,
            autoCenter: Phaser.Scale.CENTER_BOTH,
            width: 800,
            height: 600,
          },
          physics: {
            default: "arcade",
            arcade: {
              gravity: { y: 0 },
              debug: false,
            },
          },
          input: {
            activePointers: 1,
            pixelPerfect: false,
          },
          scene: [MenuScene, GameScene, UpgradeMenuScene, PauseMenuScene],
        });
      } catch (error) {
        console.error("Failed to initialize game engine:", error);
      }
    };

    initializeGame();

    return () => {
      cancelled = true;
      if (gameInstanceRef.current) {
        gameInstanceRef.current.destroy(true);
        gameInstanceRef.current = null;
      }
    };
  }, [canBootGame]);

  if (!canBootGame) {
    return (
      <div className="flex w-full max-w-[800px] aspect-[4/3] items-center justify-center rounded-xl border border-white/15 bg-black/70 text-white">
        <div className="text-xl font-medium animate-pulse">Loading arena...</div>
      </div>
    );
  }

  if (isAccessError) {
    return (
      <div className="flex w-full max-w-[800px] aspect-[4/3] flex-col items-center justify-center gap-3 rounded-xl border border-red-500/30 bg-black/70 p-6 text-white">
        <p className="text-xl text-red-400">Unable to verify wallet NFT boosts.</p>
        <button
          type="button"
          onClick={() => refetchAccess()}
          className="rounded-lg border border-white/25 px-4 py-1.5 text-lg hover:bg-white/10 transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-[800px] aspect-[4/3] items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-[#001133]">
      <div ref={gameRef} role="application" className="h-full w-full" aria-label="ShapeCraft Survivors game canvas" />
    </div>
  );
}
