Feature: Board HTML tool

  Scenario: Render a board from a FEN
    Given the FEN "4k3/8/8/8/8/8/8/3QK3 w - - 0 1"
    When the board HTML is rendered
    Then the HTML contains 64 squares
    And the HTML contains the white queen glyph
    And the HTML contains the black king glyph
    And the HTML shows "White to move"
    And the HTML contains the square "a8"

  Scenario: Distinguish white and black pieces
    Given the FEN "4k3/8/8/8/3pP3/8/8/4K3 w - - 0 1"
    When the board HTML is rendered
    Then the HTML contains the white pawn glyph
    And the HTML contains the black pawn glyph

  Scenario: Highlight the last move
    Given the FEN "4k3/8/8/8/8/8/8/3QK3 b - - 0 1"
    When the board HTML is rendered with highlights "d1 e1"
    Then the HTML highlights 2 squares
    And the HTML shows "Black to move"

  Scenario: Reject an invalid FEN
    Given the invalid FEN "not a fen"
    When the board HTML is rendered
    Then it fails with an invalid FEN error
