@e2e
Feature: PGN import UI

  Scenario: Import a game
    Given the home page is open in play mode
    When I import the PGN:
      """
      1. e4 e5 2. Nf3
      """
    Then the board shows a white knight on f3
    And the move list shows "1. e4 e5 2. Nf3"
    And the status is "Black to move"

  Scenario: Import only the first game
    Given the home page is open in play mode
    When I import the PGN:
      """
      [Event "First"]
      1. e4 e5 1-0

      [Event "Second"]
      1. d4 d5 0-1
      """
    Then the move list shows "1. e4 e5"
    And the board shows a white pawn on e4
    And the board does not show a white pawn on d4

  Scenario: Reject an invalid PGN
    Given the home page is open in play mode
    When I import the PGN:
      """
      1. e4 e5 2. NotAMove
      """
    Then I see the import error "Invalid move in PGN: NotAMove"
    And the board still shows a white pawn on e2
