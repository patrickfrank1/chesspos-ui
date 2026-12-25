Feature: Engine download

  Scenario: Report the download progress
    Given a WebAssembly file in two chunks of 50 bytes
    When the engine file is downloaded
    Then the download starts at 0 percent
    And the download reaches 50 percent
    And the download finishes at 100 percent
    And the engine file is handed over as a blob

  Scenario: There is no percentage without a size
    Given a download with no known size
    When the progress is shown
    Then there is no percentage

  Scenario: Call the global fetch with its receiver
    Given a global fetch which records its receiver
    When the engine file is downloaded without overrides
    Then fetch is called with the global receiver

  Scenario: Cache a downloaded engine file for the next visit
    Given a WebAssembly file in two chunks of 50 bytes
    And an empty engine file cache
    When the engine file is downloaded
    Then the engine file is stored in the cache
    And the cached engine file has 100 bytes

  Scenario: Reuse a cached engine file across reloads
    Given an engine file of 100 bytes in the cache
    When the engine file is downloaded
    Then the engine file is not fetched from the network
    And the cached engine file is handed over as a blob
    And the download finishes at 100 percent

  Scenario: Fall back to the network when the cache fails
    Given an engine file cache which fails
    And a WebAssembly file in two chunks of 50 bytes
    When the engine file is downloaded
    Then the engine file is handed over as a blob

  Scenario: Cache Leela network and model downloads in the worker
    Given a worker with an empty cache
    When the worker downloads "/lc0/models/default.onnx"
    Then the model is stored in the cache
    When the worker downloads "/lc0/models/default.onnx" again
    Then the second worker download comes from the cache
    And the network was fetched once
