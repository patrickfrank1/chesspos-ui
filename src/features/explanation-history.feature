Feature: Explanation chat history

  Scenario: Remember distinct positions
    Given an explanation chat
    When positions "fen-a" and "fen-b" are remembered
    Then the history has 2 entries
    And the last history position is "fen-b"

  Scenario: Collapse a repeated position
    Given an explanation chat
    When positions "fen-a" and "fen-a" are remembered
    Then the history has one entry

  Scenario: Reset clears the history
    Given an explanation chat
    When positions "fen-a" and "fen-b" are remembered
    And the explanation chat is reset
    Then the history is empty
