import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeLevelUpStatGains,
  computeNextLevelXP,
  computeWaveEnemyCount,
  computeWaveScaling,
  computeWaveSpawnIntervalMs,
  consolidateCoinValues,
  distanceSquared,
  formatRunClock,
  pickEnemyTypeForWave,
} from "../lib/game-logic.js";

describe("Wave scaling & enemy selection", () => {
  it("always returns finite wave multipliers including speedMultiplier", () => {
    for (let wave = 1; wave <= 20; wave++) {
      const scaling = computeWaveScaling(wave);
      assert.ok(Number.isFinite(scaling.healthMultiplier) && scaling.healthMultiplier >= 1);
      assert.ok(Number.isFinite(scaling.damageMultiplier) && scaling.damageMultiplier >= 1);
      assert.ok(Number.isFinite(scaling.speedMultiplier) && scaling.speedMultiplier >= 1);
      assert.ok(Number.isFinite(scaling.spawnRate) && scaling.spawnRate >= 1);
      assert.ok(computeWaveEnemyCount(wave) >= 20);
      assert.ok(computeWaveSpawnIntervalMs(wave) >= 250);
    }
  });

  it("spawns valid enemy types for waves 1 through 10 (no early-wave dead stub)", () => {
    const allowed = new Set(["basic", "advanced", "epic", "shooter"]);
    assert.equal(pickEnemyTypeForWave(1, 0.5), "basic");
    assert.equal(pickEnemyTypeForWave(2, 0.9), "advanced");
    assert.equal(pickEnemyTypeForWave(3, 0.95), "shooter");
    assert.equal(pickEnemyTypeForWave(5, 0.95), "epic");

    for (let wave = 1; wave <= 10; wave++) {
      for (const roll of [0, 0.25, 0.5, 0.75, 0.99]) {
        assert.ok(allowed.has(pickEnemyTypeForWave(wave, roll)));
      }
    }
  });
});

describe("Progression, coins & utilities", () => {
  it("computes strictly positive finite XP and stat gains", () => {
    let prevXP = 0;
    for (let lvl = 2; lvl <= 15; lvl++) {
      const nextXP = computeNextLevelXP(lvl);
      assert.ok(nextXP > prevXP);
      prevXP = nextXP;

      const gains = computeLevelUpStatGains(lvl);
      assert.ok(gains.healthIncrease > 0);
      assert.ok(gains.damageIncrease > 0);
      assert.ok(gains.defenseIncrease > 0);
      assert.ok(gains.speedIncrease > 0);
    }
  });

  it("consolidates coin values accurately without losing gold", () => {
    for (const total of [10, 35, 120, 375, 2500]) {
      const coins = consolidateCoinValues(total, 5);
      assert.ok(coins.length >= 1 && coins.length <= 5);
      const sum = coins.reduce((a, b) => a + b, 0);
      assert.equal(sum, total);
    }
    assert.deepEqual(consolidateCoinValues(0), []);
  });

  it("formats run clock and squared distance accurately", () => {
    assert.equal(formatRunClock(0), "00:00.0");
    assert.equal(formatRunClock(65_432), "01:05.4");
    assert.equal(distanceSquared(0, 0, 3, 4), 25);
  });
});
