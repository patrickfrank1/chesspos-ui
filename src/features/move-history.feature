@e2e
Feature: Move history

  Scenario: Show the moves and navigate by clicking
    Given the home page is open in play mode
    When I move the piece from e2 to e4
    And I move the piece from e7 to e5
    Then the move list shows "1. e4 e5"
    And the move history shows "e4" and "e5"
    And the moves "e4" and "e5" are on the same line
    When I click the move "e4" in the history
    Then the move "e4" is the current move
    And the board shows a white pawn on e4
    And the board does not show a black pawn on e5
    And the status is "Black to move"

  Scenario: Add a variation by stepping back
    Given the home page is open in play mode
    When I move the piece from e2 to e4
    And I move the piece from e7 to e5
    And I click the move "e4" in the history
    And I move the piece from c7 to c5
    Then the move list shows "1. e4 e5 (1... c5)"
    And the moves "e4" and "e5" are on the same line
    And the move history shows "e5" and "c5"
    And the board shows a black pawn on c5

  Scenario: Navigate with the buttons
    Given the home page is open in play mode
    When I move the piece from e2 to e4
    And I move the piece from e7 to e5
    And I move the piece from g1 to f3
    And I click the "First position" button
    Then the board shows a white pawn on e2
    And the status is "White to move"
    When I click the "Next move" button
    Then the board shows a white pawn on e4
    When I click the "Last move" button
    Then the board shows a white knight on f3

  Scenario: Navigate with the arrow keys
    Given the home page is open in play mode
    When I move the piece from e2 to e4
    And I move the piece from e7 to e5
    And I move the piece from g1 to f3
    And I press the left arrow key
    Then the board shows a black pawn on e5
    And the status is "White to move"
    When I press the right arrow key
    Then the board shows a white knight on f3

  Scenario: The right arrow follows the main line
    Given the home page is open in play mode
    When I move the piece from e2 to e4
    And I move the piece from e7 to e5
    And I click the move "e4" in the history
    And I move the piece from c7 to c5
    And I press the left arrow key
    And I press the right arrow key
    Then the board shows a black pawn on e5
    And the board does not show a black pawn on c5
