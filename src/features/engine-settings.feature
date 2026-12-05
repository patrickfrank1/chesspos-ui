Feature: Analysis settings

  Scenario: Use sensible defaults
    Given an empty settings store
    When I load the settings
    Then the engine is "lite"
    And the depth is 12
    And unlimited depth is off
    And there is 1 line
    And the memory is 64 MB
    And the raw view is off

  Scenario: Clamp saved values to the allowed ranges
    Given saved settings with depth 99, 80 lines and 4000 MB of memory
    When I load the settings
    Then the depth is 30
    And there are 5 lines
    And the memory is 512 MB

  Scenario: Remember the settings
    Given an empty settings store
    When I save settings with 3 lines and the raw view on
    And I load the settings
    Then there are 3 lines
    And the raw view is on

  Scenario: Remember unlimited depth
    Given an empty settings store
    When I save settings with unlimited depth
    And I load the settings
    Then unlimited depth is on

  Scenario: Default to the embedded Leela network
    Given an empty settings store
    When I load the settings
    Then the network is "embedded"

  Scenario: Remember the Leela network
    Given an empty settings store
    When I save settings with the "maia-1500" network
    And I load the settings
    Then the network is "maia-1500"

  Scenario: Ignore an unknown Leela network
    Given saved settings with the network "stockfish"
    When I load the settings
    Then the network is "embedded"
