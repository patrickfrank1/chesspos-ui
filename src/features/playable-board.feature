@e2e
Feature: Playable board

  Scenario: Play a legal move by dragging
    Given the home page is open in play mode
    When I move the piece from e2 to e4
    Then the board shows a white pawn on e4
    And the squares e2 and e4 are marked as the last move
    And the status is "Black to move"

  Scenario: Play a legal move by clicking
    Given the home page is open in play mode
    When I click the piece on e2
    Then the squares e3 and e4 are marked as legal moves
    When I click the square e4
    Then the board shows a white pawn on e4

  Scenario: Reject an illegal move
    Given the home page is open in play mode
    When I move the piece from e2 to e5
    Then the board still shows a white pawn on e2

  Scenario: Both colours can move
    Given the home page is open in play mode
    When I move the piece from e2 to e4
    And I move the piece from e7 to e5
    Then the board shows a black pawn on e5

  Scenario: Promote a pawn to a queen
    Given the home page is open with the FEN "7k/P7/8/8/8/8/8/7K w - - 0 1"
    When I move the piece from a7 to a8
    And I choose the queen
    Then the board shows a white queen on a8
