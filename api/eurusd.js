// ==========================================
// SECURE EURUSD API
// ==========================================

export default async function handler(req, res) {

  try {

    const interval =
      req.query.interval || "15min";

    const allowedIntervals = [
      "5min",
      "15min",
      "1h",
      "4h"
    ];

    if (!allowedIntervals.includes(interval)) {

      return res.status(400).json({
        error: "Invalid timeframe"
      });

    }

    const url =
      `https://api.twelvedata.com/time_series` +
      `?symbol=EUR/USD` +
      `&interval=${interval}` +
      `&outputsize=200` +
      `&apikey=${process.env.TWELVE_DATA_API_KEY}`;

    const response =
      await fetch(url);

    const data =
      await response.json();

    if (!response.ok || data.status === "error") {

      return res.status(500).json({
        error:
          data.message ||
          "Unable to retrieve EURUSD data"
      });

    }

    if (!data.values) {

      return res.status(500).json({
        error: "No EURUSD data returned"
      });

    }

    const candles =
      data.values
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

    return res.status(200).json({

      symbol: "EURUSD",
      interval,
      candles

    });

  } catch (error) {

    console.error(error);

    return res.status(500).json({
      error: "Market data server error"
    });

  }

}