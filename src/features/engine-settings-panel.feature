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
