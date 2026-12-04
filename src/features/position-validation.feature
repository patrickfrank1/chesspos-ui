Feature: Position validation

  Scenario: Accept the starting position
    Given the FEN "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
    When the position is validated
    Then the position is valid
    And there is no validation error

  Scenario: Reject a malformed FEN
    Given the FEN "not-a-fen"
    When the position is validated
    Then the position is invalid
    And the validation error is "Invalid FEN: must contain six space-delimited fields"
