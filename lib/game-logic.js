export const COIN_VALUE_TIERS = {
  BRONZE: 10,
  SILVER: 50,
  GOLD: 100,
  PLATINUM: 250,
};

export function distanceSquared(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return dx * dx + dy * dy;
}

export function computeWaveScaling(waveNumber) {
  const wave = Math.max(1, Math.floor(Number(waveNumber) || 1));
  const logFactor = Math.min(5, Math.log2(wave + 1));

  return {
    spawnRate: Math.min(4.0, 1 + (wave - 1) * 0.2),
    quantity: Math.min(6, 1 + (wave - 1) * 0.3),
    healthMultiplier: 1 + (wave - 1) * 0.2,
    damageMultiplier: 1 + (wave - 1) * 0.1,
    speedMultiplier: 1 + Math.min(1, logFactor * 0.1),
    spawnRateMultiplier: 1 + logFactor * 0.2,
  };
}

export function computeWaveEnemyCount(waveNumber) {
  const wave = Math.max(1, Math.floor(Number(waveNumber) || 1));
  const scaling = computeWaveScaling(wave);
  const baseEnemies = Math.floor(20 * scaling.quantity);
  const bonusEnemies = Math.floor(wave * 5);
  return baseEnemies + bonusEnemies;
}

export function computeWaveSpawnIntervalMs(waveNumber) {
  const wave = Math.max(1, Math.floor(Number(waveNumber) || 1));
  const scaling = computeWaveScaling(wave);
  return Math.max(250, Math.round(1200 / scaling.spawnRate));
}

export function pickEnemyTypeForWave(waveNumber, roll) {
  const wave = Math.max(1, Math.floor(Number(waveNumber) || 1));
  const r = Math.min(0.999999, Math.max(0, Number(roll) || 0));

  if (wave === 1) {
    return "basic";
  }
  if (wave === 2) {
    return r < 0.8 ? "basic" : "advanced";
  }
  if (wave <= 4) {
    if (r < 0.55) return "basic";
    if (r < 0.85) return "advanced";
    return "shooter";
  }
  if (wave <= 6) {
    if (r < 0.35) return "basic";
    if (r < 0.65) return "advanced";
    if (r < 0.85) return "shooter";
    return "epic";
  }

  const lateScale = Math.min(1, (wave - 7) * 0.05);
  const shooterChance = 0.2 + lateScale * 0.08;
  const epicChance = 0.22 + lateScale * 0.1;
  const advancedChance = 0.35;

  if (r < shooterChance) return "shooter";
  if (r < shooterChance + epicChance) return "epic";
  if (r < shooterChance + epicChance + advancedChance) return "advanced";
  return "basic";
}

export function computeNextLevelXP(level) {
  const safeLevel = Math.max(1, Math.floor(Number(level) || 1));
  return Math.floor(100 * 1.2 ** safeLevel);
}

export function computeLevelUpStatGains(level) {
  const safeLevel = Math.max(2, Math.floor(Number(level) || 2));
  const logLvl = Math.log(safeLevel);

  return {
    healthIncrease: Math.floor(10 + logLvl * 3),
    damageIncrease: Math.floor(2 + logLvl * 0.8),
    defenseIncrease: Math.min(1, 0.2 + Math.floor(logLvl * 0.15)),
    speedIncrease: Math.min(0.1, 0.05 + logLvl * 0.01),
  };
}

export function consolidateCoinValues(totalValue, maxCoinsPerDrop = 5) {
  const safeTotal = Math.max(0, Math.floor(Number(totalValue) || 0));
  if (safeTotal === 0) return [];

  const tiers = Object.values(COIN_VALUE_TIERS).sort((a, b) => b - a);
  const smallestTier = tiers[tiers.length - 1];
  const values = [];
  let remaining = safeTotal;

  while (remaining > 0 && values.length < maxCoinsPerDrop) {
    const tier = tiers.find((t) => t <= remaining) || Math.min(remaining, smallestTier);
    values.push(tier);
    remaining -= tier;
  }

  if (remaining > 0 && values.length > 0) {
    values[values.length - 1] += remaining;
  }

  return values;
}

export function formatRunClock(elapsedMs) {
  const safeMs = Math.max(0, Math.floor(Number(elapsedMs) || 0));
  const totalSeconds = Math.floor(safeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const tenths = Math.floor((safeMs % 1000) / 100);
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}.${tenths}`;
}
