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

  Scenario: Do not send a hash or threads to Leela
    Given a ready Leela fake engine
    When I analyse the starting position with 128 MB of memory and 2 threads
    Then the worker has not asked for a hash
    And the worker has not asked for threads

  Scenario: Ask Leela for its extra statistics
    Given a ready Leela fake engine with the extra statistics options
    When I analyse the starting position with a limit of 1 lines at depth 12
    Then the worker turns on the WDL option
    And the worker turns on the moves-left option
    And the worker turns on the EPS option

  Scenario: Read the thread limit from the engine
    Given a fake engine that allows 32 threads
    Then the thread limit is 32

  Scenario: Never offer more than 32 threads
    Given a fake engine that allows 64 threads
    Then the thread limit is 32

  Scenario: Keep the raw engine output
    Given a ready fake engine
    When the engine sends "info depth 1 multipv 1 pv e2e4"
    Then the raw log contains the engine line
    And the raw log contains the UCI handshake
