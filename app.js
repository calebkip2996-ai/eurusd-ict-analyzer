// ==========================================
// EURUSD ICT ANALYZER
// Core analysis engine
// ==========================================

let currentTimeframe = "15M";

// ------------------------------------------
// TIMEFRAME BUTTONS
// ------------------------------------------

const timeframeButtons = document.querySelectorAll(".timeframes button");

timeframeButtons.forEach(button => {

  button.addEventListener("click", () => {

    timeframeButtons.forEach(btn => {
      btn.classList.remove("active");
    });

    button.classList.add("active");

    currentTimeframe = button.textContent;

    updateChartTitle();
  });

});


// ------------------------------------------
// UPDATE CHART TITLE
// ------------------------------------------

function updateChartTitle() {

  const chartTitle = document.querySelector(".chart h3");

  if (!chartTitle) return;

  chartTitle.textContent = `EURUSD ${currentTimeframe}`;
}


// ==========================================
// ICT MARKET STRUCTURE FUNCTIONS
// ==========================================


// Candle format:
//
// {
//   time: 123456789,
//   open: 1.1700,
//   high: 1.1720,
//   low: 1.1680,
//   close: 1.1710
// }


// ------------------------------------------
// SWING HIGH
// ------------------------------------------

function isSwingHigh(candles, index, strength = 2) {

  if (
    index < strength ||
    index >= candles.length - strength
  ) {
    return false;
  }

  const high = candles[index].high;

  for (let i = 1; i <= strength; i++) {

    if (
      candles[index - i].high >= high ||
      candles[index + i].high >= high
    ) {
      return false;
    }

  }

  return true;
}


// ------------------------------------------
// SWING LOW
// ------------------------------------------

function isSwingLow(candles, index, strength = 2) {

  if (
    index < strength ||
    index >= candles.length - strength
  ) {
    return false;
  }

  const low = candles[index].low;

  for (let i = 1; i <= strength; i++) {

    if (
      candles[index - i].low <= low ||
      candles[index + i].low <= low
    ) {
      return false;
    }

  }

  return true;
}


// ------------------------------------------
// FIND SWINGS
// ------------------------------------------

function findSwingPoints(candles) {

  const highs = [];
  const lows = [];

  for (let i = 2; i < candles.length - 2; i++) {

    if (isSwingHigh(candles, i)) {
      highs.push({
        index: i,
        price: candles[i].high
      });
    }

    if (isSwingLow(candles, i)) {
      lows.push({
        index: i,
        price: candles[i].low
      });
    }

  }

  return {
    highs,
    lows
  };
}


// ==========================================
// LIQUIDITY
// ==========================================


// Find equal highs / equal lows.
// These are potential liquidity pools.
//
// IMPORTANT:
// These are candidates, NOT automatic trade signals.


function findLiquidity(candles, tolerance = 0.00015) {

  const swings = findSwingPoints(candles);

  const buySideLiquidity = [];
  const sellSideLiquidity = [];


  // Equal highs = potential buy-side liquidity

  for (let i = 0; i < swings.highs.length; i++) {

    for (let j = i + 1; j < swings.highs.length; j++) {

      const a = swings.highs[i];
      const b = swings.highs[j];

      if (Math.abs(a.price - b.price) <= tolerance) {

        buySideLiquidity.push({
          price: (a.price + b.price) / 2,
          firstIndex: a.index,
          secondIndex: b.index
        });

      }

    }

  }


  // Equal lows = potential sell-side liquidity

  for (let i = 0; i < swings.lows.length; i++) {

    for (let j = i + 1; j < swings.lows.length; j++) {

      const a = swings.lows[i];
      const b = swings.lows[j];

      if (Math.abs(a.price - b.price) <= tolerance) {

        sellSideLiquidity.push({
          price: (a.price + b.price) / 2,
          firstIndex: a.index,
          secondIndex: b.index
        });

      }

    }

  }


  return {
    buySideLiquidity,
    sellSideLiquidity
  };
}


// ==========================================
// LIQUIDITY SWEEP
// ==========================================


// Buy-side sweep:
// Price trades above liquidity and closes back below it.
//
// Sell-side sweep:
// Price trades below liquidity and closes back above it.


