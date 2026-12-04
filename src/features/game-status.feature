Feature: Game status

  Scenario: Show the side to move at the start
    Given a game from the starting position
    When the game status is described
    Then the status is "White to move"

  Scenario: Show the side to move after a move
    Given a game from the starting position
    When the move "e4" is played
    And the game status is described
    Then the status is "Black to move"

  Scenario: Show check
    Given a game from the FEN "4k3/8/8/8/8/8/4R3/4K3 b - - 0 1"
    When the game status is described
    Then the status is "Black to move — check"

  Scenario: Show checkmate
    Given a game from the FEN "7k/6Q1/6K1/8/8/8/8/8 b - - 0 1"
    When the game status is described
    Then the status is "Checkmate — White wins"

  Scenario: Show stalemate
    Given a game from the FEN "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"
    When the game status is described
    Then the status is "Stalemate"
