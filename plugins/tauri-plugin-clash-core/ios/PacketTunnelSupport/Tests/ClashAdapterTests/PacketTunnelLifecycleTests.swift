import XCTest
@testable import ClashAdapter

final class PacketTunnelLifecycleTests: XCTestCase {
    func testLifecycleStartStopAndRestart() throws {
        let lifecycle = ProviderLifecycle()
        XCTAssertEqual(lifecycle.state, .idle)

        try lifecycle.beginStart()
        XCTAssertEqual(lifecycle.state, .starting)
        try lifecycle.didStart()
        XCTAssertEqual(lifecycle.state, .running)

        XCTAssertTrue(lifecycle.beginStop())
        XCTAssertEqual(lifecycle.state, .stopping)
        lifecycle.didStop()
        XCTAssertEqual(lifecycle.state, .idle)

        try lifecycle.beginStart()
        lifecycle.didFailStart()
        XCTAssertEqual(lifecycle.state, .failed)
        try lifecycle.beginStart()
        XCTAssertEqual(lifecycle.state, .starting)
    }

    func testLifecycleRejectsConcurrentStartAndInvalidCompletion() throws {
        let lifecycle = ProviderLifecycle()
        try lifecycle.beginStart()

        XCTAssertThrowsError(try lifecycle.beginStart())
        lifecycle.didFailStart()
        XCTAssertThrowsError(try lifecycle.didStart())
    }

    func testFaultWindowRequiresRepeatedFaultsAcrossWindow() {
        var window = PacketFlowFaultWindow(limitNanoseconds: 1_000, minimumFaults: 3)

        XCTAssertFalse(window.recordFault(at: 100))
        XCTAssertFalse(window.recordFault(at: 500))
        XCTAssertTrue(window.recordFault(at: 1_100))

        window.recordSuccess()
        XCTAssertEqual(window.faultsInStreak, 0)
        XCTAssertFalse(window.recordFault(at: 5_000))
    }

    func testFaultWindowRestartsAfterLongQuietPeriod() {
        var window = PacketFlowFaultWindow(limitNanoseconds: 1_000, minimumFaults: 2)

        XCTAssertFalse(window.recordFault(at: 100))
        XCTAssertFalse(window.recordFault(at: 2_000))
        XCTAssertEqual(window.faultsInStreak, 1)
    }

    func testPacketFlowBridgeConfigurationBounds() throws {
        _ = try PacketFlowBridgeConfiguration(
            validatingMaxDrainBatch: 64,
            coreToSystemFlushNanoseconds: 5_000_000
        )

        XCTAssertThrowsError(try PacketFlowBridgeConfiguration(
            validatingMaxDrainBatch: 0,
            coreToSystemFlushNanoseconds: 0
        ))
        XCTAssertThrowsError(try PacketFlowBridgeConfiguration(
            validatingMaxDrainBatch: 257,
            coreToSystemFlushNanoseconds: 0
        ))
        XCTAssertThrowsError(try PacketFlowBridgeConfiguration(
            validatingMaxDrainBatch: 64,
            coreToSystemFlushNanoseconds: 5_000_001
        ))
    }
}
