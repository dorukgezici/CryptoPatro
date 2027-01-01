import SwiftUI

let flame = Color(red: 1, green: 0.45, blue: 0.18)
let panel = Color(white: 0.085)
let edge = Color.white.opacity(0.1)

@main struct CryptoPatro: App {
  @StateObject private var model = Tracker()
  var body: some Scene {
    Window("CryptoPatro · Personal", id: "tracker") {
      Dashboard().environmentObject(model)
        .preferredColorScheme(.dark)
        .tint(flame)
        .frame(minWidth: 820, minHeight: 625)
        .task {
          _ = await model.sync()
          while !Task.isCancelled {
            do { try await Task.sleep(for: .seconds(300)) } catch { break }
            if !model.saved.isEmpty { _ = await model.sync(automatic: true) }
          }
        }
    }.defaultSize(width: 965, height: 745).windowResizability(.contentMinSize)
  }
}

struct Action: ButtonStyle {
  var primary = true
  func makeBody(configuration: Configuration) -> some View {
    configuration.label.font(.system(size: 13, weight: .semibold))
      .foregroundStyle(primary ? Color.black : Color.white)
      .padding(.horizontal, 16).frame(height: 36)
      .background(
        primary ? flame : Color.white.opacity(0.09), in: RoundedRectangle(cornerRadius: 10)
      )
      .opacity(configuration.isPressed ? 0.6 : 1)
  }
}

extension View {
  func surface() -> some View {
    self.padding(18).background(panel, in: RoundedRectangle(cornerRadius: 16))
      .overlay(RoundedRectangle(cornerRadius: 16).stroke(edge))
  }
}
func valueText(_ value: Decimal?, hidden: Bool) -> String {
  if hidden { return "••••••" }
  guard let value else { return "Unpriced" }
  if value > 0 && value < 0.01 { return "<0.01" }
  return value.formatted(.number.precision(.fractionLength(2)))
}
func amountText(_ value: Decimal) -> String {
  value.formatted(.number.precision(.fractionLength(0...24)))
}

struct Dashboard: View {
  @EnvironmentObject var model: Tracker
  @State private var setup: Exchange?
  @State private var removing: Exchange?
  @State private var filter: Wallet?
  @State private var search = ""
  @State private var expanded = Set<String>()
  var rows: [Row] {
    Row.group(model.positions.filter { filter == nil || $0.wallet == filter }, prices: model.prices)
  }
  var body: some View {
    VStack(spacing: 0) {
      HStack(spacing: 10) {
        Image(systemName: "sun.horizon.fill").font(.title).foregroundStyle(flame)
        Text("CryptoPatro").font(.system(size: 21, weight: .bold))
        Spacer()
        Label("Only on this Mac", systemImage: "lock.fill").foregroundStyle(.secondary)
        Button {
          model.hidden.toggle()
        } label: {
          Image(systemName: model.hidden ? "eye.slash" : "eye").frame(width: 28, height: 30)
        }.buttonStyle(.plain).help("Show or hide balances")
        Button {
          Task { _ = await model.sync() }
        } label: {
          Label(model.busy ? "Syncing…" : "Sync now", systemImage: "arrow.triangle.2.circlepath")
        }.buttonStyle(Action(primary: false)).disabled(
          model.busy || (model.saved.isEmpty && model.errors.isEmpty))
      }.padding(.horizontal, 26).padding(.vertical, 15)
      Divider()
      ScrollView {
        VStack(alignment: .leading, spacing: 18) {
          hero
          HStack(alignment: .top, spacing: 14) {
            ForEach(Exchange.allCases) { exchange in card(exchange) }
          }
          if !model.errors.isEmpty {
            Text("Sync incomplete. Prior balances, if available, are shown with their last update.")
              .foregroundStyle(.yellow)
          }
          if model.quotesFailed {
            Text("Prices unavailable. Quantities are still shown. Refresh later.").foregroundStyle(
              .yellow)
          }
          if model.skipped > 0 {
            Text(
              "\(model.skipped) locked positions outside HOLDING status excluded. Check redemptions in Binance."
            ).foregroundStyle(.yellow)
          }
          if model.snapshots.isEmpty {
            VStack(alignment: .leading, spacing: 14) {
              Label("Your private workspace", systemImage: "lock.shield").font(.title3.bold())
              Text(
                "Connect either exchange to start. Add the other when you’re ready. Use a separate key with only reading enabled for each one."
              ).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
              Divider()
              Label(
                "Keys in Mac Keychain     ·     Balances in memory     ·     Refresh every 5 minutes while open",
                systemImage: "checkmark.circle.fill"
              ).foregroundStyle(.secondary)
            }.frame(maxWidth: .infinity, alignment: .leading).surface()
          } else {
            holdings
          }
        }.padding(24)
      }
    }.background(Color(white: 0.04))
      .sheet(item: $setup) { exchange in Connect(exchange: exchange).environmentObject(model) }
      .alert(
        "Disconnect \(removing?.name ?? "")?",
        isPresented: Binding(get: { removing != nil }, set: { if !$0 { removing = nil } }),
        presenting: removing
      ) { exchange in
        Button("Cancel", role: .cancel) {}
        Button("Disconnect", role: .destructive) {
          model.disconnect(exchange)
          filter = nil
        }
      } message: { _ in
        Text(
          "Removes the saved key from this Mac and clears these balances. Revoke the API key separately on the exchange."
        )
      }
  }

