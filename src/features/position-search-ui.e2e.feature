@e2e
Feature: Position similarity search UI

  Scenario: Search similar positions from the current board
    Given the home page is open
    And the workspace has rendered
    And the search API returns a game match
    When I open the Search tab
    And I start a position search
    Then the Search tab shows the match "Carlsen, Magnus"
    When I open the result on a new board
    Then there are 2 board tabs
    And the active board tab is "Board 2"

  Scenario: Apply expert search settings
    Given the home page is open
    And the workspace has rendered
    And the search API returns a game match
    And the steering catalogue API returns a fork vector
    When I open the Search tab
    And I open the search settings
    Then the search settings hide advanced options
    When I turn on search expert mode
    And I search for motif "TAC-14" and select it
    And I search for steering vector "Fork" and select it
    And I set the steering strength to "-1.5"
    And I apply the search settings
    And I start a position search
    Then the last search request includes motif "TAC-14" with weight 1 and steering "theme:fork" strength "-1.5"

  Scenario: Show a coach position search in the Search tab
    Given the home page is open
    And the workspace has rendered
    And the search API returns a game match
    And the chat API returns a search tool call and then a reply
    When I open the Explanations tab
    And I send "Find similar positions"
    Then the chat shows the tool result "Position search"
    When I open the Search tab
    Then the Search tab shows the match "Carlsen, Magnus"
    And the Search tab marks a coach search
