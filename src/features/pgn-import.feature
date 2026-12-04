Feature: PGN import

  Scenario: Load the main line
    Given the PGN "1. e4 e5 2. Nf3"
    When the PGN is parsed
    Then the PGN starts from the starting position
    And the PGN moves are "e4 e5 Nf3"
    And the final PGN position has a white knight on f3

  Scenario: Load only the first game
    Given the PGN:
      """
      [Event "First"]
      1. e4 e5 1-0

      [Event "Second"]
      1. d4 d5 0-1
      """
    When the PGN is parsed
    Then the PGN moves are "e4 e5"
    And the final PGN position has a white pawn on e4
    And the final PGN position does not have a white pawn on d4

  Scenario: Reject an invalid PGN
    Given the PGN "1. e4 e5 2. NotAMove"
    When the PGN is parsed
    Then the PGN import fails
    And the PGN error is "Invalid move in PGN: NotAMove"