  var hero: some View {
    let all = Row.group(model.positions, prices: model.prices)
    let priced = all.compactMap(\.value)
    let missing = all.count - priced.count
    return ZStack(alignment: .leading) {
      if let art = Bundle.main.url(forResource: "horizon", withExtension: "webp"),
        let image = NSImage(contentsOf: art)
      {
        GeometryReader { geo in
          Image(nsImage: image).resizable().scaledToFill().frame(
            width: geo.size.width, height: geo.size.height, alignment: .center
          ).clipped()
        }
      }
      LinearGradient(
        colors: [.black.opacity(0.85), .black.opacity(0.6), .clear], startPoint: .leading,
        endPoint: .trailing)
      VStack(alignment: .leading, spacing: 10) {
        Text("PERSONAL   /   \(NSUserName().uppercased())").font(
          .system(size: 11, weight: .bold, design: .monospaced)
        ).tracking(1.6).foregroundStyle(flame)
        if model.snapshots.isEmpty {
          Text("Your exchanges, together.").font(.system(size: 32, weight: .bold))
          Text("Track Spot and Simple Earn privately on this Mac.").foregroundStyle(
            Color(white: 0.84))
        } else {
          Text(
            missing > 0 || !model.errors.isEmpty || model.skipped > 0
              ? "Estimated subtotal · Priced assets" : "Estimated value · Connected wallets")
          Text(
            (priced.isEmpty && !all.isEmpty
              ? "Unavailable" : valueText(priced.reduce(0, +), hidden: model.hidden) + " USDT")
          ).font(.system(size: 32, weight: .bold)).monospacedDigit()
          Text(
            "\(all.count) assets   ·   \(missing) unpriced   ·   \(model.snapshots.count) of 2 exchanges"
          ).foregroundStyle(Color(white: 0.8))
        }
      }.padding(26)
    }.frame(maxWidth: .infinity, alignment: .leading).frame(height: 178).background(panel)
      .clipShape(RoundedRectangle(cornerRadius: 18)).overlay(
        RoundedRectangle(cornerRadius: 18).stroke(edge))
  }

  func card(_ exchange: Exchange) -> some View {
    let saved = model.saved.contains(exchange)
    let snap = model.snapshots[exchange]
    return VStack(alignment: .leading, spacing: 11) {
      HStack {
        Image(systemName: "diamond.fill").foregroundStyle(Color.yellow)
        Text(exchange.name).font(.system(size: 17, weight: .semibold))
        Spacer()
        if saved {
          Menu {
            Button("Replace key") { setup = exchange }
            Button("Disconnect", role: .destructive) { removing = exchange }
          } label: {
            Image(systemName: "ellipsis")
          }.menuStyle(.borderlessButton).fixedSize().disabled(model.busy)
        }
      }
      Text(exchange.coverage).foregroundStyle(.secondary)
      if let snap {
        ForEach(Wallet.allCases.filter { $0.exchange == exchange }, id: \.self) { wallet in
          let group = Row.group(snap.positions.filter { $0.wallet == wallet }, prices: model.prices)
          let values = group.compactMap(\.value)
          HStack {
            Text(wallet.rawValue)
            Spacer()
            Text(
              values.isEmpty && !group.isEmpty
                ? "Unpriced"
                : valueText(values.reduce(0, +), hidden: model.hidden) + " USDT"
                  + (values.count < group.count ? " *" : "")
            ).monospacedDigit()
          }
        }
        Text("Updated " + snap.date.formatted(date: .abbreviated, time: .shortened)).font(.caption)
          .foregroundStyle(.secondary)
      }
      if let issue = model.errors[exchange] {
        Text(issue.rawValue).foregroundStyle(.yellow).fixedSize(horizontal: false, vertical: true)
      }
      if !saved {
        Button {
          setup = exchange
        } label: {
          Label("Connect " + exchange.name, systemImage: "plus")
        }
        .buttonStyle(Action(primary: exchange == .global)).disabled(model.busy)
      }
    }.frame(maxWidth: .infinity, alignment: .leading).surface()
  }

