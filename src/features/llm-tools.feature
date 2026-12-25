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
    And the engine was not called

  Scenario: Use the configured analysis settings for a tool request
    Given a chess tool executor with analysis settings depth 12 and 2 lines
    When the analysis tool is called for "7k/8/8/8/8/8/8/7K w - - 0 1" with engine overrides
    Then the tool result contains "Line 1"
    And the engine request used engine "lite", depth 12 and 2 lines

  Scenario: Record a coach analysis on the physical board
    Given a chess tool executor for board "board-1" with the current position "7k/8/8/8/8/8/8/7K w - - 0 1"
    When the analysis tool is called for "7k/8/8/8/8/8/8/7K w - - 0 1"
    Then the tool result contains "Line 1"
    And board "board-1" has a coach analysis record for "7k/8/8/8/8/8/8/7K w - - 0 1"

  Scenario: Request a change to the Analysis settings
    Given a chess tool executor with a settings request listener
    When the settings request tool asks for 3 lines because "I need more candidate moves"
    Then the tool result contains "settings were not changed"
    And the captured settings request asks for 3 lines

  Scenario: Build a hypothetical position with moves
    Given a chess tool executor
    When the virtual board plays "24.Rxd4 cxd4" from "b2r3r/k4p1p/p2q1np1/NppP4/3p1Q2/P4PPB/1PP4P/1K1RR3 w - - 1 24"
    Then the virtual board FEN is "b2r3r/k4p1p/p2q1np1/Np1P4/3p1Q2/P4PPB/1PP4P/1K2R3 w - - 0 25"
    And the virtual board lists the legal move "Re7+"

  Scenario: Place and remove pieces on the virtual board
    Given a chess tool executor
    When the virtual board starts from "4k3/8/8/8/8/8/8/4K3 w - - 0 1" and places "Q" on "d1"
    Then the virtual board FEN is "4k3/8/8/8/8/8/8/3QK3 w - - 0 1"
    And the virtual board lists the legal move "Qd8+"

  Scenario: Build a position on an empty virtual board
    Given a chess tool executor
    When the virtual board starts empty and places a white king on "e1", a black king on "e8" and a white queen on "d1"
    Then the virtual board FEN is "4k3/8/8/8/8/8/8/3QK3 w - - 0 1"

  Scenario: Reject an illegal virtual board move
    Given a chess tool executor
    When the virtual board plays "Qh5" from "4k3/8/8/8/8/8/8/4K3 w - - 0 1"
    Then the virtual board call fails and lists the legal moves

  Scenario: Reject an invalid FEN
    Given a chess tool executor
    When the motifs tool is called for "not a fen"
    Then the tool call fails

  Scenario: Reject a board for an unknown FEN
    Given a chess tool executor
    When the board tool is called for "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
    Then the board is rejected as unknown
