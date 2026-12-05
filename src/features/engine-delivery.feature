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