  var holdings: some View {
    let matching = rows.filter { search.isEmpty || $0.id.localizedCaseInsensitiveContains(search) }
    return VStack(alignment: .leading, spacing: 13) {
      HStack {
        Text("Holdings").font(.title3.bold())
        Spacer()
        Picker("Wallet", selection: $filter) {
          Text("All wallets").tag(nil as Wallet?)
          ForEach(Wallet.allCases, id: \.self) { w in Text(w.rawValue).tag(Optional(w)) }
        }.labelsHidden().frame(width: 155)
        TextField("Search assets", text: $search).textFieldStyle(.roundedBorder).frame(width: 150)
      }
      if let prices = model.prices {
        Text(
          "Binance.com estimates in USDT at "
            + prices.date.formatted(date: .omitted, time: .standard)
            + ". Unpriced assets are excluded from totals."
        ).font(.caption).foregroundStyle(.secondary)
      }
      if matching.isEmpty { Text("No balances for this selection.").foregroundStyle(.secondary) }
      ForEach(matching) { row in
        Divider()
        Button {
          if !expanded.insert(row.id).inserted { expanded.remove(row.id) }
        } label: {
          HStack {
            Image(systemName: expanded.contains(row.id) ? "chevron.down" : "chevron.right")
              .foregroundStyle(.secondary).frame(width: 14)
            Text(row.id).bold().frame(width: 116, alignment: .leading)
            Text(model.hidden ? "••••" : amountText(row.amount)).foregroundStyle(.secondary)
            Spacer()
            Text(valueText(row.value, hidden: model.hidden) + (row.value == nil ? "" : " USDT"))
              .bold()
          }.monospacedDigit().contentShape(Rectangle())
        }.buttonStyle(.plain)
        if expanded.contains(row.id) {
          ForEach(Array(row.sources.enumerated()), id: \.offset) { _, position in
            HStack {
              Text(position.wallet.rawValue)
              Spacer()
              if !model.hidden && position.inOrders > 0 {
                Text(amountText(position.inOrders) + " in orders ·")
              }
              Text(model.hidden ? "••••" : amountText(position.amount))
            }.foregroundStyle(.secondary).padding(.leading, 24)
          }
        }
      }
      Divider()
      Text(
        "Spot includes open orders. Earn includes flexible balances and locked principal in HOLDING. No trading, transfers or withdrawals."
      ).font(.caption).foregroundStyle(.secondary)
    }.surface()
  }
}

struct Connect: View {
  let exchange: Exchange
  @EnvironmentObject var model: Tracker
  @Environment(\.dismiss) var dismiss
  @State private var key = ""
  @State private var secret = ""
  @State private var confirmed = false
  @State private var issue: Issue?
  @State private var submitting = false
  var body: some View {
    VStack(alignment: .leading, spacing: 16) {
      Text("READ-ONLY CONNECTION").font(.caption.bold()).tracking(1.5).foregroundStyle(flame)
      Text("Connect " + exchange.name).font(.title.bold())
      Text(
        exchange == .global
          ? "In API Management, create a system-generated HMAC key for CryptoPatro. Leave only Enable Reading checked. We verify permissions before loading Spot and Simple Earn."
          : "Create a separate HMAC API key in Binance TR with reading only. Verify permissions on Binance TR yourself. Its API does not expose a key permission check. This connection covers Spot only."
      )
      .fixedSize(horizontal: false, vertical: true)
      Link(
        "Open " + exchange.name + " ↗",
        destination: URL(
          string: exchange == .global
            ? "https://www.binance.com/en/my/settings/api-management" : "https://www.binance.tr/")!)
      VStack(alignment: .leading, spacing: 6) {
        Text("API key").fontWeight(.medium)
        SecureField("API key", text: $key)
        Text("Secret key").fontWeight(.medium).padding(.top, 6)
        SecureField("Secret key", text: $secret)
      }.textFieldStyle(.roundedBorder).controlSize(.large).disabled(submitting)
      Toggle(
        "I enabled reading only. Trading, transfers and withdrawals are off.", isOn: $confirmed
      ).disabled(submitting)
      Label(
        "Keys are saved in this Mac’s Keychain after a successful sync. No credentials or balances go to CryptoPatro’s public server.",
        systemImage: "lock.shield"
      ).font(.callout).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
      if let issue {
        Text(issue.rawValue).foregroundStyle(.yellow).fixedSize(horizontal: false, vertical: true)
      }
      HStack {
        Button("Cancel") { dismiss() }.keyboardShortcut(.cancelAction).disabled(submitting)
        Spacer()
        if submitting { ProgressView().controlSize(.small) }
        Button(submitting ? "Checking…" : "Verify and connect") {
          submitting = true
          issue = nil
          Task {
            let credentials = Keys(
              key: key.trimmingCharacters(in: .whitespacesAndNewlines),
              secret: secret.trimmingCharacters(in: .whitespacesAndNewlines))
            issue = await model.sync(connect: exchange, newKeys: credentials)
            submitting = false
            if issue == nil {
              key = ""
              secret = ""
              dismiss()
            }
          }
        }.buttonStyle(Action()).disabled(
          !confirmed || key.isEmpty || secret.isEmpty || model.busy || submitting)
      }
    }.padding(28).frame(width: 500).interactiveDismissDisabled(submitting).background(panel)
      .onDisappear {
        key = ""
        secret = ""
      }
  }
}
