# OMIE

OMIE Spain-Portugal electricity prices: current, min/max and next-day price.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **OMIE** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

- **Price zone**: Spain or Portugal (the two prices differ when the interconnection is saturated).
- **Refresh interval**: how often the price is read (one minute minimum, 60 s by default).
- **Test the OMIE connection** button: reads the current price to check that the service answers.

The prices come from the public files of the OMIE day-ahead market: no account, no API key. The service is cloud-only and concerns Spain and Portugal.

## Usage

Discover the **OMIE electricity price** device in Gladys. Its features, all in €/kWh, are: current price, next period price, today's lowest, highest and average prices, and tomorrow's lowest and highest prices (available once OMIE publishes them, around 13:00 Madrid time). History is kept for charts.

### Scenes and dashboards

- Trigger **New price period**: fired when a new period starts (every 15 or 60 minutes). Filter on the price level (cheapest of the day, below average, above average, most expensive of the day); variables: price, next price, lowest and highest price of the day.
- Trigger **Tomorrow's prices published**: fired once OMIE publishes the next day; variables: lowest, highest and average price.
- Scene action **Refresh OMIE prices**: downloads the prices again; outputs: current, lowest, highest and average price, level, tomorrow's prices available.
- Dashboard widget **OMIE prices**: current price, level, cheapest and dearest periods, tomorrow's range, price chart and a refresh button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-omie/issues).
