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
