Feature: Analysis settings panel

  Scenario: Threads are disabled on a single-threaded engine
    Given the analysis settings for a single-threaded engine
    When I open the settings popover
    Then the thread control is disabled
    And it explains that threads need the multi-threaded engine

  Scenario: Threads are available on a multi-threaded engine
    Given the analysis settings for a multi-threaded engine
    When I open the settings popover
    Then the thread control is enabled

  Scenario: Explain the Stockfish builds
    Given the analysis settings for a single-threaded engine
    When I open the settings popover
    Then the build control shows "Stockfish 19 Lite"
    And the build description shows "1.8 MB"

  Scenario: Offer the Leela networks
    Given the analysis settings for Leela Chess Zero
    When I open the settings popover
    Then the network control shows "Small net (t1-256x10)"
    And the network description shows "78 MB"
    And the thread control is disabled
    And it explains that Leela chooses its own threads

  Scenario: Hide the Leela networks on Stockfish
    Given the analysis settings for a multi-threaded engine
    When I open the settings popover
    Then there is no network control
