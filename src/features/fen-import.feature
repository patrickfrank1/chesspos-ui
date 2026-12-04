@e2e
Feature: FEN import

  Scenario: Import a valid FEN
    Given the home page is open in play mode
    When I move the piece from e2 to e4
    And I import the text "7k/P7/8/8/8/8/8/7K w - - 0 1"
    Then the board shows a white pawn on a7
    And the board does not show a white pawn on e4
    And the move history is empty
    And the status is "White to move"

  Scenario: Reject an invalid FEN
    Given the home page is open in play mode
    When I import the text "not-a-fen"
    Then I see the import error "Invalid FEN: must contain six space-delimited fields"
    And the board still shows a white pawn on e2
