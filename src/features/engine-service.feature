Feature: Engine service

  Scenario: Configure the engine worker
    Given an engine service configured with the "lite" engine
    Then the service uses the "lite" engine
    And the worker has been started

  Scenario: Recreate the worker when the engine build changes
    Given an engine service configured with the "lite" engine
    When the service is configured with the "full" engine
    Then the service uses the "full" engine
    And the previous worker was disposed

  Scenario: Reject a request for another engine
    Given an engine service configured with the "lite" engine
    When the coach requests the "full" engine
    Then the request is rejected as a different engine

  Scenario: Reuse a running live analysis for the same position
    Given an engine service with a running live analysis
    When the coach requests the same position analysis
    Then the running analysis is completed
    And only one engine search was started

  Scenario: Restore live analysis after a coach job
    Given an engine service with a running live analysis
    When the coach requests an analysis for a different position
    Then the coach job finishes with an engine line
    And the live analysis is started again
