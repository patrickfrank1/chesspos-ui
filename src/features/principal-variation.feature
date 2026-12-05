Feature: Principal variation

  Scenario: Turn an engine line into moves
    Given the starting position
    And the engine line "e2e4 e7e5 g1f3"
    When the line is replayed
    Then the moves read "1. e4 e5 2. Nf3"

  Scenario: Replay a line that starts with Black
    Given the FEN "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1"
    And the engine line "c7c5 g1f3"
    When the line is replayed
    Then the moves read "1... c5 2. Nf3"

  Scenario: Turn an engine line into playable moves
    Given the starting position
    And the engine line "e2e4 e7e5 g1f3"
    When the line is replayed as moves
    Then the moves are "e4 e5 Nf3"

  Scenario: Copy an engine line into the game tree
    Given the starting position
    And the engine line "e2e4 e7e5 g1f3"
    When I copy the line into the tree
    Then the move list reads "1. e4 e5 2. Nf3"
    And the current move is none
    When I step to the end
    Then the last move is "Nf3"

  Scenario: Copy a line as a variation at the current position
    Given a tree with the moves "e4 e5"
    And I step back to the position after "e4"
    And the engine line "c7c5 g1f3"
    When I copy the line into the tree
    Then the move list reads "1. e4 e5 (1... c5 2. Nf3)"
    And the current move is "e4"
