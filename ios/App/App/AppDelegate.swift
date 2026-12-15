import UIKit
import Capacitor
import CarPlay
import WebKit

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Override point for customization after application launch.
        return true
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        // Called when the app was launched with a url. Feel free to add additional processing here,
        // but if you want the App API to support tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        // Called when the app was launched with an activity, including Universal Links.
        // Feel free to add additional processing here, but if you want the App API to support
        // tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }

}

class PhoneSceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }
        if window == nil {
            let w = UIWindow(windowScene: windowScene)
            w.rootViewController = UIStoryboard(name: "Main", bundle: nil).instantiateInitialViewController()
            window = w
        }
        window?.makeKeyAndVisible()
        for context in connectionOptions.urlContexts {
            _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, open: context.url, options: [:])
        }
        for activity in connectionOptions.userActivities {
            _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, continue: activity, restorationHandler: { _ in })
        }
    }
    func scene(_ scene: UIScene, openURLContexts contexts: Set<UIOpenURLContext>) {
        for context in contexts {
            _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, open: context.url, options: [:])
        }
    }
    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, continue: userActivity, restorationHandler: { _ in })
    }
}

@available(iOS 16.0, *)
class RepPilotCarPlaySceneDelegate: UIResponder, CPTemplateApplicationSceneDelegate {
    private weak var carPlayScene: CPTemplateApplicationScene?
    private var controller: CPInterfaceController?
    private var task: Task<Void, Never>?
    private struct RouteResponse: Decodable {
        struct Stop: Decodable { let name: String; let address: String }
        struct Lunch: Decodable { let name: String; let time: String }
        let stops: [Stop]
        let lunches: [Lunch]?
    }

    func templateApplicationScene(_ scene: CPTemplateApplicationScene, didConnect interfaceController: CPInterfaceController) {
        carPlayScene = scene
        controller = interfaceController
        showMessage("Loading today's route")
        refresh()
    }

    func templateApplicationScene(_ scene: CPTemplateApplicationScene, didDisconnectInterfaceController interfaceController: CPInterfaceController) {
        task?.cancel()
        task = nil
        controller = nil
        carPlayScene = nil
    }

    private func showMessage(_ message: String) {
        render([CPListSection(items: [CPListItem(text: message, detailText: nil)])])
    }

    private func render(_ sections: [CPListSection], title: String = "Today’s Route") {
        let template = CPListTemplate(title: title, sections: Array(sections.prefix(CPListTemplate.maximumSectionCount)))
        template.trailingNavigationBarButtons = [CPBarButton(title: "Refresh") { [weak self] _ in self?.refresh() }]
        controller?.setRootTemplate(template, animated: false, completion: nil)
    }

    private func navigationItem(_ stop: RouteResponse.Stop, title: String) -> CPListItem {
        let item = CPListItem(text: title, detailText: stop.address, image: UIImage(systemName: "location.fill"))
        item.handler = { [weak self] _, completion in
            guard let self, let scene = self.carPlayScene else { completion(); return }
            let address = stop.address.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !address.isEmpty else { completion(); return }
            var components = URLComponents()
            components.scheme = "maps"
            components.host = ""
            components.queryItems = [
                URLQueryItem(name: "daddr", value: address),
                URLQueryItem(name: "dirflg", value: "d")
            ]
            guard let url = components.url else { completion(); return }
            scene.open(url, options: nil) { [weak self] success in
                completion()
                if !success {
                    DispatchQueue.main.async {
                        guard let controller = self?.controller else { return }
                        let alert = CPAlertTemplate(titleVariants: ["Unable to open navigation"], actions: [
                            CPAlertAction(title: "OK", style: .default) { _ in
                                controller.dismissTemplate(animated: true, completion: nil)
                            }
                        ])
                        controller.presentTemplate(alert, animated: true, completion: nil)
                    }
                }
            }
        }
        return item
    }

    private func refresh() {
        task?.cancel()
        task = Task { @MainActor [weak self] in
            guard let self else { return }
            let url = URL(string: "https://reppilot.app/api/mobile/carplay")!
            let cookies: [HTTPCookie] = await withCheckedContinuation { continuation in
                WKWebsiteDataStore.default().httpCookieStore.getAllCookies { continuation.resume(returning: $0) }
            }
            let matching = cookies.filter {
                ($0.domain == url.host || $0.domain == ".reppilot.app") &&
                url.path.hasPrefix($0.path) && ($0.expiresDate.map { $0 > Date() } ?? true)
            }
            guard !Task.isCancelled else { return }
            guard !matching.isEmpty else {
                self.showMessage("Sign in on your iPhone when parked")
                return
            }
            let configuration = URLSessionConfiguration.ephemeral
            configuration.httpShouldSetCookies = false
            configuration.urlCache = nil
            let session = URLSession(configuration: configuration, delegate: SameOriginRedirectBlocker(), delegateQueue: nil)
            defer { session.finishTasksAndInvalidate() }
            var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 12)
            request.setValue("application/json", forHTTPHeaderField: "Accept")
            for (key, value) in HTTPCookie.requestHeaderFields(with: matching) { request.setValue(value, forHTTPHeaderField: key) }
            do {
                let (data, response) = try await session.data(for: request)
                guard !Task.isCancelled else { return }
                guard let http = response as? HTTPURLResponse, http.statusCode == 200 else {
                    let status = (response as? HTTPURLResponse)?.statusCode ?? 0
                    self.showMessage(status == 401 || status == 307 || status == 302 ? "Sign in on iPhone when parked" : status == 403 ? "Use your field sales account" : "Route service unavailable. Try Refresh.")
                    return
                }
                let route = try JSONDecoder().decode(RouteResponse.self, from: data)
                let lunches = route.lunches ?? []
                let limit = CPListTemplate.maximumItemCount
                var sections: [CPListSection] = []
                if let next = route.stops.first {
                    let item = self.navigationItem(next, title: next.name)
                    sections.append(CPListSection(items: [item], header: "Next stop", sectionIndexTitle: nil))
                } else {
                    sections.append(CPListSection(items: [CPListItem(text: "No saved stops today", detailText: "Plan your route on iPhone when parked")]))
                }
                let remaining = route.stops.dropFirst().prefix(max(0, limit - 1 - min(lunches.count, 1)))
                if !remaining.isEmpty {
                    let items = remaining.enumerated().map { index, stop in
                        self.navigationItem(stop, title: "\(index + 2). \(stop.name)")
                    }
                    sections.append(CPListSection(items: items, header: "Upcoming stops", sectionIndexTitle: nil))
                }
                if let lunch = lunches.first, limit > 1 {
                    sections.append(CPListSection(items: [CPListItem(text: lunch.name, detailText: lunch.time, image: UIImage(systemName: "fork.knife"))], header: "Lunch & Learn", sectionIndexTitle: nil))
                }
                self.render(sections, title: "Today’s Route · \(route.stops.count) stops")
            } catch {
                guard !Task.isCancelled else { return }
                self.showMessage("Unable to load route. Try again.")
            }
        }
    }
}

private final class SameOriginRedirectBlocker: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        // Never forward the authenticated cookie to a redirect destination.
        completionHandler(nil)
    }
}
