@e2e
Feature: Playable analysis variations

  Scenario: Preview a principal variation move on the board
    Given the home page is open in play mode
    When the analysis shows a principal variation
    And the analysis has finished
    And I click the first move in the analysis
    Then the board shows the principal variation move
    And the status is "Black to move"

  Scenario: Navigate a preview with the arrow keys
    Given the home page is open in play mode
    When the analysis shows a principal variation
    And the analysis has finished
    And I click the first move in the analysis
    And I press the right arrow key
    Then the board shows the second principal variation move
    And the status is "White to move"
    When I press the left arrow key
    Then the board shows the principal variation move
    And the status is "Black to move"

  Scenario: Leave a preview
    Given the home page is open in play mode
    When the analysis shows a principal variation
    And the analysis has finished
    And I click the first move in the analysis
    And I leave the analysis preview
    Then the status is "White to move"
    And no analysis move is current

  Scenario: Show three full lines of a variation
    Given the home page is open in play mode
    When the analysis shows a principal variation
    And the analysis has finished
    And the analysis panel is narrow
    Then the first three lines of the variation are fully visible

  Scenario: Copy a principal variation into the move list
    Given the home page is open in play mode
    When the analysis shows a principal variation
    And the analysis has finished
    And I copy the first analysis line
    Then the move list contains the first principal variation move
    When I press the right arrow key
    Then the board shows the principal variation move
