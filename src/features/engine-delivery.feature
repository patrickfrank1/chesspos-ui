Feature: Engine delivery

  Scenario: Use the multi-threaded engine on an isolated page
    Given the page is cross-origin isolated
    When I choose the "lite" engine
    Then the worker uses the "/engine/lite-multi.js" script
    And the worker loads "stockfish-19-lite.wasm"
    And threads are available

  Scenario: Fall back to the single-threaded engine
    Given the page is not cross-origin isolated
    When I choose the "full" engine
    Then the worker uses the "/engine/full-single.js" script
    And the worker loads "stockfish-19-single.wasm"
    And threads are not available

  Scenario: Report when the engine is ready
    Given a fake engine worker
    When the engine starts
    Then the engine status is "loading"
    When the worker announces itself as "Stockfish 19 Lite WASM"
    And the worker finishes the UCI handshake
    Then the engine asks the worker to check that it is ready
    When the worker confirms that it is ready
    Then the engine becomes ready
    And the engine name is "Stockfish 19 Lite WASM"

  Scenario: Report an engine that fails to start
    Given a fake engine worker
    When the engine starts
    And the worker fails with "Failed to load the WebAssembly"
    Then the engine status is "error"
    And the engine error is "Failed to load the WebAssembly"

  Scenario: The catalogue offers the two engines
    Given the engine catalogue
    When I look at the default engine
    Then the default engine is "Stockfish 19 Lite"
    And the catalogue offers "Stockfish 19 Full"

  Scenario: The catalogue offers Leela Chess Zero
    Given the engine catalogue
    Then the catalogue offers "Leela Chess Zero"

  Scenario: Describe every choice
    Given the engine catalogue
    Then every engine family has a description and a size
    And every Leela network has a description and a download size
    And every Leela network belongs to a group

  Scenario: Use Leela Chess Zero with its small ONNX model
    Given the page is cross-origin isolated
    When I choose the "lc0" engine
    Then the worker uses the "/engine/lc0-worker.js" script
    And the worker is a module
    And the worker loads "lc0-engine.wasm"
    And the worker uses the "embedded" network
    And the worker model is "/lc0/models/default.onnx"

  Scenario: Use a Maia network
    Given the page is cross-origin isolated
    When I choose the "lc0" engine with the "maia-1900" network
    Then the worker uses the "/engine/lc0-worker.js" script
    And the worker is a module
    And the worker network is "/lc0/networks/maia-1900.pb.gz"
    And the worker model is "/lc0/models/maia-1900.onnx"

  Scenario: Use the large Leela network for stronger play
    Given the page is cross-origin isolated
    When I choose the "lc0" engine with the "large" network
    Then the worker network is "/lc0/networks/large.pb.gz"
    And the worker model is "/lc0/models/large.onnx"

  Scenario: Refuse to start Leela without cross-origin isolation
    Given a fake engine worker
    When I start Leela on a page without cross-origin isolation
    Then the engine status is "error"
    And the engine error mentions "cross-origin isolation"
