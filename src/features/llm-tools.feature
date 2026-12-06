Feature: Chess LLM tools

  Scenario: Summarise motifs for a FEN
    Given a chess tool executor
    When the motifs tool is called for "4k3/8/8/8/8/8/8/3QK3 w - - 0 1"
    Then the tool result contains "Key motif facts"
    And the motif summary includes "MAT-01"

  Scenario: Render a board from a FEN
    Given a chess tool executor
    When the board tool is called for "4k3/8/8/8/8/8/8/3QK3 w - - 0 1"
    Then the tool result contains a board
    And the board contains the square "d1"

  Scenario: Reuse the current engine analysis
    Given a chess tool executor with a current analysis
    When the analysis tool is called for the current FEN
    Then the tool result contains "Line 1"
    And the analysis summary includes "Stockfish"

  Scenario: Reject an invalid FEN
    Given a chess tool executor
    When the motifs tool is called for "not a fen"
    Then the tool call fails

  Scenario: Reject a board for an unknown FEN
    Given a chess tool executor
    When the board tool is called for "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
    Then the board is rejected as unknown
