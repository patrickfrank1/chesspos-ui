@e2e
Feature: Physical board tabs

  Scenario: Add a new physical board
    Given the home page is open
    And the workspace has rendered
    When I add a new board
    Then there are 2 board tabs
    And the active board tab is "Board 2"
    And the move history is empty

  Scenario: Switching board tabs preserves each board
    Given the home page is open
    And the workspace has rendered
    When I add a new board
    And I move the piece from e2 to e4
    And I add a new board
    And I switch to the board tab "Board 2"
    Then the active board tab is "Board 2"
    And the board shows a white pawn on e4
    When I switch to the board tab "Board 1"
    Then the active board tab is "Board 1"
    And the board shows a white pawn on e2

  Scenario: Close a board and reopen it from recently closed
    Given the home page is open
    And the workspace has rendered
    When I add a new board
    And I move the piece from e2 to e4
    And I close the board tab "Board 2"
    Then there is 1 board tab
    And the active board tab is "Board 1"
    When I reopen the board "Board 2" from recently closed
    Then there are 2 board tabs
    And the active board tab is "Board 2"
    And the board shows a white pawn on e4

  Scenario: Limit the number of open board tabs
    Given the home page is open
    And the workspace has rendered
    When I add 4 new boards
    Then there are 5 board tabs
    And the add board button is disabled
    When I close the board tab "Board 5"
    Then the add board button is enabled

  Scenario: Closing the last board starts a fresh one
    Given the home page is open
    And the workspace has rendered
    When I add a new board
    And I close the board tab "Board 2"
    And I close the board tab "Board 1"
    Then there is 1 board tab
    And the active board tab is "Board 3"
    And the move history is empty

  Scenario: Each board keeps its own explanation conversation
    Given the home page is open
    And the workspace has rendered
    And the chat API returns a streamed reply
    When I add a new board
    And I open the Explanations tab
    And I send "Hello board two"
    Then the chat shows my message "Hello board two"
    When I switch to the board tab "Board 1"
    Then the chat shows the empty state
    When I switch to the board tab "Board 2"
    Then the chat shows my message "Hello board two"
