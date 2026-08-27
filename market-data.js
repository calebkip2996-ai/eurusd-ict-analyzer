// ==========================================
// EURUSD MARKET DATA CLIENT
// ==========================================

async function getEURUSDCandles(
  interval = "15min"
) {

  const response =
    await fetch(
      `/api/eurusd?interval=${interval}`
    );

  if (!response.ok) {

    const error =
      await response.json().catch(() => ({}));

    throw new Error(
      error.error ||
      "Unable to load EURUSD data"
    );

  }

  const data =
    await response.json();

  if (!data.candles) {

    throw new Error(
      "No EURUSD candles returned"
    );

  }

  return data.candles;

}


// ==========================================
// CONVERT WEBSITE TIMEFRAME
// ==========================================

function convertTimeframe(timeframe) {

  switch (timeframe) {

    case "5M":
      return "5min";

    case "15M":
      return "15min";

    case "1H":
      return "1h";

    case "4H":
      return "4h";

    default:
      return "15min";

  }

}


// ==========================================
// LOAD EURUSD
// ==========================================

async function loadEURUSD() {

  try {

    const interval =
      convertTimeframe(currentTimeframe);

    const candles =
      await getEURUSDCandles(interval);

    console.log(
      `EURUSD ${currentTimeframe}: ${candles.length} candles`
    );

    return candles;

  } catch (error) {

    console.error(
      "EURUSD error:",
      error.message
    );

    return [];

  }

}