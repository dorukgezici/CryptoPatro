import Security
import SwiftUI

enum Vault {
  private static func query(_ exchange: Exchange) -> [String: Any] {
    [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: "me.gezici.cryptopatro.local.binance.v1",
      kSecAttrAccount as String: exchange.rawValue,
      kSecAttrSynchronizable as String: false,
    ]
  }
  static func read(_ exchange: Exchange) throws -> Keys? {
    var request = query(exchange)
    request[kSecReturnData as String] = true
    var item: CFTypeRef?
    let status = SecItemCopyMatching(request as CFDictionary, &item)
    if status == errSecItemNotFound { return nil }
    guard status == errSecSuccess, let data = item as? Data,
      let keys = try? JSONDecoder().decode(Keys.self, from: data)
    else { throw Issue.keychain }
    return keys
  }
  static func save(_ keys: Keys, for exchange: Exchange) throws {
    var item = query(exchange)
    let data = try JSONEncoder().encode(keys)
    item[kSecValueData as String] = data
    item[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
    item[kSecAttrLabel as String] = "CryptoPatro · " + exchange.name + " read-only"
    let status = SecItemAdd(item as CFDictionary, nil)
    if status == errSecDuplicateItem {
      guard
        SecItemUpdate(
          query(exchange) as CFDictionary, [kSecValueData as String: data] as CFDictionary)
          == errSecSuccess
      else { throw Issue.keychain }
    } else if status != errSecSuccess {
      throw Issue.keychain
    }
  }
  static func remove(_ exchange: Exchange) throws {
    let status = SecItemDelete(query(exchange) as CFDictionary)
    guard status == errSecSuccess || status == errSecItemNotFound else { throw Issue.keychain }
  }
}

struct Row: Identifiable {
  let id: String
  let amount: Decimal
  let price: Decimal?
  let sources: [Position]
  var value: Decimal? { price.map { $0 * amount } }
  static func group(_ positions: [Position], prices: Prices?) -> [Row] {
    Dictionary(grouping: positions, by: \.coin).map { coin, items in
      Row(
        id: coin, amount: items.reduce(0) { $0 + $1.amount }, price: prices?.rate(coin),
        sources: items)
    }.sorted { a, b in
      let x = a.value ?? -1
      let y = b.value ?? -1
      return x == y ? a.id < b.id : x > y
    }
  }
}

@MainActor final class Tracker: ObservableObject {
  @Published var snapshots: [Exchange: Snapshot] = [:]
  @Published var errors: [Exchange: Issue] = [:]
  @Published var saved = Set<Exchange>()
  @Published var busy = false
  @Published var prices: Prices?
  @Published var quotesFailed = false
  @Published var hidden = false
  private var paused = Set<Exchange>()
  private var quotePaused = false

  var positions: [Position] { Exchange.allCases.flatMap { snapshots[$0]?.positions ?? [] } }
  var skipped: Int { snapshots.values.reduce(0) { $0 + $1.skipped } }

  func sync(automatic: Bool = false, connect: Exchange? = nil, newKeys: Keys? = nil) async -> Issue?
  {
    guard !busy else { return .network }
    busy = true
    defer { busy = false }
    for exchange in Exchange.allCases {
      if let connect, connect != exchange { continue }
      if automatic && paused.contains(exchange) { continue }
      do {
        guard let keys = try newKeys ?? Vault.read(exchange) else {
          saved.remove(exchange)
          snapshots[exchange] = nil
          errors[exchange] = nil
          continue
        }
        if newKeys == nil { saved.insert(exchange) }
        let snapshot = try await Binance(exchange, keys).sync()
        if newKeys != nil { try Vault.save(keys, for: exchange) }
        snapshots[exchange] = snapshot
        saved.insert(exchange)
        errors[exchange] = nil
        paused.remove(exchange)
      } catch {
        let issue = error as? Issue ?? .network
        if connect != nil { return issue }
        if [.unsafe, .access, .limit, .keychain, .earn, .format].contains(issue) {
          paused.insert(exchange)
        }
        errors[exchange] = issue
      }
    }
    guard !snapshots.isEmpty else { return nil }
    if automatic && quotePaused { return nil }
    do {
      prices = try await Prices.load()
      quotesFailed = false
      quotePaused = false
    } catch {
      if (error as? Issue) == .limit { quotePaused = true }
      quotesFailed = true
      prices = nil
    }
    return nil
  }
  func disconnect(_ exchange: Exchange) {
    guard !busy else { return }
    do {
      try Vault.remove(exchange)
      saved.remove(exchange)
      paused.remove(exchange)
      snapshots[exchange] = nil
      errors[exchange] = nil
      if snapshots.isEmpty {
        prices = nil
        quotesFailed = false
      }
    } catch { errors[exchange] = .keychain }
  }
}