function detectLiquiditySweep(candles, liquidityLevel) {

  if (!liquidityLevel || candles.length === 0) {
    return null;
  }

  for (let i = 0; i < candles.length; i++) {

    const candle = candles[i];


    // Buy-side liquidity sweep

    if (
      candle.high > liquidityLevel &&
      candle.close < liquidityLevel
    ) {

      return {
        type: "BUY_SIDE_SWEEP",
        index: i,
        price: liquidityLevel
      };

    }


    // Sell-side liquidity sweep

    if (
      candle.low < liquidityLevel &&
      candle.close > liquidityLevel
    ) {

      return {
        type: "SELL_SIDE_SWEEP",
        index: i,
        price: liquidityLevel
      };

    }

  }

  return null;
}


// ==========================================
// DISPLACEMENT
// ==========================================


// Displacement is treated as an unusually large
// directional candle compared with recent candles.
//
// This is intentionally objective rather than
// relying on visual judgement.


function detectDisplacement(candles, index) {

  if (index < 10) {
    return null;
  }

  const candle = candles[index];

  const body =
    Math.abs(candle.close - candle.open);

  const recentBodies = [];

  for (let i = index - 10; i < index; i++) {

    recentBodies.push(
      Math.abs(
        candles[i].close -
        candles[i].open
      )
    );

  }

  const averageBody =
    recentBodies.reduce(
      (sum, value) => sum + value,
      0
    ) / recentBodies.length;


  if (averageBody === 0) {
    return null;
  }


  // Require body to be at least 1.5x
  // recent average.

  if (body < averageBody * 1.5) {
    return null;
  }


  if (candle.close > candle.open) {

    return {
      direction: "BULLISH",
      index,
      strength: body / averageBody
    };

  }


  if (candle.close < candle.open) {

    return {
      direction: "BEARISH",
      index,
      strength: body / averageBody
    };

  }

  return null;
}


// ==========================================
// FAIR VALUE GAP
// ==========================================


function findFVG(candles) {

  const fvgs = [];

  for (let i = 2; i < candles.length; i++) {

    const first = candles[i - 2];
    const middle = candles[i - 1];
    const third = candles[i];


    // Bullish FVG

    if (third.low > first.high) {

      fvgs.push({
        type: "BULLISH",
        index: i,
        top: third.low,
        bottom: first.high,
        size: third.low - first.high
      });

    }


    // Bearish FVG

    if (third.high < first.low) {

      fvgs.push({
        type: "BEARISH",
        index: i,
        top: first.low,
        bottom: third.high,
        size: first.low - third.high
      });

    }

  }

  return fvgs;
}


// ==========================================
// MARKET STRUCTURE SHIFT
// ==========================================


function detectMSS(candles, sweep) {

  if (!sweep) {
    return null;
  }

  const start = sweep.index + 1;

  if (start >= candles.length) {
    return null;
  }


  const swings = findSwingPoints(candles);

  const previousHighs =
    swings.highs.filter(
      x => x.index <= sweep.index
    );

  const previousLows =
    swings.lows.filter(
      x => x.index <= sweep.index
    );


  // After sell-side sweep,
  // bullish MSS requires price to break
  // a previous swing high.

  if (
    sweep.type === "SELL_SIDE_SWEEP" &&
    previousHighs.length > 0
  ) {

    const structure =
      previousHighs[previousHighs.length - 1];

    for (let i = start; i < candles.length; i++) {

      if (candles[i].close > structure.price) {

        return {
          direction: "BULLISH",
          index: i,
          brokenLevel: structure.price
        };

      }

    }

  }


  // After buy-side sweep,
  // bearish MSS requires price to break
  // a previous swing low.

  if (
    sweep.type === "BUY_SIDE_SWEEP" &&
    previousLows.length > 0
  ) {

    const structure =
      previousLows[previousLows.length - 1];

    for (let i = start; i < candles.length; i++) {

      if (candles[i].close < structure.price) {

        return {
          direction: "BEARISH",
          index: i,
          brokenLevel: structure.price
        };

      }

    }

  }

  return null;
}


