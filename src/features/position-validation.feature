Feature: Position validation

  Scenario: Accept the starting position
    Given the FEN "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
    When the position is validated
    Then the position is valid

  Scenario: Reject a malformed FEN
    Given the FEN "not-a-fen"
    When the position is validated
    Then the position is invalid
