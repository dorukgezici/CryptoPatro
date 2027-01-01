import Foundation

@main struct Check {
  static func main() async throws {
    let keys = Keys(
      key: String(repeating: "A", count: 64), secret: String(repeating: "B", count: 64))
    let reading: JSON = [
      "enableReading": true, "enableWithdrawals": false, "enableSpotAndMarginTrading": false,
      "enableInternalTransfer": false, "enableMargin": false, "enableFutures": false,
      "permitsUniversalTransfer": false, "ipRestrict": true, "createTime": 1_560_000_000,
    ]
    for field in [
      "enableWithdrawals", "enableInternalTransfer", "permitsUniversalTransfer", "enableFutures",
      "enablePortfolioMarginTrading", "enableSpotAndMarginTrading", "unknown",
    ] {
      var unsafe = reading
      unsafe[field] = true
      do {
        try Binance.verifyPermissions(unsafe)
        fatalError("accepted write scope")
      } catch Issue.unsafe {}
    }
    let spot: JSON = ["asset": "BTC", "free": "0.2", "locked": "0.1"]
    var seen: [String] = []
    var incomplete = false
    let global = Binance(.global, keys) { request in
      let url = request.url!
      seen.append(url.path)
      precondition(url.host == "api.binance.com" && request.httpMethod == "GET")
      if url.path == "/api/v3/time" {
        precondition(request.allHTTPHeaderFields?["X-MBX-APIKEY"] == nil)
        return try JSONSerialization.data(withJSONObject: [
          "serverTime": Int64(Date().timeIntervalSince1970 * 1000)
        ])
      }
      precondition(request.value(forHTTPHeaderField: "X-MBX-APIKEY") == keys.key)
      precondition(url.query!.contains("signature=") && !url.query!.contains(keys.secret))
      let reply: JSON
      switch url.path {
      case "/sapi/v1/account/apiRestrictions": reply = reading
      case "/api/v3/account": reply = ["balances": [spot]]
      case "/sapi/v1/simple-earn/flexible/position":
        let second = url.query!.hasPrefix("current=2&")
        let rows: [JSON] = (second ? 100..<101 : 0..<100).map {
          [
            "asset": "BTC", "productId": "BTC\($0)", "totalAmount": "0.01",
            "cumulativeTotalRewards": "12",
          ]
        }
        reply = ["rows": incomplete ? [] : rows, "total": 101]
      case "/sapi/v1/simple-earn/locked/position":
        reply = [
          "total": 2,
          "rows": [
            ["asset": "BTC", "amount": "0.05", "positionId": 42, "status": "HOLDING"],
            ["asset": "BTC", "amount": "0.1", "positionId": 43, "status": "REDEEMING"],
          ],
        ]
      default: fatalError()
      }
      return try JSONSerialization.data(withJSONObject: reply)
    }
    let snapshot = try await global.sync()
    precondition(seen.count == 6 && snapshot.skipped == 1)
    incomplete = true
    do {
      _ = try await global.sync()
      fatalError("accepted incomplete response")
    } catch Issue.earn {}
    let tr = Binance(.tr, keys) { request in
      let url = request.url!
      precondition(url.host == "www.binance.tr" && request.httpMethod == "GET")
      if url.path == "/open/v1/common/time" {
        return try JSONSerialization.data(withJSONObject: [
          "code": 0, "timestamp": Int64(Date().timeIntervalSince1970 * 1000),
        ])
      }
      precondition(url.path == "/open/v1/account/spot")
      return try JSONSerialization.data(withJSONObject: [
        "code": 0,
        "data": ["accountAssets": [spot, ["asset": "TRY", "free": "500", "locked": "0"]]],
      ])
    }
    let local = try await tr.sync()
    let prices = Prices(rates: ["USDTTRY": 50, "BTCUSDT": 50000], date: Date())
    let rows = Row.group(snapshot.positions + local.positions, prices: prices)
    precondition(
      rows.count == 2 && rows[0].amount == Decimal(string: "1.66") && rows[1].value == 10)
    precondition(prices.rate("UNKNOWN") == nil && prices.rate("USDT") == 1)
    print("Permission, routing, pagination, incomplete sync, aggregation and TRY checks passed.")
    if CommandLine.arguments.contains("--public") {
      let quotes = try await Prices.load()
      precondition(quotes.rate("BTC") != nil && quotes.rate("TRY") != nil)
      print("Public prices loaded.")
    }
  }
}
