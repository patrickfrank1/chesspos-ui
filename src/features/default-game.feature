Feature: Default annotated game

  Scenario: Select move 23...Qd6
    Given a game tree at the starting position
    When the default annotated game is loaded
    Then the current move is "Qd6"
    And the current FEN is "b2r3r/k4p1p/p2q1np1/NppP4/3p1Q2/P4PPB/1PP4P/1K1RR3 w - - 1 24"
    And the main line has 87 plies
