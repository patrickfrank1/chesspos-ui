Feature: Analysis store

  Scenario: Keep a bounded result cache
    Given an analysis store with room for 2 results
    When I cache analyses for "fen-a", "fen-b" and "fen-c"
    Then the analysis for "fen-a" has been evicted
    But the analyses for "fen-b" and "fen-c" are cached

  Scenario: Default to room for 50 results
    Given a default analysis store
    Then the store is sized for 50 positions

  Scenario: Record a coach analysis on the physical board
    Given a default analysis store
    When I record a cached analysis for "fen-board" on board "board-1" from the coach
    Then board "board-1" has a physical analysis record for "fen-board"
    And the record source is "coach"
    And the record has 1 engine line