// ==========================================
// PREMIUM / DISCOUNT
// ==========================================


function premiumDiscount(high, low, price) {

  const equilibrium =
    low + (high - low) / 2;


  if (price > equilibrium) {
    return "PREMIUM";
  }

  if (price < equilibrium) {
    return "DISCOUNT";
  }

  return "EQUILIBRIUM";
}


// ==========================================
// ICT SETUP SCORE
// ==========================================


function calculateSetupScore(setup) {

  let score = 0;


  if (setup.liquiditySweep) {
    score += 2;
  }

  if (setup.displacement) {
    score += 2;
  }

  if (setup.mss) {
    score += 2;
  }

  if (setup.fvg) {
    score += 2;
  }

  if (setup.premiumDiscount) {
    score += 1;
  }

  if (setup.session) {
    score += 1;
  }


  return Math.min(score, 10);
}


// ==========================================
// MAIN ICT ANALYZER
// ==========================================


function analyzeEURUSD(candles) {

  if (!candles || candles.length < 30) {

    return {
      signal: "WAIT",
      score: 0,
      reason: "Not enough EURUSD candles."
    };

  }


  const liquidity =
    findLiquidity(candles);


  let bestSetup = null;


  // Check potential sell-side sweeps

  for (
    const pool of liquidity.sellSideLiquidity
  ) {

    const sweep =
      detectLiquiditySweep(
        candles,
        pool.price
      );

    if (!sweep) continue;


    const mss =
      detectMSS(candles, sweep);

    if (!mss) continue;


    const displacement =
      detectDisplacement(
        candles,
        mss.index
      );


    const fvgs =
      findFVG(candles);


    const fvg =
      fvgs.find(
        item =>
          item.index >= sweep.index &&
          item.index <= mss.index + 3 &&
          item.type === "BULLISH"
      );


    const latest =
      candles[candles.length - 1];


    const high =
      Math.max(...candles.map(c => c.high));

    const low =
      Math.min(...candles.map(c => c.low));


    const pd =
      premiumDiscount(
        high,
        low,
        latest.close
      );


    const setup = {

      direction: "BUY",

      liquiditySweep: sweep,

      displacement,

      mss,

      fvg,

      premiumDiscount: pd,

      session: true

    };


    setup.score =
      calculateSetupScore(setup);


    if (
      !bestSetup ||
      setup.score > bestSetup.score
    ) {

      bestSetup = setup;

    }

  }


  // Check potential buy-side sweeps

  for (
    const pool of liquidity.buySideLiquidity
  ) {

    const sweep =
      detectLiquiditySweep(
        candles,
        pool.price
      );

    if (!sweep) continue;


    const mss =
      detectMSS(candles, sweep);

    if (!mss) continue;


    const displacement =
      detectDisplacement(
        candles,
        mss.index
      );


    const fvgs =
      findFVG(candles);


    const fvg =
      fvgs.find(
        item =>
          item.index >= sweep.index &&
          item.index <= mss.index + 3 &&
          item.type === "BEARISH"
      );


    const latest =
      candles[candles.length - 1];


    const high =
      Math.max(...candles.map(c => c.high));

    const low =
      Math.min(...candles.map(c => c.low));


    const pd =
      premiumDiscount(
        high,
        low,
        latest.close
      );


    const setup = {

      direction: "SELL",

      liquiditySweep: sweep,

      displacement,

      mss,

      fvg,

      premiumDiscount: pd,

      session: true

    };


    setup.score =
      calculateSetupScore(setup);


    if (
      !bestSetup ||
      setup.score > bestSetup.score
    ) {

      bestSetup = setup;

    }

  }


  if (!bestSetup) {

    return {

      signal: "WAIT",

      score: 0,

      reason:
        "No complete ICT liquidity → displacement → MSS → FVG setup."

    };

  }


  return {

    signal:
      bestSetup.score >= 8
        ? bestSetup.direction
        : "WAIT",

    score:
      bestSetup.score,

    setup:
      bestSetup

  };

}


// ==========================================
// CURRENT STATUS
// ==========================================

console.log(
  "EURUSD ICT Analyzer loaded."
);

console.log(
  "Timeframe:",
  currentTimeframe
);