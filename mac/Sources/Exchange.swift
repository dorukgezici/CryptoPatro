import CryptoKit
import Foundation

enum Exchange: String, CaseIterable, Codable, Identifiable {
  case global, tr
  var id: String { rawValue }
  var name: String { self == .global ? "Binance.com" : "Binance TR" }
  var origin: String { self == .global ? "https://api.binance.com" : "https://www.binance.tr" }
  var coverage: String { self == .global ? "Spot · Flexible · Locked" : "Spot · Including TRY" }
}

enum Wallet: String, CaseIterable {
  case global = "Global Spot"
  case flexible = "Flexible Earn"
  case locked = "Locked Earn"
  case tr = "TR Spot"
  var exchange: Exchange { self == .tr ? .tr : .global }
}

struct Keys: Codable {
  let key: String
  let secret: String
  var valid: Bool {
    [key, secret].allSatisfy {
      $0.range(of: #"^[a-zA-Z0-9_-]{16,256}$"#, options: .regularExpression) != nil
    }
  }
}

struct Position {
  let coin: String
  let wallet: Wallet
  let amount: Decimal
  var inOrders: Decimal = 0
}

struct Snapshot {
  let positions: [Position]
  let date: Date
  let skipped: Int
}

enum Issue: String, Error {
  case format = "Enter the API key and matching HMAC secret. Check for spaces."
  case response = "Incomplete response. Check the exchange and refresh."
  case network = "Could not reach the exchange. Check your connection."
  case limit = "Rate limited. Automatic retries paused. Wait before refreshing."
  case access = "Access denied. Check the key, read permission, IP restrictions and account region."
  case clock = "Clock mismatch. Enable automatic date and time, then refresh."
  case unsafe =
    "Use a dedicated key with only Enable Reading checked. This key could not be verified as read-only."
  case keychain = "Keychain access failed. Unlock your login keychain and try again."
  case earn =
    "Simple Earn did not return a full snapshot. Check read access and retry. Do not enable trading."
}

typealias JSON = [String: Any]

private func decimal(_ raw: Any?) throws -> Decimal {
  guard let raw = raw as? String,
    raw.range(of: #"^\d{1,24}(\.\d{1,24})?$"#, options: .regularExpression) != nil,
    let value = Decimal(string: raw, locale: Locale(identifier: "en_US_POSIX")), !value.isNaN
  else { throw Issue.response }
  return value
}

private func asset(_ row: JSON) throws -> String {
  guard let name = row["asset"] as? String, !name.isEmpty, name.count <= 64,
    name.rangeOfCharacter(from: .controlCharacters) == nil
  else { throw Issue.response }
  return name
}

struct Binance {
  let exchange: Exchange
  let keys: Keys
  let transport: (URLRequest) async throws -> Data
  init(
    _ exchange: Exchange, _ keys: Keys,
    transport: @escaping (URLRequest) async throws -> Data = Transport.fetch
  ) {
    self.exchange = exchange
    self.keys = keys
    self.transport = transport
  }

  private func call(_ path: String, timestamp: Int64? = nil, parameters: String = "") async throws
    -> JSON
  {
    let url = exchange.origin + path
    var request: URLRequest
    if let timestamp {
      let query = parameters + "recvWindow=5000&timestamp=\(timestamp)"
      let signature = HMAC<SHA256>.authenticationCode(
        for: Data(query.utf8), using: SymmetricKey(data: Data(keys.secret.utf8))
      )
      .map { String(format: "%02x", $0) }.joined()
      request = URLRequest(url: URL(string: url + "?" + query + "&signature=" + signature)!)
      request.setValue(keys.key, forHTTPHeaderField: "X-MBX-APIKEY")
    } else {
      request = URLRequest(url: URL(string: url)!)
    }
    let bytes = try await transport(request)
    guard let obj = try? JSONSerialization.jsonObject(with: bytes) as? JSON else {
      throw Issue.response
    }
    if let code = obj["code"] as? Int, code != 0 {
      throw code == -1021 ? Issue.clock : Issue.access
    }
    if exchange == .tr && obj["code"] as? Int != 0 { throw Issue.response }
    return obj
  }

  static func verifyPermissions(_ obj: JSON) throws {
    guard obj["enableReading"] as? Bool == true,
      [
        "enableWithdrawals", "enableInternalTransfer", "enableSpotAndMarginTrading", "enableMargin",
        "enableFutures", "permitsUniversalTransfer",
      ].allSatisfy({ obj[$0] as? Bool == false })
    else { throw Issue.unsafe }
    for (field, value) in obj
    where ![
      "enableReading", "enableFixReadOnly", "ipRestrict", "createTime",
      "tradingAuthorityExpirationTime",
    ].contains(field) {
      guard value as? Bool == false else { throw Issue.unsafe }
    }
  }

  func sync() async throws -> Snapshot {
    guard keys.valid else { throw Issue.format }
    let clock = try await call(exchange == .global ? "/api/v3/time" : "/open/v1/common/time")
    guard let base = clock[exchange == .global ? "serverTime" : "timestamp"] as? Int64,
      abs(Double(base) - Date().timeIntervalSince1970 * 1000) < 60000
    else { throw Issue.clock }
    let start = ProcessInfo.processInfo.systemUptime
    func now() -> Int64 { base + Int64((ProcessInfo.processInfo.systemUptime - start) * 1000) }
    let spot: [JSON]?
    if exchange == .global {
      try Self.verifyPermissions(
        try await call("/sapi/v1/account/apiRestrictions", timestamp: now()))
      spot =
        try await call("/api/v3/account", timestamp: now(), parameters: "omitZeroBalances=true&")[
          "balances"] as? [JSON]
    } else {
      let result = try await call("/open/v1/account/spot", timestamp: now())
      spot = (result["data"] as? JSON)?["accountAssets"] as? [JSON]
    }
    guard let spot else { throw Issue.response }
    var positions: [Position] = []
    var skipped = 0
    var seen = Set<String>()
    for item in spot {
      let coin = try asset(item)
      guard seen.insert(coin).inserted else { throw Issue.response }
      let locked = try decimal(item["locked"])
      let quantity = try decimal(item["free"]) + locked
      if quantity > 0 {
        positions.append(
          Position(
            coin: coin, wallet: exchange == .global ? .global : .tr, amount: quantity,
            inOrders: locked))
      }
    }
    if exchange == .global {
      for wallet in [Wallet.flexible, .locked] {
        let kind = wallet == .flexible ? "flexible" : "locked"
        var ids = Set<String>()
        var expected: Int?
        for page in 1...100 {
          let result: JSON
          do {
            result = try await call(
              "/sapi/v1/simple-earn/" + kind + "/position", timestamp: now(),
              parameters: "current=\(page)&size=100&")
          } catch Issue.access { throw Issue.earn }
          guard let total = result["total"] as? Int, (0...10000).contains(total),
            expected == nil || expected == total, let rows = result["rows"] as? [JSON],
            rows.count == min(100, total - ids.count)
          else { throw Issue.earn }
          expected = total
          for row in rows {
            let id = row[wallet == .flexible ? "productId" : "positionId"]
            guard let key = id as? String ?? (id as? NSNumber)?.stringValue, !key.isEmpty,
              ids.insert(key).inserted
            else { throw Issue.earn }
            let quantity = try decimal(row[wallet == .flexible ? "totalAmount" : "amount"])
            if quantity == 0 { continue }
            if wallet == .locked && row["status"] as? String != "HOLDING" {
              skipped += 1
              continue
            }
            positions.append(Position(coin: try asset(row), wallet: wallet, amount: quantity))
          }
          if ids.count == total { break }
        }
      }
    }
    return Snapshot(positions: positions, date: Date(), skipped: skipped)
  }
}

// Use an ephemeral session without cookies, HTTP cache, URL credentials or redirects.
final class Transport: NSObject, URLSessionTaskDelegate, Sendable {
  func urlSession(
    _ session: URLSession, task: URLSessionTask,
    willPerformHTTPRedirection response: HTTPURLResponse,
    newRequest request: URLRequest, completionHandler: @escaping @Sendable (URLRequest?) -> Void
  ) {
    completionHandler(nil)
  }

  static func fetch(_ request: URLRequest) async throws -> Data {
    let cfg = URLSessionConfiguration.ephemeral
    cfg.urlCache = nil
    cfg.httpCookieStorage = nil
    cfg.urlCredentialStorage = nil
    cfg.timeoutIntervalForRequest = 15
    cfg.timeoutIntervalForResource = 25
    let session = URLSession(configuration: cfg, delegate: Transport(), delegateQueue: nil)
    defer { session.invalidateAndCancel() }
    let (data, response) = try await session.data(for: request)
    guard let http = response as? HTTPURLResponse else { throw Issue.network }
    switch http.statusCode {
    case 200: return data
    case 418, 429: throw Issue.limit
    case 400...499:
      if let obj = try? JSONSerialization.jsonObject(with: data) as? JSON,
        obj["code"] as? Int == -1021
      {
        throw Issue.clock
      }
      throw Issue.access
    default: throw Issue.network
    }
  }
}

struct Prices {
  let rates: [String: Decimal]
  let date: Date
  func rate(_ coin: String) -> Decimal? {
    if coin == "USDT" { return 1 }
    if let direct = rates[coin + "USDT"] { return direct }
    if let inverse = rates["USDT" + coin] { return 1 / inverse }
    for bridge in ["BTC", "USDC", "BNB"] {
      if let first = rates[coin + bridge], let second = rates[bridge + "USDT"] {
        return first * second
      }
    }
    return nil
  }
  static func load() async throws -> Prices {
    // Fetch the same public market list regardless of the account's contents.
    let url = URL(string: "https://api.binance.com/api/v3/ticker/24hr?type=MINI")!
    let bytes = try await Transport.fetch(URLRequest(url: url))
    guard let rows = try JSONSerialization.jsonObject(with: bytes) as? [JSON] else {
      throw Issue.response
    }
    var rates: [String: Decimal] = [:]
    let current = Date()
    for row in rows {
      guard let symbol = row["symbol"] as? String, let count = row["count"] as? Int, count > 0,
        let close = row["closeTime"] as? Double,
        abs(current.timeIntervalSince1970 - close / 1000) < 900,
        let price = try? decimal(row["lastPrice"]), price > 0
      else { continue }
      rates[symbol] = price
    }
    guard rates["BTCUSDT"] != nil else { throw Issue.response }
    return Prices(rates: rates, date: current)
  }
}
