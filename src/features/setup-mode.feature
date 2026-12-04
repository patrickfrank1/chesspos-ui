@e2e
Feature: Setup mode

  Scenario: Place a piece from the palette
    Given setup mode is open on an empty board
    When I drag a black knight onto d5
    Then the board shows a black knight on d5

  Scenario: Remove a piece by dragging it off the board
    Given setup mode is open at the starting position
    When I drag the piece from a1 off the board
    Then the board does not show a white rook on a1

  Scenario: Move a piece on the board
    Given setup mode is open at the starting position
    When I move the piece from a1 to a3
    Then the board shows a white rook on a3
    And the board does not show a white rook on a1

  Scenario: Start from the set-up position
    Given setup mode is open at the starting position
    When I set the side to move to black
    And I start playing
    Then the board shows a white pawn on e2
    And the status is "Black to move"
    And the move history is empty

  Scenario: Reject an invalid setup position
    Given setup mode is open on an empty board
    When I start playing
    Then I see the setup error "Invalid FEN: missing white king"

  Scenario: Clear and restore the starting position
    Given setup mode is open at the starting position
    When I clear the board
    Then the board is empty
    When I restore the starting position
    Then the board shows 32 pieces
