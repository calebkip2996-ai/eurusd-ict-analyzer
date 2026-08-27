// ==========================================
// EURUSD MARKET DATA
// Twelve Data connection
// ==========================================

const MARKET_API_URL =
  "https://api.twelvedata.com/time_series";


// ------------------------------------------
// GET EURUSD CANDLES
// ------------------------------------------

async function getEURUSDCandles(
  interval = "15min",
  outputsize = 200
) {

  const API_KEY = window.TWELVE_DATA_API_KEY;

  if (!API_KEY) {

    throw new Error(
      "Twelve Data API key has not been configured."
    );

  }


  const url =
    `${MARKET_API_URL}?` +
    `symbol=EUR/USD` +
    `interval=${interval}` +
    `outputsize=${outputsize}` +
    `apikey=${API_KEY}`;


  const response =
    await fetch(url);


  if (!response.ok) {

    throw new Error(
      `Market data request failed: ${response.status}`
    );

  }


  const data =
    await response.json();


  if (data.status === "error") {

    throw new Error(
      data.message || "Twelve Data returned an error."
    );

  }


  if (!data.values) {

    throw new Error(
      "No EURUSD candle data returned."
    );

  }


  return data.values
    .map(candle => ({

      time:
        new Date(candle.datetime).getTime(),

      open:
        Number(candle.open),

      high:
        Number(candle.high),

      low:
        Number(candle.low),

      close:
        Number(candle.close),

      volume:
        Number(candle.volume || 0)

    }))
    .reverse();

}


// ------------------------------------------
// TIMEFRAME CONVERSION
// ------------------------------------------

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


// ------------------------------------------
// LOAD CURRENT TIMEFRAME
// ------------------------------------------

async function loadEURUSD() {

  try {

    const interval =
      convertTimeframe(currentTimeframe);

    const candles =
      await getEURUSDCandles(
        interval,
        200
      );


    console.log(
      `Loaded ${candles.length} EURUSD candles`
    );


    return candles;

  } catch (error) {

    console.error(
      "EURUSD data error:",
      error.message
    );

    return [];

  }

} 