@e2e
Feature: Board-scoped analysis context

  Scenario: Switching boards updates the analysis
    Given the home page is open in play mode
    And the workspace has rendered
    And the analysis shows a principal variation
    And the analysis has finished
    When I add a new board
    And I move the piece from e2 to e4
    Then the analysis shows a line for Black to move
    When I switch to the board tab "Board 1"
    Then the analysis shows a line for White to move

  Scenario: Leaving the Analysis tab clears a preview
    Given the home page is open in play mode
    And the workspace has rendered
    And the analysis shows a principal variation
    And the analysis has finished
    And I click the first move in the analysis
    Then the status is "Black to move"
    When I open the Explanations tab
    Then the status is "White to move"
    When I open the Analysis tab
    Then the status is "White to move"
    And no analysis move is current

  Scenario: Setup mode pauses analysis and fences the coach
    Given the home page is open in play mode
    And the workspace has rendered
    And the analysis shows a principal variation
    And the analysis has finished
    When I switch to setup mode
    Then the analysis panel is fenced during setup
    When I open the Explanations tab
    Then the chat input is disabled
    And the setup chat notice is visible
    When I open the Analysis tab
    And I switch back to play mode
    Then the analysis shows a principal variation
