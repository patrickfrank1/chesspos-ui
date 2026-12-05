Feature: Engine search

  Scenario: Start a search
    Given a ready fake engine
    When I analyse the starting position with a limit of 1 lines at depth 12
    Then the engine is searching
    And the worker receives the starting position
    And the worker's line limit is 1
    And the worker searches to depth 12

  Scenario: Collect the principal variation
    Given a ready fake engine
    When I analyse the starting position with a limit of 1 lines at depth 12
    And the engine reports depth 12 with the score 34 and the line "e2e4 e7e5"
    Then the analysis shows a line count of 1
    And the first line is at depth 12
    And the first line is "e2e4 e7e5"

  Scenario: Report several lines
    Given a ready fake engine
    When I analyse the starting position with a limit of 3 lines at depth 12
    And the engine reports 3 lines at depth 10
    Then the analysis shows a line count of 3
    And the lines are ordered by number

  Scenario: Restart when the position changes
    Given a ready fake engine
    When I analyse the starting position with a limit of 1 lines at depth 12
    And I analyse the position after "e4" with a limit of 1 lines at depth 12
    Then the worker is asked to stop
    And the analysis shows no lines
    When the engine finishes the stopped search
    Then the worker receives the position after "e4"

  Scenario: Ignore the old search
    Given a ready fake engine
    When I analyse the starting position with a limit of 1 lines at depth 12
    And I analyse the position after "e4" with a limit of 1 lines at depth 12
    And the engine reports depth 20 with the score 100 and the line "e2e4"
    Then the analysis shows no lines

  Scenario: Pause and resume
    Given a ready fake engine
    When I analyse the starting position with a limit of 1 lines at depth 12
    And the engine reports depth 12 with the score 34 and the line "e2e4"
    And I pause the search
    Then the worker is asked to stop
    And the engine is paused
    And the analysis still shows 1 line
    When the engine finishes the stopped search
    And I resume the search
    Then the engine is searching
    And the worker searches to depth 12

  Scenario: Analyse without a depth limit
    Given a ready fake engine
    When I analyse the starting position with a limit of 1 lines without a depth limit
    Then the worker searches without a depth limit
