Feature: Engine options and log

  Scenario: Apply the memory and thread options
    Given a ready multi-threaded fake engine
    When I analyse the starting position with 128 MB of memory and 2 threads
    Then the worker receives the memory option
    And the worker receives the thread option

  Scenario: Do not send threads to a single-threaded engine
    Given a ready fake engine
    When I analyse the starting position with 128 MB of memory and 2 threads
    Then the worker receives the memory option
    And the worker has not asked for threads

  Scenario: Keep the raw engine output
    Given a ready fake engine
    When the engine sends "info depth 1 multipv 1 pv e2e4"
    Then the raw log contains the engine line
    And the raw log contains the UCI handshake
