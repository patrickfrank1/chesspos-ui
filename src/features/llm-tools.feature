Feature: Chess LLM tools

  Scenario: Summarise motifs for a FEN
    Given a chess tool executor
    When the motifs tool is called for "4k3/8/8/8/8/8/8/3QK3 w - - 0 1"
    Then the tool result contains "Key motif facts"
    And the motif summary includes "MAT-01"

  Scenario: Render a key board from a FEN
    Given a chess tool executor
    When the board tool is called for "4k3/8/8/8/8/8/8/3QK3 w - - 0 1"
    Then the tool result describes a rendered board
    And the board keeps the FEN "4k3/8/8/8/8/8/8/3QK3 w - - 0 1"
    And the board highlights "d1"
    And the board has an arrow from "d1" to "d8"

  Scenario: Reject the current position
    Given a chess tool executor
    When the board tool is called for the current position
    Then the board is rejected as already visible

  Scenario: Reuse the current engine analysis
    Given a chess tool executor with a current analysis
    When the analysis tool is called for the current FEN
    Then the tool result contains "Line 1"
    And the analysis summary includes "Stockfish"

  Scenario: Reuse a cached analysis for a follow-up
    Given a chess tool executor with a cached analysis
    When the analysis tool is called for the cached FEN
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
